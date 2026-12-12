import { describe, expect, test } from 'vitest';
import type { AllEdge, AllNode } from '../../types';
import { sanitizeDocument, serializeDocument } from '../document';

function node(id: string, label: string, shape = 'entity' as const): AllNode {
  return {
    id,
    type: 'erNode',
    position: { x: 12, y: 34 },
    data: { label, shape },
  } as AllNode;
}

function edge(id: string, source: string, target: string): AllEdge {
  return {
    id,
    type: 'erEdge',
    source,
    target,
    data: { label: 'has', sourceCardinality: '1', targetCardinality: 'N' },
  } as AllEdge;
}

describe('serializeDocument', () => {
  test('stores version 2, nodes, edges and viewport', () => {
    const nodes = [node('a', 'Customer'), node('b', 'Order')];
    const edges = [edge('e1', 'a', 'b')];
    const document = serializeDocument(nodes, edges, { x: 5, y: 6, zoom: 1.5 });

    expect(document.version).toBe(2);
    expect(document.nodes).toHaveLength(2);
    expect(document.edges).toHaveLength(1);
    expect(document.viewport).toEqual({ x: 5, y: 6, zoom: 1.5 });
  });
});

describe('sanitizeDocument', () => {
  test('accepts a saved document and preserves ids, labels and positions', () => {
    const document = serializeDocument(
      [node('a', 'Customer'), node('b', 'Order')],
      [edge('e1', 'a', 'b')],
    );
    const restored = sanitizeDocument(document);

    expect(restored).not.toBeNull();
    expect(restored?.version).toBe(2);
    expect(restored?.nodes.map((item) => item.id)).toEqual(['a', 'b']);
    expect(restored?.nodes[0]?.data.label).toBe('Customer');
    expect(restored?.nodes[0]?.position).toEqual({ x: 12, y: 34 });
    expect(restored?.edges[0]?.data?.label).toBe('has');
  });

  test('rejects input without a nodes array', () => {
    expect(sanitizeDocument(null)).toBeNull();
    expect(sanitizeDocument('nope')).toBeNull();
    expect(sanitizeDocument({})).toBeNull();
    expect(sanitizeDocument({ nodes: 'not-an-array' })).toBeNull();
  });

  test('drops edges whose endpoints do not exist', () => {
    const restored = sanitizeDocument({
      nodes: [{ id: 'a', data: { label: 'Customer', shape: 'entity' } }],
      edges: [
        { id: 'e1', source: 'a', target: 'missing' },
        { id: 'e2', source: 'a', target: 'a' },
      ],
    });
    expect(restored?.edges.map((item) => item.id)).toEqual(['e2']);
  });

  test('gives duplicate node ids a fresh id instead of silently merging', () => {
    const restored = sanitizeDocument({
      nodes: [
        { id: 'same', data: { label: 'One', shape: 'entity' } },
        { id: 'same', data: { label: 'Two', shape: 'entity' } },
      ],
    });
    expect(restored?.nodes).toHaveLength(2);
    expect(restored?.nodes[0]?.id).not.toBe(restored?.nodes[1]?.id);
  });

  test('falls back to the shape name when a label is missing', () => {
    const restored = sanitizeDocument({ nodes: [{ data: { shape: 'relationship' } }] });
    expect(restored?.nodes[0]?.data.label).toBe('relationship');
  });

  test('keeps an unknown shape as a safe default rather than dropping the node', () => {
    const restored = sanitizeDocument({
      nodes: [{ id: 'x', data: { label: 'Odd', shape: 'nonsense' } }],
    });
    expect(restored?.nodes).toHaveLength(1);
    expect(restored?.nodes[0]?.data.label).toBe('Odd');
  });
});

