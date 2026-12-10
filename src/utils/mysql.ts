import type { AllEdge, AllNode, ErShape } from '../types';
import {
  edgeCardinality,
  isMany,
  isRequired,
  type Cardinality,
} from './cardinality';

const ENTITY_SHAPES = new Set<ErShape>(['entity', 'weakEntity', 'associativeEntity', 'class']);
const ATTRIBUTE_SHAPES = new Set<ErShape>([
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
]);

export type SchemaColumn = {
  name: string;
  type: string;
  notNull?: boolean;
  autoIncrement?: boolean;
  comment?: string;
  /** Explicit or inferred FK target, used by the logical view. */
  references?: { table: string; column: string };
  /** True when the column was generated rather than drawn. */
  generated?: boolean;
};

export type SchemaTable = {
  name: string;
  label: string;
  columns: SchemaColumn[];
  primaryKey: string[];
  comments: string[];
};

export type SchemaForeignKey = {
  table: string;
  columns: string[];
  refTable: string;
  refColumns: string[];
  name: string;
};

export type LogicalSchema = {
  tables: SchemaTable[];
  foreignKeys: SchemaForeignKey[];
  warnings: string[];
  assumptions: string[];
};

export type MysqlExport = {
  sql: string;
  tables: number;
  foreignKeys: number;
  warnings: string[];
  assumptions: string[];
};

export type MysqlRenderOptions = {
  /** Emit DROP TABLE before each CREATE. Off by default in the dialog. */
  drop?: boolean;
};

type RelationshipGroup = {
  node: AllNode;
  shape: ErShape;
  label: string;
  entities: AllNode[];
  cards: Map<string, Cardinality | null>;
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

/** Common UML / programming types mapped to valid MySQL types. */
const UML_TYPES: Record<string, string> = {
  string: 'VARCHAR(255)',
  str: 'VARCHAR(255)',
  char: 'CHAR(1)',
  text: 'TEXT',
  int: 'INT',
  integer: 'INT',
  long: 'BIGINT',
  bigint: 'BIGINT',
  short: 'SMALLINT',
  byte: 'TINYINT',
  float: 'FLOAT',
  double: 'DOUBLE',
  decimal: 'DECIMAL(10,2)',
  bigdecimal: 'DECIMAL(19,2)',
  bool: 'BOOLEAN',
  boolean: 'BOOLEAN',
  date: 'DATE',
  datetime: 'DATETIME',
  localdate: 'DATE',
  localdatetime: 'DATETIME',
  timestamp: 'TIMESTAMP',
  time: 'TIME',
  uuid: 'CHAR(36)',
  json: 'JSON',
};

const SQL_TYPE_RE =
  /^(BIT|TINYINT|SMALLINT|MEDIUMINT|INT|INTEGER|BIGINT|DECIMAL|NUMERIC|FIXED|FLOAT|DOUBLE|REAL|DATE|DATETIME|TIMESTAMP|TIME|YEAR|CHAR|VARCHAR|BINARY|VARBINARY|TINYBLOB|BLOB|MEDIUMBLOB|LONGBLOB|TINYTEXT|TEXT|MEDIUMTEXT|LONGTEXT|ENUM|SET|JSON|BOOLEAN|BOOL|SERIAL|GEOMETRY|POINT|LINESTRING|POLYGON|MULTIPOINT|MULTILINESTRING|MULTIPOLYGON|GEOMETRYCOLLECTION)(\s*\([^)]*\))?(\s+(UNSIGNED|ZEROFILL))*/i;

/** Surface an invalid explicit type without changing the diagram. */
export function typeWarning(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (UML_TYPES[value.toLowerCase()]) return null;
  if (/^varchar\s*$/i.test(value)) return 'VARCHAR needs a length, e.g. VARCHAR(255).';
  if (SQL_TYPE_RE.test(value)) return null;
  return `"${value}" is not a recognised MySQL type.`;
}

/**
 * Accept valid MySQL types as written, map common UML names, and warn instead
 * of silently emitting invalid DDL such as `STRING` or a bare `VARCHAR`.
 */
function normalizeType(
  raw: string,
  columnName: string,
  context: string,
  warnings: string[],
): string {
  const value = raw.trim();
  if (!value) return inferType(columnName);
  const mapped = UML_TYPES[value.toLowerCase()];
  if (mapped) return mapped;
  if (/^varchar\s*$/i.test(value)) {
    warnings.push(`${context}: VARCHAR needs a length, so VARCHAR(255) was used.`);
    return 'VARCHAR(255)';
  }
  if (/^(char|varbinary|binary)\s*$/i.test(value)) {
    warnings.push(`${context}: ${value.toUpperCase()} needs a length, so a safe default was used.`);
    return value.toUpperCase() === 'CHAR' ? 'CHAR(1)' : 'VARBINARY(255)';
  }
  if (SQL_TYPE_RE.test(value)) return value;
  const fallback = inferType(columnName);
  warnings.push(
    `${context}: "${value}" is not a recognised MySQL type, so ${fallback} was used instead.`,
  );
  return fallback;
}

const bare = (value: string) => value.replace(/[^a-z0-9]/g, '');

const primaryColumn = (table: SchemaTable): SchemaColumn | null => {
  const name = table.primaryKey[0];
  return table.columns.find((column) => column.name === name) ?? table.columns[0] ?? null;
};

const parseReference = (raw: string): { table: string; column?: string } | null => {
  const value = raw.trim().replace(/`/g, '');
  if (!value) return null;
  const dot = value.indexOf('.');
  if (dot < 0) return { table: value };
  const table = value.slice(0, dot).trim();
  const column = value.slice(dot + 1).trim();
  return table ? { table, column: column || undefined } : null;
};

/** Extract a `references x.y` clause from a UML attribute line. */
const inlineReference = (line: string): string | undefined => {
  const match = line.match(/\breferences?\s+([\w.`]+)/i);
  return match ? match[1] : undefined;
};

/**
 * Map the ER canvas to a relational schema.
 *
 * - entity / weak entity / associative entity / class -> table
 * - attributes connected to an entity -> columns
 * - key attribute -> PRIMARY KEY, foreign key attribute -> FK
 * - explicit `references` and `columnType` win over name inference
 * - 1:N relationship -> FK on the "many" side (nullable when participation is optional)
 * - 1:1 relationship -> FK on the optional side
 * - M:N or n-ary relationship -> junction table
 * - recursive relationship -> self-referencing FK
 * - weak entity -> owner key included in the composite primary key
 * - composite attribute -> prefixed child columns
 * - multivalued attribute -> its own table
 */
export function buildSchema(nodes: AllNode[], edges: AllEdge[]): LogicalSchema {
  const warnings: string[] = [];
  const assumptions: string[] = [];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const adjacency = new Map<string, AllEdge[]>();
  const tables: SchemaTable[] = [];
  const tableByNode = new Map<string, SchemaTable>();
  const usedTableNames = new Set<string>();
  const fks: SchemaForeignKey[] = [];
  const fkKeys = new Set<string>();
  const usedConstraintNames = new Set<string>();
  const explicitRefs: Array<{
    table: SchemaTable;
    column: SchemaColumn;
    raw: string;
    note: string;
  }> = [];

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

  const addColumn = (table: SchemaTable, column: SchemaColumn): SchemaColumn => {
    const existing = table.columns.find((item) => item.name === column.name);
    if (existing) {
      if (column.references && !existing.references) existing.references = column.references;
      if (column.notNull) existing.notNull = true;
      return existing;
    }
    table.columns.push(column);
    return column;
  };

  const uniqueColumnName = (table: SchemaTable, base: string): string => {
    let name = toIdentifier(base, 'ref_id');
    let suffix = 2;
    while (table.columns.some((column) => column.name === name)) {
      name = toIdentifier(`${base}_${suffix++}`, 'ref_id');
    }
    return name;
  };

  const addForeignKey = (
    table: SchemaTable,
    columns: string[],
    refTable: SchemaTable,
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
      if (column) {
        if (!column.references) {
          column.references = { table: refTable.name, column: refColumns[0] };
        }
        if (!column.comment) column.comment = `${note} -> ${refTable.name}.${refColumns[0]}`;
      }
    }
  };

  const resolveType = (
    node: AllNode,
    columnName: string,
    labelType: string | undefined,
    context: string,
  ): string => {
    const explicit = node.data.columnType?.trim();
    if (explicit) return normalizeType(explicit, columnName, context, warnings);
    if (labelType) return normalizeType(labelType, columnName, context, warnings);
    return inferType(columnName);
  };

  // 1. Every entity-like element becomes a table.
  for (const node of nodes) {
    if (!ENTITY_SHAPES.has(node.data.shape)) continue;
    const table: SchemaTable = {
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
          .replace(/\breferences?\s+[\w.`]+/gi, ' ')
          .replace(/\bfk\b/gi, ' ')
          .trim();
        const { name: rawName, type } = splitType(body);
        const name = toIdentifier(rawName, '');
        if (!name) continue;
        const context = `Class "${node.data.label}" column "${rawName}"`;
        const resolved = type
          ? normalizeType(type, name, context, warnings)
          : inferType(name);
        const existing = table.columns.some((column) => column.name === name);
        const column = addColumn(table, {
          name,
          type: resolved,
          notNull: isKey || undefined,
        });
        if (existing) {
          warnings.push(`${context} duplicates another column and was merged.`);
        }
        const reference = inlineReference(line);
        if (reference) {
          explicitRefs.push({
            table,
            column,
            raw: reference,
            note: 'foreign key',
          });
        }
        if (isKey && !table.primaryKey.includes(name)) table.primaryKey.push(name);
      }
    }
  }

  // Composite attributes: flatten their children with a prefix instead of
  // silently turning the composite into an unrelated column.
  const compositeChildren = new Map<string, AllNode[]>();
  const childToComposite = new Map<string, string>();
  for (const node of nodes) {
    if (node.data.shape !== 'compositeAttribute') continue;
    const children: AllNode[] = [];
    for (const edge of adjacency.get(node.id) ?? []) {
      const otherId = edge.source === node.id ? edge.target : edge.source;
      const other = nodeById.get(otherId);
      if (!other || !ATTRIBUTE_SHAPES.has(other.data.shape)) continue;
      if (other.id === node.id) continue;
      if (children.some((child) => child.id === other.id)) continue;
      children.push(other);
      childToComposite.set(other.id, node.id);
    }
    if (children.length > 0) compositeChildren.set(node.id, children);
  }

  // 2. Attribute elements connected to a table become columns.
  const multivalued: Array<{ table: SchemaTable; nodeId: string }> = [];
  const unresolvedForeignKeys: Array<{ table: SchemaTable; column: SchemaColumn }> = [];
  const handledAttributeIds = new Set<string>();

  for (const [entityId, table] of tableByNode) {
    const linked = new Set<string>();
    const attributes: AllNode[] = [];
    for (const edge of adjacency.get(entityId) ?? []) {
      const otherId = edge.source === entityId ? edge.target : edge.source;
      if (linked.has(otherId)) continue;
      linked.add(otherId);
      const attribute = nodeById.get(otherId);
      if (!attribute || !ATTRIBUTE_SHAPES.has(attribute.data.shape)) continue;
      attributes.push(attribute);
    }

    const compositesOnEntity = new Set(
      attributes.filter((attribute) => attribute.data.shape === 'compositeAttribute').map((a) => a.id),
    );

    for (const attribute of attributes) {
      if (handledAttributeIds.has(`${table.name}:${attribute.id}`)) continue;
      const parent = childToComposite.get(attribute.id);
      if (parent && compositesOnEntity.has(parent)) continue;
      handledAttributeIds.add(`${table.name}:${attribute.id}`);

      const shape = attribute.data.shape;
      const label = attribute.data.label.trim() || 'attribute';

      if (shape === 'derivedAttribute') {
        table.comments.push(
          `-- derived attribute "${label}" on ${ident(table.name)} is computed, not stored`,
        );
        continue;
      }
      if (shape === 'multivaluedAttribute') {
        multivalued.push({ table, nodeId: attribute.id });
        continue;
      }
      if (shape === 'compositeAttribute') {
        const children = compositeChildren.get(attribute.id) ?? [];
        const prefix = toIdentifier(label, 'composite');
        if (children.length === 0) {
          const { name: rawName, type } = splitType(label);
          const name = toIdentifier(rawName, 'attribute');
          if (!name) continue;
          const context = `Composite attribute "${label}" on ${table.name}`;
          const existing = table.columns.some((column) => column.name === name);
          addColumn(table, {
            name,
            type: resolveType(attribute, name, type, context),
            notNull: attribute.data.notNull ?? undefined,
            autoIncrement: attribute.data.autoIncrement || undefined,
          });
          if (existing) warnings.push(`${context} duplicates another column and was merged.`);
          assumptions.push(
            `${table.name}.${name} came from a composite attribute without child attributes.`,
          );
          continue;
        }
        for (const child of children) {
          const childLabel = child.data.label.trim() || 'part';
          const { name: rawChildName, type } = splitType(childLabel);
          const name = toIdentifier(`${prefix}_${rawChildName}`, 'attribute');
          const context = `Composite attribute "${label}" part "${childLabel}" on ${table.name}`;
          const column = addColumn(table, {
            name,
            type: resolveType(child, name, type, context),
            notNull: child.data.notNull ?? undefined,
            autoIncrement: child.data.autoIncrement || undefined,
          });
          const reference = child.data.references?.trim();
          if (reference) {
            explicitRefs.push({ table, column, raw: reference, note: 'foreign key' });
          }
        }
        assumptions.push(
          `${table.name}: composite attribute "${label}" was flattened into ${children.length} prefixed column${children.length === 1 ? '' : 's'}.`,
        );
        continue;
      }

      const { name: rawName, type } = splitType(label);
      const name = toIdentifier(rawName, 'attribute');
      if (!name) continue;
      const isKey = shape === 'keyAttribute';
      const isForeignKey = shape === 'foreignKeyAttribute';
      const context = `Attribute "${label}" on ${table.name}`;
      const duplicated = table.columns.some((column) => column.name === name);
      const column = addColumn(table, {
        name,
        type: resolveType(attribute, name, type, context),
        notNull: isKey ? true : attribute.data.notNull ?? (isForeignKey || undefined),
        autoIncrement: attribute.data.autoIncrement || undefined,
        comment: isKey ? 'primary key' : undefined,
      });
      if (duplicated) {
        warnings.push(
          `${context} collides with an existing column named ${name} after identifier cleanup and was merged. Rename one of them to keep both.`,
        );
      }
      if (isKey && !table.primaryKey.includes(name)) table.primaryKey.push(name);

      const reference = attribute.data.references?.trim();
      if (reference) {
        explicitRefs.push({ table, column, raw: reference, note: 'foreign key' });
      } else if (isForeignKey) {
        unresolvedForeignKeys.push({ table, column });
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
      assumptions.push(`${table.name}: existing "id" column was promoted to the primary key.`);
      continue;
    }
    table.columns.unshift({
      name: 'id',
      type: 'INT',
      notNull: true,
      autoIncrement: true,
      generated: true,
    });
    table.primaryKey.push('id');
    table.comments.push(
      `-- ${ident(table.name)}: no key attribute drawn, added a surrogate primary key`,
    );
    assumptions.push(
      `${table.name}: no key attribute was drawn, so an auto-increment "id" column was added.`,
    );
  }

  const findTables = (raw: string): SchemaTable[] => {
    const target = bare(raw);
    return tables.filter(
      (table) =>
        table.name === raw ||
        bare(table.name) === target ||
        bare(table.label) === target,
    );
  };

  const resolveExplicitReferences = (): void => {
    for (const entry of explicitRefs) {
      const parsed = parseReference(entry.raw);
      if (!parsed) {
        warnings.push(
          `${entry.table.name}.${entry.column.name}: empty foreign key reference was ignored.`,
        );
        continue;
      }
      const candidates = findTables(parsed.table);
      if (candidates.length === 0) {
        warnings.push(
          `${entry.table.name}.${entry.column.name}: referenced table "${parsed.table}" is not on the canvas.`,
        );
        continue;
      }
      if (candidates.length > 1) {
        warnings.push(
          `${entry.table.name}.${entry.column.name}: reference "${entry.raw}" matches ${candidates
            .map((table) => table.name)
            .join(', ')}; using ${candidates[0].name}.`,
        );
      }
      const refTable = candidates[0];
      const refColumnName = parsed.column;
      const refColumn = refColumnName
        ? refTable.columns.find(
            (column) => column.name === refColumnName || bare(column.name) === bare(refColumnName),
          )
        : primaryColumn(refTable);
      if (!refColumn) {
        warnings.push(
          `${entry.table.name}.${entry.column.name}: referenced column "${parsed.column}" does not exist in ${refTable.name}.`,
        );
        continue;
      }
      if (!refTable.primaryKey.includes(refColumn.name)) {
        warnings.push(
          `${entry.table.name}.${entry.column.name} references ${refTable.name}.${refColumn.name}, which is not the primary key. Add a unique index before creating this foreign key.`,
        );
      }
      addForeignKey(
        entry.table,
        [entry.column.name],
        refTable,
        [refColumn.name],
        entry.note,
      );
    }
  };

  // 4. Foreign key attributes without an explicit target: attempt a guess,
  // but make ambiguity visible instead of silently picking a table.
  const guessReferencedTable = (columnName: string, self: SchemaTable): SchemaTable | null => {
    const base = columnName.replace(/^fk_/, '').replace(/_?id$/, '');
    if (!base) return null;
    const target = bare(base);
    const candidates = tables.filter((candidate) => {
      if (candidate === self) return false;
      const name = bare(candidate.name);
      return name === target || name === `${target}s` || name.replace(/s$/, '') === target;
    });
    if (candidates.length > 1) {
      warnings.push(
        `${self.name}.${columnName} could reference ${candidates
          .map((table) => table.name)
          .join(', ')}; ${candidates[0].name} was chosen. Set an explicit reference to be sure.`,
      );
      assumptions.push(
        `${self.name}.${columnName} was matched by name to ${candidates[0].name}.`,
      );
    }
    return candidates[0] ?? null;
  };

  // 5. Attributes that belong to the relationship itself.
  const copyRelationshipAttribute = (target: SchemaTable, attributeId: string): void => {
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
    const context = `Relationship attribute "${label}" on ${target.name}`;
    const column = addColumn(target, {
      name,
      type: resolveType(attribute, name, type, context),
      notNull: isKey ? true : attribute.data.notNull ?? undefined,
      autoIncrement: attribute.data.autoIncrement || undefined,
    });
    if (isKey && !target.primaryKey.includes(name)) target.primaryKey.push(name);
    const reference = attribute.data.references?.trim();
    if (reference) {
      explicitRefs.push({ table: target, column, raw: reference, note: 'foreign key' });
    }
  };

  const createJunctionTable = (group: RelationshipGroup): void => {
    const unique = [...new Map(group.entities.map((entity) => [entity.id, entity])).values()];
    if (unique.length === 0) return;
    const label =
      group.label.trim() ||
      unique.map((entity) => entity.data.label).join('_') ||
      'junction';
    const table: SchemaTable = {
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
      const name = uniqueColumnName(table, `${source.name}_id`);
      table.columns.push({ name, type: ref.type, notNull: true });
      addForeignKey(table, [name], source, [ref.name], 'relationship');
      if (!keyColumns.includes(name)) keyColumns.push(name);
    }

    for (const attributeId of group.attributeIds) copyRelationshipAttribute(table, attributeId);

    table.primaryKey = [...new Set([...keyColumns, ...table.primaryKey])];
    if (table.primaryKey.length === 0) {
      table.columns.push({
        name: 'id',
        type: 'INT',
        notNull: true,
        autoIncrement: true,
        generated: true,
      });
      table.primaryKey = ['id'];
      assumptions.push(
        `${table.name}: junction table had no usable entity keys, so an auto-increment "id" was added.`,
      );
    }
  };

  // 6. Collect relationships.
  const groups: RelationshipGroup[] = [];

  for (const node of nodes) {
    const shape = node.data.shape;
    if (shape !== 'relationship' && shape !== 'weakRelationship' && shape !== 'isa') continue;

    const entities: AllNode[] = [];
    const cards = new Map<string, Cardinality | null>();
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
        cards.set(
          otherId,
          edge.source === otherId
            ? edgeCardinality(edge.data, 'source')
            : edgeCardinality(edge.data, 'target'),
        );
      } else if (ATTRIBUTE_SHAPES.has(other.data.shape)) {
        attributeIds.push(otherId);
      }
    }

    if (shape === 'isa') {
      if (entities.length >= 2) {
        warnings.push(
          `ISA "${node.data.label}" between ${entities
            .map((entity) => entity.data.label)
            .join(' and ')} is not mapped automatically. Choose an inheritance strategy before exporting.`,
        );
      }
      continue;
    }

    if (entities.length >= 1) {
      groups.push({ node, shape, label: node.data.label, entities, cards, attributeIds });
    } else {
      warnings.push(`Relationship "${node.data.label}" is not connected to any entity and was skipped.`);
    }
  }

  // Direct entity-to-entity connectors work like a relationship without a diamond.
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;
    if (!ENTITY_SHAPES.has(source.data.shape) || !ENTITY_SHAPES.has(target.data.shape)) continue;
    const cards = new Map<string, Cardinality | null>([
      [source.id, edgeCardinality(edge.data, 'source')],
      [target.id, edgeCardinality(edge.data, 'target')],
    ]);
    groups.push({
      node: source,
      shape: 'relationship',
      label: edge.data?.label ?? '',
      entities: [source, target],
      cards,
      attributeIds: [],
    });
  }

  const addSelfForeignKey = (
    table: SchemaTable,
    baseName: string,
    card: Cardinality | null,
    note: string,
  ): void => {
    const ref = primaryColumn(table);
    if (!ref) return;
    const name = uniqueColumnName(table, baseName);
    addColumn(table, {
      name,
      type: ref.type,
      notNull: isRequired(card) || undefined,
    });
    addForeignKey(table, [name], table, [ref.name], note);
  };

  const handledWeakGroups = new Set<RelationshipGroup>();

  // Identifying relationships: a weak entity inherits the owner's primary key.
  for (const group of groups) {
    if (group.shape !== 'weakRelationship') continue;
    const weak = group.entities.filter((entity) => entity.data.shape === 'weakEntity');
    const owners = group.entities.filter((entity) => entity.data.shape !== 'weakEntity');
    if (weak.length === 0 || owners.length === 0) continue;
    handledWeakGroups.add(group);
    for (const weakEntity of weak) {
      const weakTable = tableByNode.get(weakEntity.id);
      if (!weakTable) continue;
      for (const owner of owners) {
        const ownerTable = tableByNode.get(owner.id);
        if (!ownerTable) continue;
        const ref = primaryColumn(ownerTable);
        if (!ref) continue;
        const name = uniqueColumnName(weakTable, `${ownerTable.name}_id`);
        const column = addColumn(weakTable, {
          name,
          type: ref.type,
          notNull: true,
        });
        addForeignKey(weakTable, [name], ownerTable, [ref.name], 'identifying relationship');
        if (!weakTable.primaryKey.includes(name)) weakTable.primaryKey.push(name);
        if (!column.comment) {
          column.comment = `identifying key -> ${ownerTable.name}.${ref.name}`;
        }
      }
      weakTable.comments.push(
        `-- ${ident(weakTable.name)}: weak entity keyed by its owner's primary key`,
      );
      assumptions.push(
        `${weakTable.name}: the owner's key was added to the primary key because the entity is weak.`,
      );
    }
    for (const attributeId of group.attributeIds) {
      for (const weakEntity of weak) {
        const weakTable = tableByNode.get(weakEntity.id);
        if (weakTable) copyRelationshipAttribute(weakTable, attributeId);
      }
    }
  }

  // 7. Relationships become keys or junction tables.
  for (const group of groups) {
    if (handledWeakGroups.has(group)) continue;
    const entities = [...new Map(group.entities.map((entity) => [entity.id, entity])).values()];
    if (group.shape === 'isa') continue;

    if (entities.length === 1) {
      const entity = entities[0];
      const table = tableByNode.get(entity.id);
      if (!table) continue;
      const role = toIdentifier(group.label, 'parent');
      addSelfForeignKey(
        table,
        `${role}_id`,
        group.cards.get(entity.id) ?? null,
        `recursive relationship "${group.label.trim() || role}"`,
      );
      for (const attributeId of group.attributeIds) copyRelationshipAttribute(table, attributeId);
      warnings.push(
        `Relationship "${group.label}" is recursive; a nullable self-referencing foreign key was added to ${table.name}.`,
      );
      continue;
    }

    if (entities.length === 2) {
      const [first, second] = entities;
      const firstTable = tableByNode.get(first.id);
      const secondTable = tableByNode.get(second.id);
      if (!firstTable || !secondTable) continue;

      const firstCard = group.cards.get(first.id) ?? null;
      const secondCard = group.cards.get(second.id) ?? null;
      const known = firstCard !== null || secondCard !== null;
      const firstMany = isMany(firstCard);
      const secondMany = isMany(secondCard);

      if (!known) {
        createJunctionTable(group);
        warnings.push(
          `Relationship "${group.label || `${first.data.label}-${second.data.label}`}" has no cardinality. A junction table was created; set the cardinality to get a proper 1:N or 1:1 mapping.`,
        );
        assumptions.push(
          `${group.label || `${first.data.label}-${second.data.label}`}: unlabeled relationship treated as many-to-many.`,
        );
        continue;
      }

      if (firstMany && secondMany) {
        createJunctionTable(group);
        continue;
      }

      let childTable: SchemaTable;
      let parentTable: SchemaTable;
      let childCard: Cardinality | null;

      if (firstMany !== secondMany) {
        childTable = firstMany ? firstTable : secondTable;
        parentTable = firstMany ? secondTable : firstTable;
        childCard = firstMany ? firstCard : secondCard;
      } else {
        // 1:1 — put the FK on the optional side when one is optional.
        const firstOptional = firstCard?.min === 0;
        const secondOptional = secondCard?.min === 0;
        const childFirst = firstOptional && !secondOptional;
        childTable = childFirst ? firstTable : secondTable;
        parentTable = childFirst ? secondTable : firstTable;
        childCard = childFirst ? firstCard : secondCard;
        warnings.push(
          `Relationship "${group.label || `${first.data.label}-${second.data.label}`}" is one-to-one; the foreign key was placed on ${childTable.name}. Add a UNIQUE index to enforce it.`,
        );
      }

      const ref = primaryColumn(parentTable);
      if (!ref) continue;
      const columnName = uniqueColumnName(childTable, `${parentTable.name}_id`);
      addColumn(childTable, {
        name: columnName,
        type: ref.type,
        notNull: isRequired(childCard) || undefined,
      });
      addForeignKey(
        childTable,
        [columnName],
        parentTable,
        [ref.name],
        `relationship "${group.label.trim() || 'one-to-many'}"`,
      );
      for (const attributeId of group.attributeIds) {
        copyRelationshipAttribute(childTable, attributeId);
      }
      continue;
    }

    createJunctionTable(group);
    assumptions.push(
      `${group.label || 'relationship'}: ${entities.length}-way relationship was mapped to a junction table.`,
    );
  }

  // 8. Multivalued attributes get their own table.
  for (const entry of multivalued) {
    const attribute = nodeById.get(entry.nodeId);
    if (!attribute) continue;
    const label = attribute.data.label.replace(/:.*/, '').trim() || 'value';
    const table: SchemaTable = {
      name: uniqueName(`${entry.table.name}_${label}`, 'multivalued'),
      label,
      columns: [],
      primaryKey: [],
      comments: [`-- ${ident(label)}: multivalued attribute of ${ident(entry.table.name)}`],
    };

    const ref = primaryColumn(entry.table);
    if (ref) {
      const name = uniqueColumnName(table, `${entry.table.name}_id`);
      table.columns.push({ name, type: ref.type, notNull: true });
      addForeignKey(table, [name], entry.table, [ref.name], 'multivalued attribute');
    }
    const { type } = splitType(attribute.data.label);
    const valueName = uniqueColumnName(table, 'value');
    table.columns.push({
      name: valueName,
      type: resolveType(attribute, valueName, type, `Multivalued attribute "${label}"`),
      notNull: true,
    });
    table.primaryKey = table.columns.map((column) => column.name);
    tables.push(table);
    warnings.push(
      `${table.name}: the primary key is (owner key, value), which assumes the same value is not stored twice for one owner.`,
    );
  }

  // Resolve explicit references after every table (including junctions) exists.
  resolveExplicitReferences();

  // Remaining FK attributes without an explicit target: name-based guess.
  for (const { table, column } of unresolvedForeignKeys) {
    if (column.references) continue;
    const refTable = guessReferencedTable(column.name, table);
    const refColumn = refTable ? primaryColumn(refTable) : null;
    if (refTable && refColumn) {
      addForeignKey(table, [column.name], refTable, [refColumn.name], 'foreign key');
      assumptions.push(
        `${table.name}.${column.name} was matched to ${refTable.name}.${refColumn.name} by its name.`,
      );
    } else {
      warnings.push(
        `${table.name}.${column.name} is marked as a foreign key, but no matching table is on the canvas. Set an explicit reference in the inspector.`,
      );
    }
  }

  return { tables, foreignKeys: fks, warnings, assumptions };
}

/** Render a schema as MySQL DDL. */
export function renderMySql(
  schema: LogicalSchema,
  options: MysqlRenderOptions = {},
): string {
  const { drop = false } = options;
  const { tables, foreignKeys: fks, warnings, assumptions } = schema;

  const columnSql = (column: SchemaColumn): string => {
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
    `-- Mode: ${drop ? 'reset (DROP + CREATE)' : 'safe (CREATE IF NOT EXISTS, no drops)'}`,
  ];
  if (warnings.length > 0) {
    lines.push('--');
    for (const warning of warnings) lines.push(`-- Note: ${warning}`);
  }
  if (assumptions.length > 0) {
    lines.push('--');
    for (const assumption of assumptions) lines.push(`-- Assumption: ${assumption}`);
  }
  lines.push('', 'SET FOREIGN_KEY_CHECKS = 0;', '');

  for (const table of tables) {
    for (const comment of table.comments) lines.push(comment);
    if (drop) lines.push(`DROP TABLE IF EXISTS ${ident(table.name)};`);
    lines.push(
      `CREATE TABLE ${drop ? '' : 'IF NOT EXISTS '}${ident(table.name)} (`,
    );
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

  return lines.join('\n');
}

/** Backwards-compatible wrapper used by the existing toolbar export. */
export function generateMySql(
  nodes: AllNode[],
  edges: AllEdge[],
  options: MysqlRenderOptions = {},
): MysqlExport {
  const schema = buildSchema(nodes, edges);
  return {
    sql: renderMySql(schema, options),
    tables: schema.tables.length,
    foreignKeys: schema.foreignKeys.length,
    warnings: schema.warnings,
    assumptions: schema.assumptions,
  };
}
