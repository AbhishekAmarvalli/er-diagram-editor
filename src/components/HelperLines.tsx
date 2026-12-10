import { useViewport } from '@xyflow/react';
import type { HelperLinesState } from '../utils/helperLines';

export default function HelperLines({ vertical, horizontal }: HelperLinesState) {
  const { x, y, zoom } = useViewport();
  if (vertical === undefined && horizontal === undefined) return null;

  return (
    <div className="helper-lines" aria-hidden="true">
      {vertical !== undefined && (
        <div className="helper-lines__vertical" style={{ left: vertical * zoom + x }} />
      )}
      {horizontal !== undefined && (
        <div className="helper-lines__horizontal" style={{ top: horizontal * zoom + y }} />
      )}
    </div>
  );
}
