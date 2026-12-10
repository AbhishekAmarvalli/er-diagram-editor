import { useStore } from '../store';
import { NODE_TEMPLATES } from '../templates';
import type { AllEdge, AllNode, EdgeEndStyle, ErShape } from '../types';
import {
  CARDINALITY_OPTIONS,
  cardToOptionValue,
  edgeCardinality,
  type EdgeEnd,
} from '../utils/cardinality';

const END_OPTIONS: Array<{ value: EdgeEndStyle; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'crowfootOne', label: "Crow's foot: one" },
  { value: 'crowfootMany', label: "Crow's foot: many" },
  { value: 'crowfootZeroOne', label: "Crow's foot: zero or one" },
  { value: 'crowfootZeroMany', label: "Crow's foot: zero or many" },
  { value: 'arrow', label: 'Arrow' },
  { value: 'triangle', label: 'Hollow triangle' },
  { value: 'diamond', label: 'Diamond' },
];

const ATTRIBUTE_SHAPES: ErShape[] = [
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
];

const ENTITY_SHAPES: ErShape[] = ['entity', 'weakEntity', 'associativeEntity', 'class'];

const COLORS = ['', '#5b5bd6', '#0f766e', '#b45309', '#be123c', '#7c3aed', '#0284c7', '#475569'];

export default function Inspector({ open }: { open: boolean }) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);

  const selectedNodes = nodes.filter((node) => node.selected);
  const selectedEdges = edges.filter((edge) => edge.selected);
  const node = selectedNodes.length === 1 && selectedEdges.length === 0 ? selectedNodes[0] : null;
  const edge = selectedEdges.length === 1 && selectedNodes.length === 0 ? selectedEdges[0] : null;

  // The panel only opens on a left click on an element or connector.
  if (!open) return null;

  return (
    <aside className="inspector">
      <div className="inspector__title">Inspector</div>
      {node && <NodeInspector node={node} />}
      {edge && <EdgeInspector edge={edge} />}
      {!node && !edge && (
        <div className="inspector__empty">
          {selectedNodes.length + selectedEdges.length > 1
            ? `${selectedNodes.length} element${selectedNodes.length === 1 ? '' : 's'} and ${
                selectedEdges.length
              } connector${selectedEdges.length === 1 ? '' : 's'} selected.`
            : 'Select an element or connector to edit it. Click a dot on one element, then click a dot on another to connect them.'}
        </div>
      )}
    </aside>
  );
}

function NodeInspector({ node }: { node: AllNode }) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const updateNodeData = useStore((state) => state.updateNodeData);
  const deleteSelection = useStore((state) => state.deleteSelection);
  const duplicateSelection = useStore((state) => state.duplicateSelection);
  const isClass = node.data.shape === 'class';
  const isAttribute = ATTRIBUTE_SHAPES.includes(node.data.shape);
  const isForeignKey = node.data.shape === 'foreignKeyAttribute';

  const referenceOptions = (() => {
    const options = new Set<string>();
    for (const entity of nodes) {
      if (!ENTITY_SHAPES.includes(entity.data.shape)) continue;
      options.add(`${entity.data.label}.id`);
      for (const edge of edges) {
        const otherId = edge.source === entity.id ? edge.target : edge.source;
        if (edge.source !== entity.id && edge.target !== entity.id) continue;
        const other = nodes.find((item) => item.id === otherId);
        if (other && ATTRIBUTE_SHAPES.includes(other.data.shape)) {
          options.add(`${entity.data.label}.${other.data.label}`);
        }
      }
    }
    return [...options].sort();
  })();

  return (
    <div className="inspector__body">
      <label className="field">
        <span>Shape</span>
        <select
          value={node.data.shape}
          onChange={(event) =>
            updateNodeData(node.id, { shape: event.target.value as ErShape })
          }
        >
          {NODE_TEMPLATES.map((template) => (
            <option key={template.kind} value={template.kind}>
              {template.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Label</span>
        <input
          value={node.data.label}
          spellCheck={false}
          onChange={(event) => updateNodeData(node.id, { label: event.target.value })}
        />
      </label>

      {isClass && (
        <>
          <label className="field">
            <span>Attributes (one per line, name : TYPE)</span>
            <textarea
              rows={4}
              spellCheck={false}
              value={node.data.attributes ?? ''}
              onChange={(event) => updateNodeData(node.id, { attributes: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Methods (one per line)</span>
            <textarea
              rows={3}
              spellCheck={false}
              value={node.data.methods ?? ''}
              onChange={(event) => updateNodeData(node.id, { methods: event.target.value })}
            />
          </label>
        </>
      )}

      {isAttribute && (
        <>
          <label className="field">
            <span>Column type</span>
            <input
              value={node.data.columnType ?? ''}
              spellCheck={false}
              list="mysql-type-options"
              placeholder="e.g. VARCHAR(80), INT, DECIMAL(10,2)"
              onChange={(event) => updateNodeData(node.id, { columnType: event.target.value })}
            />
          </label>
          <datalist id="mysql-type-options">
            {[
              'INT',
              'BIGINT',
              'VARCHAR(255)',
              'VARCHAR(120)',
              'CHAR(36)',
              'TEXT',
              'DECIMAL(10,2)',
              'BOOLEAN',
              'DATE',
              'DATETIME',
              'TIMESTAMP',
              'JSON',
            ].map((type) => (
              <option key={type} value={type} />
            ))}
          </datalist>

          <label className="check">
            <input
              type="checkbox"
              checked={node.data.notNull === true}
              onChange={(event) => updateNodeData(node.id, { notNull: event.target.checked })}
            />
            <span>NOT NULL</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={node.data.autoIncrement === true}
              onChange={(event) =>
                updateNodeData(node.id, { autoIncrement: event.target.checked })
              }
            />
            <span>Auto increment</span>
          </label>

          {(isForeignKey || node.data.references) && (
            <label className="field">
              <span>References (table.column)</span>
              <input
                value={node.data.references ?? ''}
                spellCheck={false}
                list="fk-reference-options"
                placeholder="e.g. customers.id"
                onChange={(event) => updateNodeData(node.id, { references: event.target.value })}
              />
              <datalist id="fk-reference-options">
                {referenceOptions.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </label>
          )}
          {isForeignKey && (
            <p className="inspector__hint">
              An explicit reference is used instead of guessing from the column name. Leave it
              blank to let the exporter infer a target.
            </p>
          )}
        </>
      )}

      <div className="inspector__section-title">Stroke color</div>
      <div className="swatches">
        {COLORS.map((color) => (
          <button
            key={color || 'default'}
            type="button"
            className={`swatch${(node.data.color ?? '') === color ? ' is-active' : ''}`}
            style={color ? { background: color } : undefined}
            title={color || 'Theme default'}
            onClick={() => updateNodeData(node.id, { color: color || undefined })}
          >
            {color ? '' : 'A'}
          </button>
        ))}
      </div>

      <p className="inspector__hint">
        Click a dot on this element, then click a dot on another element to connect them. Drag
        also works.
      </p>
      <div className="inspector__actions">
        <button type="button" className="button" onClick={duplicateSelection}>
          Duplicate
        </button>
        <button
          type="button"
          className="button button--danger"
          onClick={deleteSelection}
        >
          Delete element
        </button>
      </div>
    </div>
  );
}

function EdgeInspector({ edge }: { edge: AllEdge }) {
  const nodes = useStore((state) => state.nodes);
  const updateEdgeData = useStore((state) => state.updateEdgeData);
  const deleteSelection = useStore((state) => state.deleteSelection);

  const source = nodes.find((node) => node.id === edge.source);
  const target = nodes.find((node) => node.id === edge.target);

  return (
    <div className="inspector__body">
      <div className="edge-summary">
        <span>{source?.data.label ?? '?'}</span>
        <span className="edge-summary__arrow">↔</span>
        <span>{target?.data.label ?? '?'}</span>
      </div>

      <label className="field">
        <span>Connector label</span>
        <input
          value={edge.data?.label ?? ''}
          spellCheck={false}
          placeholder="e.g. places, has, owns"
          onChange={(event) => updateEdgeData(edge.id, { label: event.target.value })}
        />
      </label>

      <div className="inspector__section-title">Source end</div>
      <select
        value={edge.data?.sourceEnd ?? 'none'}
        onChange={(event) =>
          updateEdgeData(edge.id, { sourceEnd: event.target.value as EdgeEndStyle })
        }
      >
        {END_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Source cardinality"
        value={cardToOptionValue(edgeCardinality(edge.data, 'source'))}
        onChange={(event) =>
          updateEdgeData(edge.id, { sourceCardinality: event.target.value })
        }
      >
        {CARDINALITY_OPTIONS.map((option) => (
          <option key={option.value || 'unset'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <div className="inspector__section-title">Target end</div>
      <select
        value={edge.data?.targetEnd ?? 'none'}
        onChange={(event) =>
          updateEdgeData(edge.id, { targetEnd: event.target.value as EdgeEndStyle })
        }
      >
        {END_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Target cardinality"
        value={cardToOptionValue(edgeCardinality(edge.data, 'target'))}
        onChange={(event) =>
          updateEdgeData(edge.id, { targetCardinality: event.target.value })
        }
      >
        {CARDINALITY_OPTIONS.map((option) => (
          <option key={option.value || 'unset'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <p className="inspector__hint">
        Cardinality drives the generated schema. The end style is the visual crow&apos;s-foot
        notation; it is used as a fallback when cardinality is not set.
      </p>

      <label className="check">
        <input
          type="checkbox"
          checked={edge.data?.dashed === true}
          onChange={(event) => updateEdgeData(edge.id, { dashed: event.target.checked })}
        />
        <span>Dashed line</span>
      </label>

      <button type="button" className="button button--danger button--wide" onClick={deleteSelection}>
        Delete connector
      </button>
    </div>
  );
}
