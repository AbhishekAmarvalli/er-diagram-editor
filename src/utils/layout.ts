import type { AllEdge, AllNode, ErShape } from '../types';
import { findTemplate } from '../templates';

const ATTRIBUTE_SHAPES = new Set<ErShape>([
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
]);
const NOTE_SHAPES = new Set<ErShape>(['note']);
const CORE_SHAPES = new Set<ErShape>([
  'entity',
  'weakEntity',
  'associativeEntity',
  'class',
  'relationship',
  'weakRelationship',
  'isa',
]);

const HORIZONTAL_GAP = 110;
const LAYER_GAP = 150;
const ATTRIBUTE_GAP = 176;
const ATTRIBUTE_ROW_HEIGHT = 104;

type Size = { width: number; height: number };
type Point = { x: number; y: number };

const sizeOf = (node: AllNode): Size => {
  const template = findTemplate(node.data.shape);
  return {
    width: node.measured?.width ?? template.width,
    height: node.measured?.height ?? template.height,
  };
};

/**
 * Lay out the structural nodes in BFS layers, then place attributes above
 * their owners and notes to the side. Layout is presentation only — it never
 * changes cardinality or schema semantics.
 */
export function layoutDiagram(nodes: AllNode[], edges: AllEdge[]): Map<string, Point> {
  const positions = new Map<string, Point>();
  if (nodes.length === 0) return positions;

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const core = nodes.filter((node) => CORE_SHAPES.has(node.data.shape));
  const attributes = nodes.filter((node) => ATTRIBUTE_SHAPES.has(node.data.shape));
  const notes = nodes.filter((node) => NOTE_SHAPES.has(node.data.shape));

  const coreAdjacency = new Map<string, string[]>();
  const attrOwners = new Map<string, string[]>();
  const compositeParent = new Map<string, string>();
  const attrAdjacency = new Map<string, string[]>();

  const push = (map: Map<string, string[]>, key: string, value: string) => {
    const list = map.get(key);
    if (list) {
      if (!list.includes(value)) list.push(value);
    } else {
      map.set(key, [value]);
    }
  };

  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;
    const sourceCore = CORE_SHAPES.has(source.data.shape);
    const targetCore = CORE_SHAPES.has(target.data.shape);
    const sourceAttr = ATTRIBUTE_SHAPES.has(source.data.shape);
    const targetAttr = ATTRIBUTE_SHAPES.has(target.data.shape);

    if (sourceCore && targetCore) {
      push(coreAdjacency, source.id, target.id);
      push(coreAdjacency, target.id, source.id);
    } else if (sourceCore && targetAttr) {
      push(attrOwners, target.id, source.id);
    } else if (targetCore && sourceAttr) {
      push(attrOwners, source.id, target.id);
    } else if (sourceAttr && targetAttr) {
      push(attrAdjacency, source.id, target.id);
      push(attrAdjacency, target.id, source.id);
      if (source.data.shape === 'compositeAttribute') {
        if (!compositeParent.has(target.id)) compositeParent.set(target.id, source.id);
      }
      if (target.data.shape === 'compositeAttribute') {
        if (!compositeParent.has(source.id)) compositeParent.set(source.id, target.id);
      }
    }
  }

  // Components of the structural graph.
  const visited = new Set<string>();
  const components: string[][] = [];
  for (const node of core) {
    if (visited.has(node.id)) continue;
    const stack = [node.id];
    const component: string[] = [];
    visited.add(node.id);
    while (stack.length > 0) {
      const id = stack.pop()!;
      component.push(id);
      for (const other of coreAdjacency.get(id) ?? []) {
        if (visited.has(other)) continue;
        visited.add(other);
        stack.push(other);
      }
    }
    components.push(component);
  }

  let cursorY = 0;

  for (const component of components) {
    const componentSet = new Set(component);

    // BFS layers from the most connected node.
    const root = [...component]
      .map((id) => ({
        id,
        degree: (coreAdjacency.get(id) ?? []).filter((other) => componentSet.has(other)).length,
        entity: nodeById.get(id)?.data.shape !== 'relationship',
      }))
      .sort((a, b) => b.degree - a.degree || Number(b.entity) - Number(a.entity))[0];
    const rootId = root?.id ?? component[0];

    const layerOf = new Map<string, number>();
    layerOf.set(rootId, 0);
    const queue = [rootId];
    while (queue.length > 0) {
      const id = queue.shift()!;
      const layer = layerOf.get(id) ?? 0;
      for (const other of coreAdjacency.get(id) ?? []) {
        if (!componentSet.has(other) || layerOf.has(other)) continue;
        layerOf.set(other, layer + 1);
        queue.push(other);
      }
    }
    // Disconnected pieces inside the component (should not happen) fall back.
    for (const id of component) {
      if (!layerOf.has(id)) layerOf.set(id, 0);
    }

    const layers: string[][] = [];
    for (const [id, layer] of layerOf) {
      if (!layers[layer]) layers[layer] = [];
      layers[layer].push(id);
    }

    // Order children by the average position of their parents above them.
    for (let index = 0; index < layers.length; index += 1) {
      const layer = layers[index];
      if (!layer) continue;
      if (index === 0) {
        layer.sort((a, b) => {
          const nodeA = nodeById.get(a)!;
          const nodeB = nodeById.get(b)!;
          return nodeA.data.label.localeCompare(nodeB.data.label);
        });
        continue;
      }
      const order = new Map<string, number>();
      (layers[index - 1] ?? []).forEach((id, position) => order.set(id, position));
      layer.sort((a, b) => {
        const score = (id: string) => {
          const parents = (coreAdjacency.get(id) ?? []).filter((other) => order.has(other));
          if (parents.length === 0) return Number.MAX_SAFE_INTEGER;
          return (
            parents.reduce((total, parent) => total + (order.get(parent) ?? 0), 0) /
            parents.length
          );
        };
        return score(a) - score(b);
      });
    }

    const layerHeights = layers.map((layer) => {
      if (!layer) return 0;
      return Math.max(...layer.map((id) => sizeOf(nodeById.get(id)!).height), 0);
    });

    let layerTop = 0;
    const componentPositions = new Map<string, Point>();
    for (let index = 0; index < layers.length; index += 1) {
      const layer = layers[index];
      if (!layer || layer.length === 0) continue;
      const widths = layer.map((id) => sizeOf(nodeById.get(id)!).width);
      const totalWidth =
        widths.reduce((sum, width) => sum + width, 0) + HORIZONTAL_GAP * (layer.length - 1);
      let x = -totalWidth / 2;
      const height = layerHeights[index];
      for (let item = 0; item < layer.length; item += 1) {
        const id = layer[item];
        const node = nodeById.get(id)!;
        componentPositions.set(id, {
          x: x + (widths[item] - sizeOf(node).width) / 2,
          y: layerTop + (height - sizeOf(node).height) / 2,
        });
        x += widths[item] + HORIZONTAL_GAP;
      }
      layerTop += height + LAYER_GAP;
    }

    // Attributes above their owner. Composite children go above their parent.
    const primaryAttributes = attributes.filter(
      (attribute) =>
        (attrOwners.get(attribute.id)?.length ?? 0) > 0 && !compositeParent.has(attribute.id),
    );
    const attributeGroups = new Map<string, AllNode[]>();
    for (const attribute of primaryAttributes) {
      const owner = attrOwners.get(attribute.id)?.[0];
      if (!owner) continue;
      const list = attributeGroups.get(owner);
      if (list) list.push(attribute);
      else attributeGroups.set(owner, [attribute]);
    }

    for (const [ownerId, group] of attributeGroups) {
      const ownerPosition = componentPositions.get(ownerId);
      if (!ownerPosition) continue;
      const ownerSize = sizeOf(nodeById.get(ownerId)!);
      const columns = Math.min(group.length, 4);
      const rows = Math.ceil(group.length / columns);
      group.forEach((attribute, index) => {
        const row = Math.floor(index / columns);
        const column = index % columns;
        const rowWidth =
          Math.min(group.length - row * columns, columns) * ATTRIBUTE_GAP - 24;
        const size = sizeOf(attribute);
        componentPositions.set(attribute.id, {
          x:
            ownerPosition.x +
            ownerSize.width / 2 -
            rowWidth / 2 +
            column * ATTRIBUTE_GAP +
            (ATTRIBUTE_GAP - 24 - size.width) / 2,
          y: ownerPosition.y - (rows - row) * ATTRIBUTE_ROW_HEIGHT + 10,
        });
      });
    }

    for (const attribute of attributes) {
      if (componentPositions.has(attribute.id)) continue;
      const parentId = compositeParent.get(attribute.id);
      const parentPosition = parentId ? componentPositions.get(parentId) : undefined;
      if (!parentPosition) continue;
      const siblings = [...compositeParent.entries()]
        .filter(([, parent]) => parent === parentId)
        .map(([id]) => id);
      const index = Math.max(siblings.indexOf(attribute.id), 0);
      const size = sizeOf(attribute);
      const totalWidth = siblings.length * ATTRIBUTE_GAP;
      componentPositions.set(attribute.id, {
        x:
          parentPosition.x +
          sizeOf(nodeById.get(parentId!)!).width / 2 -
          totalWidth / 2 +
          index * ATTRIBUTE_GAP +
          (ATTRIBUTE_GAP - size.width) / 2,
        y: parentPosition.y - ATTRIBUTE_ROW_HEIGHT * 0.9,
      });
    }

    // Shift the component so its top-left is predictable, then stack it.
    const points = [...componentPositions.values()];
    const minX = Math.min(...points.map((point) => point.x));
    const minY = Math.min(...points.map((point) => point.y));
    const maxY = Math.max(
      ...points.map((point, index) => point.y + sizeOf(nodeById.get([...componentPositions.keys()][index])!).height),
    );

    for (const [id, point] of componentPositions) {
      positions.set(id, { x: point.x - minX, y: point.y - minY + cursorY });
    }

    cursorY += maxY - minY + 140;
  }

  // Notes to the right of the structural content.
  if (notes.length > 0) {
    const contentRight = Math.max(
      0,
      ...[...positions.entries()].map(([id, point]) => {
        const node = nodeById.get(id);
        return point.x + (node ? sizeOf(node).width : 0);
      }),
    );
    let noteY = Math.min(0, ...[...positions.values()].map((point) => point.y));
    for (const note of notes) {
      positions.set(note.id, { x: contentRight + 140, y: noteY });
      noteY += sizeOf(note).height + 24;
    }
  }

  // Dangling attributes and anything without an owner go in a bottom row.
  const leftovers = nodes.filter((node) => !positions.has(node.id));
  if (leftovers.length > 0) {
    const top = Math.max(
      0,
      ...[...positions.entries()].map(([id, point]) => {
        const node = nodeById.get(id);
        return point.y + (node ? sizeOf(node).height : 0);
      }),
    );
    let x = 0;
    let y = top + 140;
    for (const node of leftovers) {
      const size = sizeOf(node);
      if (x > 0 && x + size.width > 1400) {
        x = 0;
        y += ATTRIBUTE_ROW_HEIGHT + 20;
      }
      positions.set(node.id, { x, y });
      x += size.width + 40;
    }
  }

  // Normalize to a comfortable origin.
  const allPoints = [...positions.entries()];
  if (allPoints.length > 0) {
    const minX = Math.min(...allPoints.map(([, point]) => point.x));
    const minY = Math.min(...allPoints.map(([, point]) => point.y));
    for (const [id, point] of allPoints) {
      positions.set(id, { x: point.x - minX + 60, y: point.y - minY + 60 });
    }
  }

  return positions;
}
