import type { AllEdge, AllNode, ErShape } from '../types';

const ENTITY_SHAPES = new Set<ErShape>(['entity', 'weakEntity', 'associativeEntity', 'class']);
const ATTRIBUTE_SHAPES = new Set<ErShape>([
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
]);

export type MysqlExport = {
  sql: string;
  tables: number;
  foreignKeys: number;
  warnings: string[];
};

type Column = {
  name: string;
  type: string;
  notNull?: boolean;
  autoIncrement?: boolean;
  comment?: string;
};

type Table = {
  name: string;
  label: string;
  columns: Column[];
  primaryKey: string[];
  comments: string[];
};

type ForeignKey = {
  table: string;
  columns: string[];
  refTable: string;
  refColumns: string[];
  name: string;
};

type RelationshipGroup = {
  label: string;
  entities: AllNode[];
  cards: Map<string, string>;
  attributeIds: string[];
};

const ident = (name: string) => `\`${name.replace(/`/g, '``')}\``;

/** Turn any label into a lower_snake_case MySQL identifier. */
const toIdentifier = (raw: string, fallback: string): string => {
  const cleaned = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  return cleaned || fallback;
};

/** `name : VARCHAR(80)` is treated as a typed attribute, plain text as a name. */
const splitType = (label: string): { name: string; type?: string } => {
  const match = label.match(/^([^:]+):\s*(.+)$/);
  if (!match) return { name: label.trim() };
  return { name: match[1].trim(), type: match[2].trim() };
};

const inferType = (name: string): string => {
  const value = name.toLowerCase();
  if (/^(id|uuid)$/.test(value) || /(^|_)id$/.test(value)) return 'INT';
  if (/email/.test(value)) return 'VARCHAR(255)';
  if (/(phone|mobile|fax)/.test(value)) return 'VARCHAR(32)';
  if (/(date|_at|time|timestamp|year)/.test(value)) return 'DATETIME';
  if (/(price|amount|total|cost|salary|balance|fee|budget)/.test(value)) return 'DECIMAL(10,2)';
  if (/(qty|quantity|count|age|number|votes|score|rating|stock|seats)/.test(value)) return 'INT';
  if (/(is_|has_|active|enabled|visible|bool)/.test(value)) return 'BOOLEAN';
  if (/(name|title|label|city|country|status)/.test(value)) return 'VARCHAR(120)';
  if (/(description|notes?|comment|text|bio|address)/.test(value)) return 'TEXT';
  return 'VARCHAR(255)';
};

const isMany = (cardinality: string): boolean => {
  const value = cardinality.trim().toLowerCase();
  if (!value) return false;
  if (value.includes('*') || value.includes('many')) return true;
  return /(^|[^a-z])(n|m)([^a-z]|$)/.test(value);
};

const primaryColumn = (table: Table): Column | null => {
  const name = table.primaryKey[0];
  return table.columns.find((column) => column.name === name) ?? table.columns[0] ?? null;
};

const bare = (value: string) => value.replace(/[^a-z0-9]/g, '');

/**
 * Map the ER canvas to MySQL DDL.
 *
 * - entity / weak entity / associative entity / class -> table
 * - attributes connected to an entity -> columns
 * - key attribute -> PRIMARY KEY, foreign key attribute -> FK to a matching table
 * - 1:N relationship -> FK on the "many" side
 * - M:N or n-ary relationship -> junction table
 * - multivalued attribute -> its own table
 */
export function generateMySql(nodes: AllNode[], edges: AllEdge[]): MysqlExport {
  const warnings: string[] = [];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const adjacency = new Map<string, AllEdge[]>();
  const tables: Table[] = [];
  const tableByNode = new Map<string, Table>();
  const usedTableNames = new Set<string>();
  const fks: ForeignKey[] = [];
  const fkKeys = new Set<string>();
  const usedConstraintNames = new Set<string>();

  for (const edge of edges) {
    for (const id of [edge.source, edge.target]) {
      const list = adjacency.get(id);
      if (list) list.push(edge);
      else adjacency.set(id, [edge]);
    }
  }

  const uniqueName = (base: string, fallback: string): string => {
    const root = toIdentifier(base, fallback);
    let name = root;
    let suffix = 2;
    while (usedTableNames.has(name)) name = `${root}_${suffix++}`;
    usedTableNames.add(name);
    return name;
  };

  const addColumn = (table: Table, column: Column): void => {
    if (table.columns.some((item) => item.name === column.name)) return;
    table.columns.push(column);
  };

  const addForeignKey = (
    table: Table,
    columns: string[],
    refTable: Table,
    refColumns: string[],
    note: string,
  ): void => {
    if (!columns.length || !refColumns.length) return;
    const key = `${table.name}|${columns.join(',')}|${refTable.name}|${refColumns.join(',')}`;
    if (fkKeys.has(key)) return;
    fkKeys.add(key);

    let base = toIdentifier(`fk_${table.name}_${columns.join('_')}`, 'fk');
    if (base.length > 60) base = base.slice(0, 60);
    let name = base;
    let suffix = 2;
    while (usedConstraintNames.has(name)) name = `${base}_${suffix++}`;
    usedConstraintNames.add(name);

    fks.push({ table: table.name, columns, refTable: refTable.name, refColumns, name });
    for (const columnName of columns) {
      const column = table.columns.find((item) => item.name === columnName);
      if (column && !column.comment) {
        column.comment = `${note} -> ${refTable.name}.${refColumns[0]}`;
      }
    }
  };

  // 1. Every entity-like element becomes a table.
  for (const node of nodes) {
    if (!ENTITY_SHAPES.has(node.data.shape)) continue;
    const table: Table = {
      name: uniqueName(node.data.label, 'table'),
      label: node.data.label || 'Table',
      columns: [],
      primaryKey: [],
      comments: [],
    };
    tables.push(table);
    tableByNode.set(node.id, table);

    if (node.data.shape === 'class') {
      for (const rawLine of (node.data.attributes ?? '').split('\n')) {
        const line = rawLine.trim();
        if (!line) continue;
        const isKey = /(^|\s)(pk|primary\s+key)(\s|$)/i.test(line);
        const body = line
          .replace(/^[+\-#~*]\s*/, '')
          .replace(/(^|\s)(pk|primary\s+key)(\s|$)/gi, ' ')
          .trim();
        const { name: rawName, type } = splitType(body);
        const name = toIdentifier(rawName, '');
        if (!name) continue;
        addColumn(table, {
          name,
          type: (type ?? inferType(name)).toUpperCase(),
          notNull: isKey || undefined,
        });
        if (isKey) table.primaryKey.push(name);
      }
    }
  }

  // 2. Attribute elements connected to a table become columns.
  const multivalued: Array<{ table: Table; nodeId: string }> = [];
  const unresolvedForeignKeys: Array<{ table: Table; column: Column }> = [];

  for (const [entityId, table] of tableByNode) {
    const linked = new Set<string>();
    for (const edge of adjacency.get(entityId) ?? []) {
      const otherId = edge.source === entityId ? edge.target : edge.source;
      if (linked.has(otherId)) continue;
      linked.add(otherId);
      const attribute = nodeById.get(otherId);
      if (!attribute || !ATTRIBUTE_SHAPES.has(attribute.data.shape)) continue;

      const label = attribute.data.label.trim() || 'attribute';
      const shape = attribute.data.shape;

      if (shape === 'derivedAttribute') {
        table.comments.push(
          `-- derived attribute "${label}" on ${ident(table.name)} is computed, not stored`,
        );
        continue;
      }
      if (shape === 'multivaluedAttribute') {
        multivalued.push({ table, nodeId: otherId });
        continue;
      }

      const { name: rawName, type } = splitType(label);
      const name = toIdentifier(rawName, 'attribute');
      if (!name) continue;
      const isKey = shape === 'keyAttribute';
      const isForeignKey = shape === 'foreignKeyAttribute';

      addColumn(table, {
        name,
        type: (type ?? inferType(name)).toUpperCase(),
        notNull: isKey || isForeignKey || undefined,
        comment: isKey ? 'primary key' : undefined,
      });
      if (isKey && !table.primaryKey.includes(name)) table.primaryKey.push(name);
      if (isForeignKey) {
        const column = table.columns.find((item) => item.name === name);
        if (column) unresolvedForeignKeys.push({ table, column });
      }
    }
  }

  // 3. Ensure every table has a primary key.
  for (const table of tables) {
    if (table.primaryKey.length > 0) continue;
    const idColumn = table.columns.find((column) => column.name === 'id');
    if (idColumn) {
      idColumn.notNull = true;
      table.primaryKey.push('id');
      continue;
    }
    table.columns.unshift({ name: 'id', type: 'INT', notNull: true, autoIncrement: true });
    table.primaryKey.push('id');
    table.comments.push(
      `-- ${ident(table.name)}: no key attribute drawn, added a surrogate primary key`,
    );
  }

  // 4. Foreign key attributes point at a table with a matching name when possible.
  const guessReferencedTable = (columnName: string, self: Table): Table | null => {
    const base = columnName.replace(/^fk_/, '').replace(/_?id$/, '');
    if (!base) return null;
    const target = bare(base);
    for (const candidate of tables) {
      if (candidate === self) continue;
      const name = bare(candidate.name);
      if (name === target || name === `${target}s` || name.replace(/s$/, '') === target) {
        return candidate;
      }
    }
    return null;
  };

  for (const { table, column } of unresolvedForeignKeys) {
    const refTable = guessReferencedTable(column.name, table);
    const refColumn = refTable ? primaryColumn(refTable) : null;
    if (refTable && refColumn) {
      addForeignKey(table, [column.name], refTable, [refColumn.name], 'foreign key');
    } else {
      warnings.push(
        `${table.name}.${column.name} is marked as a foreign key, but no matching table is on the canvas.`,
      );
    }
  }

  // 5. Attributes that belong to the relationship itself.
  const copyRelationshipAttribute = (target: Table, attributeId: string): void => {
    const attribute = nodeById.get(attributeId);
    if (!attribute) return;
    const shape = attribute.data.shape;
    const label = attribute.data.label.trim() || 'attribute';
    if (shape === 'derivedAttribute') return;
    if (shape === 'multivaluedAttribute') {
      warnings.push(
        `Multivalued attribute "${label}" on a relationship was flattened into ${target.name}.`,
      );
      return;
    }
    const { name: rawName, type } = splitType(label);
    const name = toIdentifier(rawName, 'attribute');
    if (!name) return;
    const isKey = shape === 'keyAttribute';
    addColumn(target, {
      name,
      type: (type ?? inferType(name)).toUpperCase(),
      notNull: isKey || undefined,
    });
    if (isKey && !target.primaryKey.includes(name)) target.primaryKey.push(name);
  };

  const createJunctionTable = (group: RelationshipGroup): void => {
    const unique = [...new Map(group.entities.map((entity) => [entity.id, entity])).values()];
    if (unique.length === 0) return;
    const label = group.label.trim() || unique.map((entity) => entity.data.label).join('_');
    const table: Table = {
      name: uniqueName(label, 'junction'),
      label,
      columns: [],
      primaryKey: [],
      comments: [`-- ${ident(label)}: many-to-many relationship`],
    };
    tables.push(table);

    const keyColumns: string[] = [];
    for (const entity of unique) {
      const source = tableByNode.get(entity.id);
      if (!source) continue;
      const ref = primaryColumn(source);
      if (!ref) continue;
      let name = toIdentifier(`${source.name}_id`, 'ref_id');
      let suffix = 2;
      while (table.columns.some((column) => column.name === name)) {
        name = toIdentifier(`${source.name}_${suffix++}_id`, 'ref_id');
      }
      table.columns.push({ name, type: ref.type, notNull: true });
      addForeignKey(table, [name], source, [ref.name], 'relationship');
      if (!keyColumns.includes(name)) keyColumns.push(name);
    }

    for (const attributeId of group.attributeIds) copyRelationshipAttribute(table, attributeId);

    table.primaryKey = [...new Set([...keyColumns, ...table.primaryKey])];
    if (table.primaryKey.length === 0) {
      table.columns.push({ name: 'id', type: 'INT', notNull: true, autoIncrement: true });
      table.primaryKey = ['id'];
    }
  };

  // 6. Relationships become keys or junction tables.
  const groups: RelationshipGroup[] = [];

  for (const node of nodes) {
    const shape = node.data.shape;
    if (shape !== 'relationship' && shape !== 'weakRelationship' && shape !== 'isa') continue;

    const entities: AllNode[] = [];
    const cards = new Map<string, string>();
    const attributeIds: string[] = [];
    const seen = new Set<string>();

    for (const edge of adjacency.get(node.id) ?? []) {
      const otherId = edge.source === node.id ? edge.target : edge.source;
      if (seen.has(otherId)) continue;
      seen.add(otherId);
      const other = nodeById.get(otherId);
      if (!other) continue;
      if (ENTITY_SHAPES.has(other.data.shape)) {
        entities.push(other);
        const card =
          edge.source === otherId
            ? (edge.data?.sourceCardinality ?? '')
            : (edge.data?.targetCardinality ?? '');
        cards.set(otherId, card);
      } else if (ATTRIBUTE_SHAPES.has(other.data.shape)) {
        attributeIds.push(otherId);
      }
    }

    if (shape === 'isa') {
      if (entities.length >= 2) {
        warnings.push(
          `ISA "${node.data.label}" between ${entities
            .map((entity) => entity.data.label)
            .join(' and ')} needs a manual inheritance mapping.`,
        );
      }
      continue;
    }

    if (entities.length >= 2) {
      groups.push({ label: node.data.label, entities, cards, attributeIds });
    } else if (entities.length === 1) {
      warnings.push(
        `Relationship "${node.data.label}" only touches one entity and was skipped.`,
      );
    }
  }

  // Direct entity-to-entity connectors work like a relationship without a diamond.
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;
    if (!ENTITY_SHAPES.has(source.data.shape) || !ENTITY_SHAPES.has(target.data.shape)) continue;
    if (source.id === target.id) {
      warnings.push(`Self connection on "${source.data.label}" was skipped.`);
      continue;
    }
    groups.push({
      label: edge.data?.label ?? '',
      entities: [source, target],
      cards: new Map([
        [source.id, edge.data?.sourceCardinality ?? ''],
        [target.id, edge.data?.targetCardinality ?? ''],
      ]),
      attributeIds: [],
    });
  }

  for (const group of groups) {
    const entities = group.entities;
    if (entities.length === 2) {
      const [first, second] = entities;
      const firstTable = tableByNode.get(first.id);
      const secondTable = tableByNode.get(second.id);
      if (!firstTable || !secondTable) continue;

      const cardFirst = group.cards.get(first.id) ?? '';
      const cardSecond = group.cards.get(second.id) ?? '';
      const anyCardinality = Boolean(cardFirst.trim() || cardSecond.trim());
      const firstMany = isMany(cardFirst);
      const secondMany = isMany(cardSecond);

      if (anyCardinality && firstMany !== secondMany) {
        const child = firstMany ? firstTable : secondTable;
        const parent = firstMany ? secondTable : firstTable;
        const ref = primaryColumn(parent);
        if (!ref) continue;
        const columnName = `${parent.name}_id`;
        addColumn(child, { name: columnName, type: ref.type, notNull: true });
        addForeignKey(
          child,
          [columnName],
          parent,
          [ref.name],
          `relationship "${group.label.trim() || 'one-to-many'}"`,
        );
        for (const attributeId of group.attributeIds) {
          copyRelationshipAttribute(child, attributeId);
        }
      } else {
        createJunctionTable(group);
      }
    } else {
      createJunctionTable(group);
    }
  }

  // 7. Multivalued attributes get their own table.
  for (const entry of multivalued) {
    const attribute = nodeById.get(entry.nodeId);
    if (!attribute) continue;
    const label = attribute.data.label.replace(/:.*/, '').trim() || 'value';
    const table: Table = {
      name: uniqueName(`${entry.table.name}_${label}`, 'multivalued'),
      label,
      columns: [],
      primaryKey: [],
      comments: [`-- ${ident(label)}: multivalued attribute of ${ident(entry.table.name)}`],
    };

    const ref = primaryColumn(entry.table);
    if (ref) {
      table.columns.push({ name: `${entry.table.name}_id`, type: ref.type, notNull: true });
      addForeignKey(table, [`${entry.table.name}_id`], entry.table, [ref.name], 'multivalued attribute');
    }
    const { type } = splitType(attribute.data.label);
    table.columns.push({ name: 'value', type: (type ?? inferType(label)).toUpperCase(), notNull: true });
    table.primaryKey = table.columns.map((column) => column.name);
    tables.push(table);
  }

  // 8. Render the DDL.
  const columnSql = (column: Column): string => {
    const parts = [`  ${ident(column.name)} ${column.type}`];
    if (column.notNull) parts.push('NOT NULL');
    if (column.autoIncrement) parts.push('AUTO_INCREMENT');
    if (column.comment) parts.push(`COMMENT '${column.comment.replace(/'/g, "''")}'`);
    return parts.join(' ');
  };

  const lines: string[] = [
    '-- ER Diagram Studio · MySQL schema',
    `-- Generated ${new Date().toISOString()} from the canvas.`,
    `-- ${tables.length} tables · ${fks.length} foreign keys`,
  ];
  if (warnings.length > 0) {
    lines.push('--');
    for (const warning of warnings) lines.push(`-- Note: ${warning}`);
  }
  lines.push('', 'SET FOREIGN_KEY_CHECKS = 0;', '');

  for (const table of tables) {
    for (const comment of table.comments) lines.push(comment);
    lines.push(`DROP TABLE IF EXISTS ${ident(table.name)};`);
    lines.push(`CREATE TABLE ${ident(table.name)} (`);
    const definitions = table.columns.map(columnSql);
    if (table.primaryKey.length > 0) {
      definitions.push(`  PRIMARY KEY (${table.primaryKey.map(ident).join(', ')})`);
    }
    lines.push(definitions.join(',\n'));
    lines.push(') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;', '');
  }

  for (const fk of fks) {
    lines.push(`ALTER TABLE ${ident(fk.table)}`);
    lines.push(`  ADD CONSTRAINT ${ident(fk.name)} FOREIGN KEY (${fk.columns.map(ident).join(', ')})`);
    lines.push(`  REFERENCES ${ident(fk.refTable)} (${fk.refColumns.map(ident).join(', ')});`, '');
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;', '');

  return { sql: lines.join('\n'), tables: tables.length, foreignKeys: fks.length, warnings };
}
