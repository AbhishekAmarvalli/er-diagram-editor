import type { AllEdge, AllNode } from '../types';
import { newId, newNodeId } from './ids';
import { layoutDiagram } from './layout';

export type SqlImportResult = {
  nodes: AllNode[];
  edges: AllEdge[];
  tables: number;
  columns: number;
  foreignKeys: number;
  warnings: string[];
};

type ParsedReference = {
  table: string;
  columns: string[];
};

type ParsedColumn = {
  name: string;
  type: string;
  notNull: boolean;
  autoIncrement: boolean;
  primary: boolean;
  references?: ParsedReference;
};

type ParsedForeignKey = {
  columns: string[];
  table: string;
  refColumns: string[];
};

type ParsedTable = {
  name: string;
  columns: ParsedColumn[];
  primaryKey: string[];
  foreignKeys: ParsedForeignKey[];
};

type Statement = { text: string; line: number };

const unquote = (value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '`' || first === '"' || first === "'") && first === last) {
      return trimmed.slice(1, -1).replaceAll(first + first, first);
    }
  }
  return trimmed;
};

/** Split `db`.`table` into identifier parts without breaking quoted names. */
const identifierPath = (raw: string): string[] => {
  const parts: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '`' || char === '"') {
      quote = char;
      current += char;
      continue;
    }
    if (char === '.') {
      if (current.trim()) parts.push(unquote(current));
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(unquote(current));
  return parts;
};

const lastIdentifier = (raw: string): string => {
  const parts = identifierPath(raw);
  return parts[parts.length - 1] ?? unquote(raw);
};

const stripComments = (input: string): string => {
  let output = '';
  let quote: string | null = null;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const next = input[index + 1];

    if (quote) {
      output += char;
      if (char === '\\' && next !== undefined) {
        output += next;
        index += 1;
        continue;
      }
      if (char === quote) {
        if (next === quote) {
          output += next;
          index += 1;
          continue;
        }
        quote = null;
      }
      continue;
    }

    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      output += char;
      continue;
    }
    if (char === '-' && next === '-') {
      while (index < input.length && input[index] !== '\n') {
        output += ' ';
        index += 1;
      }
      if (index < input.length) output += '\n';
      continue;
    }
    if (char === '#') {
      while (index < input.length && input[index] !== '\n') {
        output += ' ';
        index += 1;
      }
      if (index < input.length) output += '\n';
      continue;
    }
    if (char === '/' && next === '*') {
      output += '  ';
      index += 2;
      while (index < input.length && !(input[index] === '*' && input[index + 1] === '/')) {
        output += input[index] === '\n' ? '\n' : ' ';
        index += 1;
      }
      if (index < input.length) {
        output += '  ';
        index += 1;
      }
      continue;
    }
    output += char;
  }
  return output;
};

const lineAt = (text: string, offset: number): number =>
  text.slice(0, offset).split('\n').length;

const splitStatements = (text: string): Statement[] => {
  const statements: Statement[] = [];
  let start = 0;
  let depth = 0;
  let quote: string | null = null;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (quote) {
      if (char === '\\') {
        index += 1;
        continue;
      }
      if (char === quote) {
        if (next === quote) {
          index += 1;
          continue;
        }
        quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      continue;
    }
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (char === ';' && depth === 0) {
      const statement = text.slice(start, index).trim();
      if (statement) statements.push({ text: statement, line: lineAt(text, start) });
      start = index + 1;
    }
  }

  const tail = text.slice(start).trim();
  if (tail) statements.push({ text: tail, line: lineAt(text, start) });
  return statements;
};

const splitTopLevel = (text: string, delimiter = ','): string[] => {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let quote: string | null = null;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (quote) {
      current += char;
      if (char === '\\') {
        if (next !== undefined) {
          current += next;
          index += 1;
        }
        continue;
      }
      if (char === quote) {
        if (next === quote) {
          current += next;
          index += 1;
          continue;
        }
        quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      current += char;
      continue;
    }
    if (char === '(') {
      depth += 1;
      current += char;
      continue;
    }
    if (char === ')') {
      depth = Math.max(0, depth - 1);
      current += char;
      continue;
    }
    if (char === delimiter && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
};

const balancedBody = (text: string, openIndex: number): string => {
  let depth = 0;
  let quote: string | null = null;
  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === '\\') {
        index += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      continue;
    }
    if (char === '(') depth += 1;
    else if (char === ')') {
      depth -= 1;
      if (depth === 0) return text.slice(openIndex + 1, index);
    }
  }
  return text.slice(openIndex + 1);
};

const TYPE_STOPS = [
  'NOT',
  'NULL',
  'DEFAULT',
  'AUTO_INCREMENT',
  'PRIMARY',
  'UNIQUE',
  'KEY',
  'COMMENT',
  'COLLATE',
  'REFERENCES',
  'GENERATED',
  'CHECK',
  'CHARACTER',
  'ON',
  'USING',
  'INVISIBLE',
  'VISIBLE',
  'SRID',
  'COLUMN_FORMAT',
  'STORAGE',
  'AS',
];

const typeEnd = (text: string): number => {
  let depth = 0;
  let quote: string | null = null;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === '\\') {
        index += 1;
        continue;
      }
      if (char === quote) {
        if (text[index + 1] === quote) {
          index += 1;
          continue;
        }
        quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      continue;
    }
    if (char === '(') {
      depth += 1;
      continue;
    }
    if (char === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth > 0) continue;
    if (index > 0 && /[A-Za-z0-9_$]/.test(text[index - 1])) continue;
    for (const stop of TYPE_STOPS) {
      if (text.slice(index, index + stop.length).toUpperCase() !== stop) continue;
      const after = text[index + stop.length];
      if (after && /[A-Za-z0-9_$]/.test(after)) continue;
      return index;
    }
  }
  return text.length;
};

const readToken = (text: string): { token: string; rest: string } | null => {
  const trimmed = text.replace(/^\s+/, '');
  if (!trimmed) return null;
  const first = trimmed[0];
  if (first === '`' || first === '"' || first === "'") {
    for (let index = 1; index < trimmed.length; index += 1) {
      if (trimmed[index] === '\\') {
        index += 1;
        continue;
      }
      if (trimmed[index] === first) {
        if (trimmed[index + 1] === first) {
          index += 1;
          continue;
        }
        return {
          token: unquote(trimmed.slice(0, index + 1)),
          rest: trimmed.slice(index + 1),
        };
      }
    }
    return null;
  }
  const match = trimmed.match(/^[^\s(]+/);
  if (!match) return null;
  return { token: match[0], rest: trimmed.slice(match[0].length) };
};

const parseColumnList = (raw: string): string[] =>
  splitTopLevel(raw)
    .map((item) => unquote(item).replace(/\([^)]*\)$/, '').trim())
    .filter(Boolean);

const parseForeignKey = (text: string): ParsedForeignKey | null => {
  const match =
    /^(?:CONSTRAINT\s+(?:`[^`]+`|"[^"]+"|[\w$]+)\s+)?FOREIGN\s+KEY\s*(?:`[^`]+`|"[^"]+"|[\w$]+)?\s*\(([^)]*)\)\s*REFERENCES\s+([^\s(]+)\s*(?:\(([^)]*)\))?/i.exec(
      text.trim(),
    );
  if (!match) return null;
  return {
    columns: parseColumnList(match[1]),
    table: lastIdentifier(match[2]),
    refColumns: match[3] ? parseColumnList(match[3]) : [],
  };
};

const parsePrimaryKey = (text: string): string[] | null => {
  const match =
    /^(?:CONSTRAINT\s+(?:`[^`]+`|"[^"]+"|[\w$]+)\s+)?PRIMARY\s+KEY\s*(?:USING\s+\w+\s*)?\(([\s\S]*)\)/i.exec(
      text.trim(),
    );
  return match ? parseColumnList(match[1]) : null;
};

const parseColumn = (text: string): ParsedColumn | null => {
  const first = readToken(text);
  if (!first) return null;
  const name = first.token;
  const rest = first.rest.trim();
  if (!rest) return null;

  const cut = typeEnd(rest);
  const type = rest.slice(0, cut).replace(/\s+/g, ' ').trim() || 'VARCHAR(255)';
  const tail = rest.slice(cut);

  if (/^(PRIMARY|KEY|INDEX|UNIQUE|FOREIGN|CONSTRAINT|CHECK|FULLTEXT|SPATIAL)\b/i.test(rest)) {
    return null;
  }

  const referenceMatch =
    /\bREFERENCES\s+([^\s(]+)\s*(?:\(([^)]*)\))?/i.exec(tail);
  const references = referenceMatch
    ? {
        table: lastIdentifier(referenceMatch[1]),
        columns: referenceMatch[2] ? parseColumnList(referenceMatch[2]) : [],
      }
    : undefined;

  return {
    name,
    type,
    notNull: /\bNOT\s+NULL\b/i.test(tail),
    autoIncrement: /\bAUTO_INCREMENT\b/i.test(tail) || /^SERIAL$/i.test(type),
    primary: /\bPRIMARY\s+KEY\b/i.test(tail),
    references,
  };
};

const tableKey = (name: string): string => name.toLowerCase();

/**
 * Parse a practical subset of MySQL DDL: CREATE TABLE (columns, inline and
 * table-level PRIMARY KEY / FOREIGN KEY / REFERENCES), ALTER TABLE ADD
 * PRIMARY KEY / FOREIGN KEY, comments and quoted identifiers.
 *
 * Everything that is not represented is reported in `warnings` instead of
 * being dropped silently.
 */
export function importMySql(sql: string): SqlImportResult {
  const warnings: string[] = [];
  const seenWarnings = new Set<string>();
  const warn = (message: string): void => {
    if (seenWarnings.has(message)) return;
    seenWarnings.add(message);
    warnings.push(message);
  };

  const text = stripComments(sql);
  const statements = splitStatements(text);
  const tables: ParsedTable[] = [];
  const tableMap = new Map<string, ParsedTable>();
  const alters: Statement[] = [];
  let ignored = 0;

  for (const statement of statements) {
    const head = statement.text.trim();

    if (/^CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+)?TABLE\b/i.test(head)) {
      const prefix = /^CREATE\s+(?:OR\s+REPLACE\s+)?(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(
        head,
      );
      if (!prefix) continue;
      const rest = head.slice(prefix[0].length);
      const open = rest.indexOf('(');
      if (open < 0) {
        warn(`Line ${statement.line}: CREATE TABLE has no column list and was skipped.`);
        continue;
      }
      const namePart = rest.slice(0, open).trim();
      if (/^LIKE\b/i.test(namePart)) {
        warn(`Line ${statement.line}: CREATE TABLE … LIKE is not supported.`);
        continue;
      }
      const name = lastIdentifier(namePart);
      if (!name) {
        warn(`Line ${statement.line}: table name could not be read.`);
        continue;
      }
      if (tableMap.has(tableKey(name))) {
        warn(`Line ${statement.line}: duplicate table "${name}" was skipped.`);
        continue;
      }

      const body = balancedBody(rest, open);
      const table: ParsedTable = { name, columns: [], primaryKey: [], foreignKeys: [] };
      const inlineForeignKeys: ParsedForeignKey[] = [];

      for (const part of splitTopLevel(body)) {
        const trimmed = part.trim();
        if (!trimmed) continue;

        const primary = parsePrimaryKey(trimmed);
        if (primary) {
          table.primaryKey.push(...primary);
          continue;
        }
        const foreign = parseForeignKey(trimmed);
        if (foreign) {
          table.foreignKeys.push(foreign);
          continue;
        }
        if (
          /^(?:CONSTRAINT\s+\S+\s+)?(?:UNIQUE|KEY|INDEX|FULLTEXT|SPATIAL|CHECK)\b/i.test(trimmed)
        ) {
          warn(
            `Line ${statement.line}: ${trimmed.split(/\s+/)[0].toUpperCase()} constraint on "${name}" is not represented in the diagram.`,
          );
          continue;
        }

        const column = parseColumn(trimmed);
        if (!column) {
          warn(`Line ${statement.line}: could not read definition "${trimmed.slice(0, 60)}".`);
          continue;
        }
        if (table.columns.some((item) => item.name.toLowerCase() === column.name.toLowerCase())) {
          warn(`Line ${statement.line}: duplicate column "${column.name}" on "${name}" was skipped.`);
          continue;
        }
        table.columns.push(column);
        if (column.primary && !table.primaryKey.includes(column.name)) {
          table.primaryKey.push(column.name);
        }
        if (column.references) {
          inlineForeignKeys.push({
            columns: [column.name],
            table: column.references.table,
            refColumns: column.references.columns,
          });
        }
      }

      table.foreignKeys.push(...inlineForeignKeys);
      tables.push(table);
      tableMap.set(tableKey(name), table);
      continue;
    }

    if (/^ALTER\s+TABLE\b/i.test(head)) {
      alters.push(statement);
      continue;
    }

    if (
      /^(?:INSERT|REPLACE|UPDATE|DELETE|LOCK\s+TABLES|UNLOCK\s+TABLES|SET\b|USE\b|START\s+TRANSACTION|BEGIN\b|COMMIT\b|ROLLBACK\b|DELIMITER\b|DROP\s+TABLE\b|CREATE\s+DATABASE\b|DROP\s+DATABASE\b)/i.test(
        head,
      )
    ) {
      ignored += 1;
      continue;
    }

    if (
      /^(?:CREATE|ALTER|DROP|RENAME)\s+(?:OR\s+REPLACE\s+)?(?:VIEW|TRIGGER|PROCEDURE|FUNCTION|EVENT|INDEX|DATABASE|SCHEMA)\b/i.test(
        head,
      )
    ) {
      warn(
        `Line ${statement.line}: ${head.split(/\s+/).slice(0, 2).join(' ').toUpperCase()} is not represented in the diagram.`,
      );
      continue;
    }

    ignored += 1;
  }

  if (tables.length === 0) {
    warn('No CREATE TABLE statements were found. Paste a MySQL schema that creates at least one table.');
  }

  // Apply ALTER TABLE statements after all tables are known.
  for (const statement of alters) {
    const match = /^ALTER\s+TABLE\s+([^\s]+)\s+([\s\S]+)$/i.exec(statement.text.trim());
    if (!match) continue;
    const name = lastIdentifier(match[1]);
    const table = tableMap.get(tableKey(name));
    if (!table) {
      warn(`Line ${statement.line}: ALTER TABLE references unknown table "${name}".`);
      continue;
    }
    for (const clause of splitTopLevel(match[2])) {
      const body = clause.replace(/^\s*ADD\s+/i, '').trim();
      const primary = parsePrimaryKey(body);
      if (primary) {
        for (const column of primary) {
          if (!table.primaryKey.includes(column)) table.primaryKey.push(column);
        }
        continue;
      }
      const foreign = parseForeignKey(body);
      if (foreign) {
        table.foreignKeys.push(foreign);
        continue;
      }
      warn(
        `Line ${statement.line}: ALTER TABLE "${name}" clause "${body.slice(0, 60)}" is not represented.`,
      );
    }
  }

  const nodes: AllNode[] = [];
  const edges: AllEdge[] = [];
  const attributeByColumn = new Map<string, AllNode>();
  const entityByTable = new Map<string, AllNode>();
  let columnCount = 0;
  let foreignKeyCount = 0;

  for (const table of tables) {
    const entityId = newNodeId();
    const entity: AllNode = {
      id: entityId,
      type: 'erNode',
      position: { x: 0, y: 0 },
      data: { shape: 'entity', label: table.name },
    };
    nodes.push(entity);
    entityByTable.set(tableKey(table.name), entity);

    if (table.primaryKey.length === 0) {
      warn(
        `Table "${table.name}" has no primary key in the SQL. The exporter will add a surrogate id unless you mark a key attribute.`,
      );
    }

    const fkColumns = new Map<string, { table: string; column: string }>();
    for (const foreign of table.foreignKeys) {
      for (let index = 0; index < foreign.columns.length; index += 1) {
        const column = foreign.columns[index];
        const refColumn = foreign.refColumns[index] ?? foreign.refColumns[0] ?? '';
        fkColumns.set(column.toLowerCase(), { table: foreign.table, column: refColumn });
      }
    }

    for (const column of table.columns) {
      const isPrimary = table.primaryKey.some(
        (key) => key.toLowerCase() === column.name.toLowerCase(),
      );
      const reference = fkColumns.get(column.name.toLowerCase());
      const shape = isPrimary
        ? 'keyAttribute'
        : reference
          ? 'foreignKeyAttribute'
          : 'attribute';
      const attribute: AllNode = {
        id: newNodeId(),
        type: 'erNode',
        position: { x: 0, y: 0 },
        data: {
          shape,
          label: column.name,
          columnType: column.type,
          notNull: isPrimary || column.notNull,
        },
      };
      if (column.autoIncrement) attribute.data.autoIncrement = true;
      if (reference) {
        attribute.data.references = reference.column
          ? `${reference.table}.${reference.column}`
          : reference.table;
      }
      nodes.push(attribute);
      attributeByColumn.set(`${tableKey(table.name)}|${column.name.toLowerCase()}`, attribute);
      columnCount += 1;

      edges.push({
        id: newId('edge'),
        source: entityId,
        target: attribute.id,
        sourceHandle: 'top',
        targetHandle: 'bottom',
        type: 'erEdge',
        data: { label: '' },
      });
    }
  }

  // Validate foreign key targets and count them.
  for (const table of tables) {
    for (const foreign of table.foreignKeys) {
      const target = tableMap.get(tableKey(foreign.table));
      if (!target) {
        warn(
          `Table "${table.name}" references "${foreign.table}", which is not defined in the SQL. The reference was kept but cannot be matched.`,
        );
      }
      foreignKeyCount += 1;
      if (foreign.columns.length > 1) {
        warn(
          `Composite foreign key ${table.name}(${foreign.columns.join(', ')}) is represented as separate references; it will be exported as separate single-column foreign keys.`,
        );
      }
      if (target && foreign.refColumns.length === 0) {
        warn(
          `Foreign key ${table.name}(${foreign.columns.join(', ')}) does not name target columns; add an explicit reference in the inspector.`,
        );
      }
    }
  }

  const positions = layoutDiagram(nodes, edges);
  const positioned = nodes.map((node) => {
    const position = positions.get(node.id);
    return position ? { ...node, position } : node;
  });

  if (ignored > 0) {
    warn(`${ignored} non-schema statement${ignored === 1 ? '' : 's'} (data, settings, locks) were ignored.`);
  }

  return {
    nodes: positioned,
    edges,
    tables: tables.length,
    columns: columnCount,
    foreignKeys: foreignKeyCount,
    warnings,
  };
}
