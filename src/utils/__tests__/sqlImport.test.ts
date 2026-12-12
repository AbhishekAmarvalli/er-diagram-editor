import { describe, expect, test } from 'vitest';
import type { AllNode } from '../../types';
import { generateMySql } from '../mysql';
import { importMySql } from '../sqlImport';

const DDL = `
CREATE TABLE customers (
  id INT PRIMARY KEY,
  email VARCHAR(255) NOT NULL
);

CREATE TABLE orders (
  id INT PRIMARY KEY,
  customer_id INT NOT NULL,
  total DECIMAL(10,2),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers (id)
);
`;

describe('importMySql', () => {
  test('reads both tables and their columns', () => {
    const result = importMySql(DDL);
    const labels = result.nodes.map((item: AllNode) => item.data.label);

    expect(labels).toContain('customers');
    expect(labels).toContain('orders');

    const orders = result.nodes.find((item: AllNode) => item.data.label === 'orders');
    expect(orders).toBeDefined();

    // Imported columns become attribute nodes, not a text blob.
    const customerId = result.nodes.find((item: AllNode) => item.data.label === 'customer_id');
    expect(customerId?.data.shape).toBe('foreignKeyAttribute');
    expect(customerId?.data.columnType).toBe('INT');
    expect(customerId?.data.references).toBe('customers.id');

    const total = result.nodes.find((item: AllNode) => item.data.label === 'total');
    expect(total?.data.columnType).toBe('DECIMAL(10,2)');
  });

  test('creates an edge for the declared foreign key', () => {
    const result = importMySql(DDL);
    expect(result.edges.length).toBeGreaterThanOrEqual(1);
    expect(result.warnings.join(' ')).not.toContain('could not');
  });

  test('survives a round trip back to DDL', () => {
    const imported = importMySql(DDL);
    const exported = generateMySql(imported.nodes, imported.edges);

    expect(exported.sql).toContain('CREATE TABLE IF NOT EXISTS `customers`');
    expect(exported.sql).toContain('CREATE TABLE IF NOT EXISTS `orders`');
    expect(exported.sql).toContain('`email`');
    expect(exported.sql).toContain('`total`');
  });

  test('reports invalid SQL instead of throwing', () => {
    const result = importMySql('this is not sql');
    expect(result.nodes).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  test('ignores DROP TABLE statements but still reads the CREATEs', () => {
    const result = importMySql(`
      DROP TABLE IF EXISTS users;
      CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(80));
    `);
    const users = result.nodes.find((item: AllNode) => item.data.label === 'users');
    expect(users).toBeDefined();
    const name = result.nodes.find((item: AllNode) => item.data.label === 'name');
    expect(name?.data.columnType).toBe('VARCHAR(80)');
  });
});
