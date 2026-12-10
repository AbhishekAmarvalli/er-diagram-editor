import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  Position,
  type EdgeProps,
} from '@xyflow/react';
import type { EdgeEndStyle, ErEdge as ErEdgeType } from '../types';
import { cardToText, edgeCardinality } from '../utils/cardinality';

const INTO: Record<Position, [number, number]> = {
  [Position.Left]: [1, 0],
  [Position.Right]: [-1, 0],
  [Position.Top]: [0, 1],
  [Position.Bottom]: [0, -1],
};

function EndMarker({
  x,
  y,
  position,
  style,
}: {
  x: number;
  y: number;
  position: Position;
  style: EdgeEndStyle;
}) {
  if (!style || style === 'none') return null;
  const [ux, uy] = INTO[position] ?? [1, 0];
  const angle = (Math.atan2(uy, ux) * 180) / Math.PI;

  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle})`} className="er-end-marker">
      {style === 'arrow' && <path d="M -15 -6 L 0 0 L -15 6 Z" className="er-marker-filled" />}
      {style === 'triangle' && <path d="M -17 -8 L 0 0 L -17 8 Z" className="er-marker-hollow" />}
      {style === 'diamond' && <path d="M 0 0 L -9 -7 L -18 0 L -9 7 Z" className="er-marker-hollow" />}
      {style === 'crowfootOne' && <line x1="0" y1="-8" x2="0" y2="8" />}
      {style === 'crowfootMany' && (
        <path d="M -13 0 L 0 -8 M -13 0 L 0 0 M -13 0 L 0 8" fill="none" />
      )}
      {style === 'crowfootZeroOne' && (
        <>
          <line x1="0" y1="-8" x2="0" y2="8" />
          <circle cx="-15" cy="0" r="5" />
        </>
      )}
      {style === 'crowfootZeroMany' && (
        <>
          <path d="M -13 0 L 0 -8 M -13 0 L 0 0 M -13 0 L 0 8" fill="none" />
          <circle cx="-21" cy="0" r="5" />
        </>
      )}
    </g>
  );
}

function ErEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<ErEdgeType>) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const sourceLabel = { x: sourceX + ux * 30, y: sourceY + uy * 30 };
  const targetLabel = { x: targetX - ux * 30, y: targetY - uy * 30 };

  // Keep end symbols clear of the 12px port dot that sits on the node border.
  const markerGap = 10;
  const sourceMarker = { x: sourceX + ux * markerGap, y: sourceY + uy * markerGap };
  const targetMarker = { x: targetX - ux * markerGap, y: targetY - uy * markerGap };

  const sourceCard = edgeCardinality(data, 'source');
  const targetCard = edgeCardinality(data, 'target');
  const sourceText =
    data?.sourceCardinality?.trim() || (sourceCard ? cardToText(sourceCard) : '');
  const targetText =
    data?.targetCardinality?.trim() || (targetCard ? cardToText(targetCard) : '');

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        className={`er-edge${selected ? ' is-selected' : ''}${
          data?.dashed ? ' is-dashed' : ''
        }`}
      />

      <EndMarker
        x={sourceMarker.x}
        y={sourceMarker.y}
        position={sourcePosition}
        style={data?.sourceEnd ?? 'none'}
      />
      <EndMarker
        x={targetMarker.x}
        y={targetMarker.y}
        position={targetPosition}
        style={data?.targetEnd ?? 'none'}
      />

      <EdgeLabelRenderer>
        {sourceText ? (
          <div
            className={`edge-cardinality${selected ? ' is-selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${sourceLabel.x}px, ${sourceLabel.y}px)` }}
          >
            {sourceText}
          </div>
        ) : null}
        {targetText ? (
          <div
            className={`edge-cardinality${selected ? ' is-selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${targetLabel.x}px, ${targetLabel.y}px)` }}
          >
            {targetText}
          </div>
        ) : null}
        {data?.label ? (
          <div
            className={`edge-badge${selected ? ' is-selected' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {data.label}
          </div>
        ) : null}
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(ErEdgeComponent);
