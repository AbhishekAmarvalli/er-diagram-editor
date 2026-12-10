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
      <p className="palette__hint">
        Drag onto the canvas, or click to drop it in the middle. To connect, click a dot on one
        element and then click a dot on another. Chen, Crow&apos;s Foot and UML shapes can be mixed.
      </p>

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
  const body = (() => {
    switch (shape) {
      case 'entity':
        return <rect x="4" y="6" width="16" height="12" rx="1.5" />;
      case 'weakEntity':
        return (
          <>
            <rect x="3" y="5" width="18" height="14" rx="1.5" />
            <rect x="5" y="7" width="14" height="10" rx="1" />
          </>
        );
      case 'associativeEntity':
        return (
          <>
            <rect x="3" y="5" width="18" height="14" rx="1.5" />
            <path d="M12 7.5 L16 12 L12 16.5 L8 12 Z" />
          </>
        );
      case 'class':
        return (
          <>
            <rect x="4" y="4" width="16" height="16" rx="1" />
            <line x1="4" y1="9" x2="20" y2="9" />
            <line x1="4" y1="15" x2="20" y2="15" />
          </>
        );
      case 'relationship':
        return <path d="M12 3 L21 12 L12 21 L3 12 Z" />;
      case 'weakRelationship':
        return (
          <>
            <path d="M12 2 L22 12 L12 22 L2 12 Z" />
            <path d="M12 6 L18 12 L12 18 L6 12 Z" />
          </>
        );
      case 'isa':
        return <path d="M12 4 L21 19 L3 19 Z" />;
      case 'attribute':
        return <ellipse cx="12" cy="12" rx="9" ry="6" />;
      case 'keyAttribute':
        return (
          <>
            <ellipse cx="12" cy="12" rx="9" ry="6" />
            <line x1="7" y1="15" x2="17" y2="15" />
          </>
        );
      case 'foreignKeyAttribute':
        return (
          <>
            <ellipse cx="12" cy="12" rx="9" ry="6" />
            <line x1="7" y1="15" x2="17" y2="15" strokeDasharray="2 2" />
          </>
        );
      case 'multivaluedAttribute':
        return (
          <>
            <ellipse cx="12" cy="12" rx="9" ry="6" />
            <ellipse cx="12" cy="12" rx="7" ry="4" />
          </>
        );
      case 'derivedAttribute':
        return <ellipse cx="12" cy="12" rx="9" ry="6" strokeDasharray="3 2.5" />;
      case 'compositeAttribute':
        return (
          <>
            <ellipse cx="12" cy="9" rx="7" ry="4" />
            <line x1="12" y1="13" x2="12" y2="17" />
            <line x1="7" y1="17" x2="17" y2="17" />
          </>
        );
      case 'note':
        return (
          <>
            <path d="M5 4 H16 L20 8 V20 H5 Z" />
            <path d="M16 4 V8 H20" />
          </>
        );
      default:
        return <rect x="4" y="6" width="16" height="12" rx="2" />;
    }
  })();

  return (
    <svg className="palette__icon" viewBox="0 0 24 24" aria-hidden="true">
      {body}
    </svg>
  );
}
