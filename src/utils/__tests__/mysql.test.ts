import { describe, expect, test } from 'vitest';
import type { AllEdge, AllNode, ErShape } from '../../types';
import { buildSchema, generateMySql, typeWarning } from '../mysql';

function node(
  id: string,
  label: string,
  shape: ErShape,
  data: Record<string, unknown> = {},
): AllNode {
  return {
    id,
    type: 'erNode',
    position: { x: 0, y: 0 },
    data: { label, shape, ...data },
  } as AllNode;
}

function edge(id: string, source: string, target: string, data: Record<string, unknown> = {}): AllEdge {
  return { id, type: 'erEdge', source, target, data } as AllEdge;
}

/** Two UML class boxes: Order holds a foreign key to Customer. */
function customerOrder(): { nodes: AllNode[]; edges: AllEdge[] } {
  const nodes = [
    node('c1', 'Customer', 'class', {
      attributes: 'id : INT pk\nemail : VARCHAR(255)',
    }),
    node('o1', 'Order', 'class', {
      attributes: 'id : INT pk\ncustomer_id : INT references customer.id',
    }),
  ];
  return { nodes, edges: [] };
}

describe('generateMySql', () => {
  test('names tables from labels and keeps the declared columns', () => {
    const { nodes, edges } = customerOrder();
    const result = generateMySql(nodes, edges);

    expect(result.tables).toBe(2);
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS `customer`');
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS `order`');
    expect(result.sql).toContain('`email` VARCHAR(255)');
    expect(result.sql).toContain('PRIMARY KEY (`id`)');
  });

  test('never drops tables unless explicitly asked', () => {
    const { nodes, edges } = customerOrder();
    expect(generateMySql(nodes, edges).sql).not.toContain('DROP TABLE');
    expect(generateMySql(nodes, edges, { drop: true }).sql).toContain('DROP TABLE IF EXISTS');
  });

  test('emits the foreign key that the class line declares', () => {
    const { nodes, edges } = customerOrder();
    const result = generateMySql(nodes, edges);

    expect(result.foreignKeys).toBe(1);
    expect(result.sql).toContain('FOREIGN KEY (`customer_id`)');
    expect(result.sql).toContain('REFERENCES `customer` (`id`)');
  });

  test('adds a surrogate key when an entity has no key attribute', () => {
    const nodes = [node('p1', 'Publisher', 'entity')];
    const result = generateMySql(nodes, []);

    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS `publisher`');
    expect(result.sql).toContain('`id` INT NOT NULL AUTO_INCREMENT');
    expect(result.assumptions.join(' ')).toContain('auto-increment');
  });

  test('turns a many-to-many relationship into a junction table', () => {
    const nodes = [
      node('s1', 'Student', 'entity'),
      node('c1', 'Course', 'entity'),
      node('r1', 'Enrols', 'relationship'),
    ];
    // Entity key attributes so the junction has real columns.
    // Each entity participates many times in the relationship: M:N.
    const edges = [
      edge('e1', 's1', 'r1', { sourceCardinality: 'N', targetCardinality: '1' }),
      edge('e2', 'c1', 'r1', { sourceCardinality: 'N', targetCardinality: '1' }),
    ];
    const schema = buildSchema(nodes, edges);
    const junction = schema.tables.find((table) => table.name === 'enrols');

    expect(junction).toBeDefined();
    expect(junction?.columns.map((column) => column.name)).toEqual([
      'student_id',
      'course_id',
    ]);
    expect(junction?.primaryKey).toEqual(['student_id', 'course_id']);
  });

  test('quotes identifiers that need escaping', () => {
    const nodes = [
      node('c1', 'Order Item', 'class', { attributes: 'id : INT pk' }),
    ];
    const result = generateMySql(nodes, []);
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS `order_item`');
  });

  test('reports the generated date and mode in the header', () => {
    const { nodes, edges } = customerOrder();
    expect(generateMySql(nodes, edges).sql).toMatch(/Generated \d{4}-\d{2}-\d{2}T/);
    expect(generateMySql(nodes, edges).sql).toContain('Mode: safe');
    expect(generateMySql(nodes, edges, { drop: true }).sql).toContain('Mode: reset');
  });
});

describe('typeWarning', () => {
  test('accepts valid MySQL types and UML aliases', () => {
    expect(typeWarning('INT')).toBeNull();
    expect(typeWarning('VARCHAR(120)')).toBeNull();
    expect(typeWarning('DECIMAL(10,2)')).toBeNull();
    expect(typeWarning('string')).toBeNull();
  });

  test('flags a bare VARCHAR and unknown types', () => {
    expect(typeWarning('VARCHAR')).toContain('length');
    expect(typeWarning('WIDGET')).toContain('not a recognised');
  });

  test('ignores an empty type', () => {
    expect(typeWarning('')).toBeNull();
    expect(typeWarning('  ')).toBeNull();
  });
});
