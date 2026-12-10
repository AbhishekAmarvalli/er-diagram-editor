import type { AllNode } from '../types';

export type HelperLinesState = {
  vertical?: number;
  horizontal?: number;
};

export type SnapResult = HelperLinesState & {
  position: { x: number; y: number };
};

/**
 * Compare the dragged node's left/center/right and top/middle/bottom anchors
 * against every other node's anchors. When an anchor is within `threshold`
 * flow units of another node's line we both snap the position and report the
 * line so the canvas can draw a guide.
 */
export function computeSnap(
  id: string,
  position: { x: number; y: number },
  size: { width: number; height: number },
  nodes: AllNode[],
  threshold = 6,
): SnapResult {
  const { width, height } = size;
  const others = nodes.filter((node) => node.id !== id);
  if (width <= 0 || height <= 0 || others.length === 0) return { position };

  const offsetsX = [0, width / 2, width];
  const offsetsY = [0, height / 2, height];
  const anchorsX = offsetsX.map((offset) => position.x + offset);
  const anchorsY = offsetsY.map((offset) => position.y + offset);

  let bestX: { distance: number; line: number; snapped: number } | null = null;
  let bestY: { distance: number; line: number; snapped: number } | null = null;

  for (const other of others) {
    const otherWidth = other.measured?.width ?? 0;
    const otherHeight = other.measured?.height ?? 0;
    const linesX = [other.position.x, other.position.x + otherWidth / 2, other.position.x + otherWidth];
    const linesY = [other.position.y, other.position.y + otherHeight / 2, other.position.y + otherHeight];

    for (let index = 0; index < anchorsX.length; index += 1) {
      for (const line of linesX) {
        const distance = Math.abs(anchorsX[index] - line);
        if (distance <= threshold && (bestX === null || distance < bestX.distance)) {
          bestX = { distance, line, snapped: line - offsetsX[index] };
        }
      }
    }

    for (let index = 0; index < anchorsY.length; index += 1) {
      for (const line of linesY) {
        const distance = Math.abs(anchorsY[index] - line);
        if (distance <= threshold && (bestY === null || distance < bestY.distance)) {
          bestY = { distance, line, snapped: line - offsetsY[index] };
        }
      }
    }
  }

  return {
    position: {
      x: bestX ? bestX.snapped : position.x,
      y: bestY ? bestY.snapped : position.y,
    },
    vertical: bestX ? bestX.line : undefined,
    horizontal: bestY ? bestY.line : undefined,
  };
}
