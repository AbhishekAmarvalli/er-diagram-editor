import { describe, expect, test } from 'vitest';
import type { AllEdge, AllNode, ErShape } from '../../types';
import { validateDiagram } from '../validate';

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

function edge(id: string, source: string, target: string): AllEdge {
  return { id, type: 'erEdge', source, target, data: {} } as AllEdge;
}

describe('validateDiagram', () => {
  test('reports an empty canvas as info, not an error', () => {
    const report = validateDiagram([], []);
    expect(report.errors).toBe(0);
    expect(report.infos).toBeGreaterThanOrEqual(1);
    expect(report.issues.map((issue) => issue.title)).toContain('Canvas is empty');
  });

  test('counts match the issues returned', () => {
    const report = validateDiagram([node('a', 'Customer', 'entity')], []);
    const errors = report.issues.filter((issue) => issue.severity === 'error').length;
    const warnings = report.issues.filter((issue) => issue.severity === 'warning').length;
    const infos = report.issues.filter((issue) => issue.severity === 'info').length;

    expect(report.errors).toBe(errors);
    expect(report.warnings).toBe(warnings);
    expect(report.infos).toBe(infos);
  });

  test('flags an entity with no name', () => {
    const report = validateDiagram([node('a', '', 'entity')], []);
    expect(report.errors).toBeGreaterThanOrEqual(1);
    expect(report.issues.some((issue) => issue.title === 'Entity has no name')).toBe(true);
  });

  test('every issue points at something that exists', () => {
    const nodes = [
      node('a', 'Customer', 'entity'),
      node('a1', 'email', 'attribute', { columnType: 'VARCHAR' }),
    ];
    const edges = [edge('e1', 'a1', 'a')];
    const report = validateDiagram(nodes, edges);
    const nodeIds = new Set(nodes.map((item) => item.id));
    const edgeIds = new Set(edges.map((item) => item.id));

    for (const issue of report.issues) {
      for (const id of issue.nodeIds) expect(nodeIds.has(id)).toBe(true);
      for (const id of issue.edgeIds) expect(edgeIds.has(id)).toBe(true);
    }
  });

  test('warns about a bare VARCHAR column type', () => {
    const nodes = [
      node('a', 'Customer', 'entity'),
      node('a1', 'email', 'attribute', { columnType: 'VARCHAR' }),
    ];
    const report = validateDiagram(nodes, [edge('e1', 'a1', 'a')]);
    expect(report.issues.some((issue) => issue.title.startsWith('Invalid type'))).toBe(true);
  });

  test('says what it checked and what it did not', () => {
    const report = validateDiagram([node('a', 'Customer', 'entity')], []);
    expect(Array.isArray(report.checked)).toBe(true);
    expect(Array.isArray(report.notChecked)).toBe(true);
    expect(report.checked.length).toBeGreaterThan(0);
  });
});
