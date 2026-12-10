import { memo, type CSSProperties } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ErNode as ErNodeType, PortId } from '../types';

const PORTS: Array<{ id: PortId; position: Position }> = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
];

function ErNodeComponent({ data, selected }: NodeProps<ErNodeType>) {
  const style = data.color ? ({ '--er-stroke': data.color } as CSSProperties) : undefined;
  const shapeClass = `er-shape er-${data.shape}`;

  return (
    <div className={`${shapeClass}${selected ? ' is-selected' : ''}`} style={style}>
      <ShapeBody data={data} />

      {PORTS.map((port) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={port.position}
          className="er-port"
        />
      ))}
    </div>
  );
}

function ShapeBody({ data }: { data: ErNodeType['data'] }) {
  const { label, shape } = data;

  if (shape === 'entity' || shape === 'weakEntity') {
    return <span className="er-label">{label || 'Entity'}</span>;
  }

  if (shape === 'associativeEntity') {
    return (
      <>
        <svg className="er-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="97" height="97" rx="3" />
          <polygon points="50,22 76,50 50,78 24,50" />
        </svg>
        <span className="er-label er-label--assoc">{label || 'Associative entity'}</span>
      </>
    );
  }

  if (shape === 'relationship' || shape === 'weakRelationship') {
    return (
      <>
        <svg className="er-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {shape === 'weakRelationship' && (
            <polygon className="er-inner" points="50,11 89,50 50,89 11,50" />
          )}
          <polygon points="50,2 98,50 50,98 2,50" />
        </svg>
        <span className="er-label">{label || 'Relationship'}</span>
      </>
    );
  }

  if (shape === 'isa') {
    return (
      <>
        <svg className="er-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points="50,2 98,88 2,88" />
        </svg>
        <span className="er-label er-label--isa">{label || 'ISA'}</span>
      </>
    );
  }

  if (shape === 'attribute' || shape === 'keyAttribute' || shape === 'foreignKeyAttribute' || shape === 'multivaluedAttribute' || shape === 'derivedAttribute' || shape === 'compositeAttribute') {
    return (
      <>
        <svg className="er-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {shape === 'multivaluedAttribute' && (
            <ellipse className="er-inner" cx="50" cy="50" rx="45" ry="42" />
          )}
          <ellipse
            className={shape === 'derivedAttribute' ? 'er-dashed' : undefined}
            cx="50"
            cy="50"
            rx="49"
            ry="46"
          />
        </svg>
        <span
          className={`er-label${shape === 'keyAttribute' ? ' er-label--key' : ''}${
            shape === 'foreignKeyAttribute' ? ' er-label--fk' : ''
          }${shape === 'derivedAttribute' ? ' er-label--derived' : ''}`}
        >
          {label || 'attribute'}
        </span>
      </>
    );
  }

  if (shape === 'note') {
    return <span className="er-label er-label--note">{label || 'Note'}</span>;
  }

  // UML class box
  return (
    <div className="er-class-body">
      <div className="er-class-name">{label || 'Class'}</div>
      <div className="er-class-section er-class-attrs">
        {(data.attributes ?? '').split('\n').filter(Boolean).map((line, index) => (
          <div key={`attr-${index}`}>{line}</div>
        ))}
      </div>
      <div className="er-class-section er-class-methods">
        {(data.methods ?? '').split('\n').filter(Boolean).map((line, index) => (
          <div key={`method-${index}`}>{line}</div>
        ))}
      </div>
    </div>
  );
}

export default memo(ErNodeComponent);
