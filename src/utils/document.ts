import type {
  AllEdge,
  AllNode,
  DiagramDocument,
  EdgeEndStyle,
  ErShape,
  Viewport,
} from '../types';
import { newId, newNodeId } from './ids';

const SHAPES: ErShape[] = [
  'entity',
  'weakEntity',
  'associativeEntity',
  'relationship',
  'weakRelationship',
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
  'isa',
  'note',
  'class',
];

const END_STYLES: EdgeEndStyle[] = [
  'none',
  'arrow',
  'triangle',
  'diamond',
  'crowfootOne',
  'crowfootMany',
  'crowfootZeroOne',
  'crowfootZeroMany',
];

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const asShape = (value: unknown): ErShape =>
  SHAPES.includes(value as ErShape) ? (value as ErShape) : 'entity';

const asEnd = (value: unknown): EdgeEndStyle =>
  END_STYLES.includes(value as EdgeEndStyle) ? (value as EdgeEndStyle) : 'none';

/** Coerce anything (localStorage payload, imported file) into a valid v2 document. */
export function sanitizeDocument(input: unknown): DiagramDocument | null {
  const root = asRecord(input);
  if (!root || !Array.isArray(root.nodes)) return null;

  const seenNodes = new Set<string>();
  const nodes: AllNode[] = [];
  for (const entry of root.nodes) {
    const record = asRecord(entry);
    if (!record) continue;
    let id = typeof record.id === 'string' && record.id ? record.id : newNodeId();
    while (seenNodes.has(id)) id = newNodeId();
    seenNodes.add(id);
    const data = asRecord(record.data);
    const position = asRecord(record.position);
    const shape = asShape(data?.shape);
    const node: AllNode = {
      id,
      type: 'erNode',
      position: {
        x: typeof position?.x === 'number' ? position.x : 0,
        y: typeof position?.y === 'number' ? position.y : 0,
      },
      data: {
        label: asString(data?.label, shape),
        shape,
      },
    };
    if (typeof data?.color === 'string' && data.color) node.data.color = data.color;
    if (typeof data?.attributes === 'string') node.data.attributes = data.attributes;
    if (typeof data?.methods === 'string') node.data.methods = data.methods;
    if (typeof data?.columnType === 'string' && data.columnType.trim()) {
      node.data.columnType = data.columnType.trim();
    }
    if (typeof data?.references === 'string' && data.references.trim()) {
      node.data.references = data.references.trim();
    }
    if (typeof data?.notNull === 'boolean') node.data.notNull = data.notNull;
    if (data?.autoIncrement === true) node.data.autoIncrement = true;
    nodes.push(node);
  }

  const edges: AllEdge[] = [];
  if (Array.isArray(root.edges)) {
    const seenEdges = new Set<string>();
    for (const entry of root.edges) {
      const record = asRecord(entry);
      if (!record) continue;
      const source = typeof record.source === 'string' ? record.source : '';
      const target = typeof record.target === 'string' ? record.target : '';
      if (!seenNodes.has(source) || !seenNodes.has(target)) continue;
      let id = typeof record.id === 'string' && record.id ? record.id : newId('edge');
      while (seenEdges.has(id)) id = newId('edge');
      seenEdges.add(id);
      const data = asRecord(record.data);
      edges.push({
        id,
        source,
        target,
        sourceHandle: typeof record.sourceHandle === 'string' ? record.sourceHandle : undefined,
        targetHandle: typeof record.targetHandle === 'string' ? record.targetHandle : undefined,
        type: 'erEdge',
        data: {
          label: asString(data?.label),
          sourceCardinality: asString(data?.sourceCardinality),
          targetCardinality: asString(data?.targetCardinality),
          sourceEnd: asEnd(data?.sourceEnd),
          targetEnd: asEnd(data?.targetEnd),
          dashed: data?.dashed === true,
        },
      });
    }
  }

  const viewportRecord = asRecord(root.viewport);
  const viewport: Viewport | undefined =
    viewportRecord &&
    typeof viewportRecord.x === 'number' &&
    typeof viewportRecord.y === 'number' &&
    typeof viewportRecord.zoom === 'number'
      ? { x: viewportRecord.x, y: viewportRecord.y, zoom: viewportRecord.zoom }
      : undefined;

  return { version: 2, nodes, edges, viewport };
}

/** Strip transient React Flow fields before persisting or exporting. */
export function serializeDocument(nodes: AllNode[], edges: AllEdge[], viewport?: Viewport): DiagramDocument {
  return {
    version: 2,
    nodes: nodes.map((node) => {
      const data: AllNode['data'] = { label: node.data.label, shape: node.data.shape };
      if (node.data.color) data.color = node.data.color;
      if (node.data.attributes) data.attributes = node.data.attributes;
      if (node.data.methods) data.methods = node.data.methods;
      if (node.data.columnType) data.columnType = node.data.columnType;
      if (node.data.references) data.references = node.data.references;
      if (node.data.notNull !== undefined) data.notNull = node.data.notNull;
      if (node.data.autoIncrement) data.autoIncrement = node.data.autoIncrement;
      return {
        id: node.id,
        type: 'erNode',
        position: { x: node.position.x, y: node.position.y },
        data,
      };
    }),
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      sourceHandle: edge.sourceHandle,
      targetHandle: edge.targetHandle,
      type: 'erEdge',
      data: {
        label: edge.data?.label,
        sourceCardinality: edge.data?.sourceCardinality,
        targetCardinality: edge.data?.targetCardinality,
        sourceEnd: edge.data?.sourceEnd,
        targetEnd: edge.data?.targetEnd,
        dashed: edge.data?.dashed,
      },
    })),
    ...(viewport ? { viewport } : {}),
  };
}
