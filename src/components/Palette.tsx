import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode, ErShape } from '../types';
import { NODE_TEMPLATES, TEMPLATE_GROUPS } from '../templates';
import { useStore } from '../store';

export default function Palette() {
  const addNode = useStore((state) => state.addNode);
  const { screenToFlowPosition } = useReactFlow<AllNode, AllEdge>();

  const addAtCenter = (shape: ErShape) => {
    const canvas = document.querySelector('.react-flow');
    const rect = canvas?.getBoundingClientRect();
    const center = rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    addNode(shape, screenToFlowPosition(center));
  };

  return (
    <aside className="palette">
      <div className="palette__section-title">ER elements</div>

      {TEMPLATE_GROUPS.map((group) => (
        <section className="palette__group" key={group}>
          <div className="palette__group-title">{group}</div>
          {NODE_TEMPLATES.filter((template) => template.group === group).map((template) => (
            <button
              key={template.kind}
              type="button"
              className="palette__card"
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-erd-node', template.kind);
                event.dataTransfer.setData('text/plain', template.kind);
                event.dataTransfer.effectAllowed = 'copy';
              }}
              onClick={() => addAtCenter(template.kind)}
              title={`Add ${template.label}`}
            >
              <ShapeIcon shape={template.kind} />
              <span className="palette__card-title">{template.label}</span>
            </button>
          ))}
        </section>
      ))}
    </aside>
  );
}

function ShapeIcon({ shape }: { shape: ErShape }) {
  if (shape === 'entity' || shape === 'weakEntity') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="8" width="24" height="16" rx="2.5" />
        {shape === 'weakEntity' && <rect x="7" y="11" width="18" height="10" rx="1.5" />}
      </svg>
    );
  }

  if (shape === 'associativeEntity') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="3.5" y="6" width="25" height="20" rx="2.5" />
        <path d="M16 10.5 21.5 16 16 21.5 10.5 16Z" />
      </svg>
    );
  }

  if (shape === 'relationship' || shape === 'weakRelationship') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 5 27 16 16 27 5 16Z" />
        {shape === 'weakRelationship' && <path d="M16 10.5 21.5 16 16 21.5 10.5 16Z" />}
      </svg>
    );
  }

  if (shape === 'isa') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 5 28 25H4Z" />
      </svg>
    );
  }

  if (shape === 'class') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="5" width="24" height="22" rx="2.5" />
        <line x1="4" y1="12" x2="28" y2="12" />
        <line x1="4" y1="20" x2="28" y2="20" />
      </svg>
    );
  }

  if (shape === 'note') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M6 5h14l6 6v16H6Z" />
        <path d="M20 5v6h6" />
      </svg>
    );
  }

  if (shape === 'multivaluedAttribute') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="12.5" ry="9" />
        <ellipse cx="16" cy="16" rx="8" ry="5" />
      </svg>
    );
  }

  if (shape === 'derivedAttribute') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <ellipse cx="16" cy="16" rx="12.5" ry="9" className="is-dashed" />
      </svg>
    );
  }

  if (shape === 'compositeAttribute') {
    return (
      <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
        <ellipse cx="16" cy="9" rx="8" ry="4.6" />
        <path d="M12.5 13v5M19.5 13v5" />
        <ellipse cx="8" cy="24" rx="5.6" ry="3.6" />
        <ellipse cx="24" cy="24" rx="5.6" ry="3.6" />
      </svg>
    );
  }

  return (
    <svg className="palette__icon" viewBox="0 0 32 32" aria-hidden="true">
      <ellipse cx="16" cy="16" rx="13.5" ry="8.5" />
      {shape === 'keyAttribute' && <line x1="10" y1="16" x2="22" y2="16" />}
      {shape === 'foreignKeyAttribute' && <path d="M11 16h10m-3-3 3 3-3 3" />}
    </svg>
  );
}
