import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { buildSchema, renderMySql } from '../utils/mysql';

type Props = { onClose: () => void };

function downloadSql(sql: string) {
  const blob = new Blob([sql], { type: 'application/sql' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'er-diagram.sql';
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function SqlDialog({ onClose }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const schema = useMemo(() => buildSchema(nodes, edges), [nodes, edges]);
  const [drop, setDrop] = useState(false);
  const sql = useMemo(() => renderMySql(schema, { drop }), [schema, drop]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.alert('The SQL could not be copied. Select it in the preview instead.');
    }
  };

  return (
    <div
      className="modal"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal__panel sql"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sql-title"
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id="sql-title">
              MySQL schema
            </h2>
            <p className="modal__subtitle">
              Generated from entities, attributes, explicit column types, references and
              relationship cardinality. Assumptions are listed below the preview.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="sql__summary">
          <span className="sql__chip">{schema.tables.length} tables</span>
          <span className="sql__chip">{schema.foreignKeys.length} foreign keys</span>
          {schema.warnings.length > 0 && (
            <span className="sql__chip sql__chip--warn">{schema.warnings.length} notes</span>
          )}
          {schema.assumptions.length > 0 && (
            <span className="sql__chip">{schema.assumptions.length} assumptions</span>
          )}
        </div>

        <label className="check sql__mode">
          <input
            type="checkbox"
            checked={drop}
            onChange={(event) => setDrop(event.target.checked)}
          />
          <span>
            Drop existing tables first <strong>(destructive)</strong>
          </span>
        </label>

        {schema.tables.length === 0 && (
          <p className="sql__empty">
            Add at least one entity to the canvas to generate tables. Attributes connected with
            dots become columns.
          </p>
        )}

        {schema.warnings.length > 0 && (
          <ul className="sql__notes">
            {schema.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        {schema.assumptions.length > 0 && (
          <ul className="sql__notes sql__notes--assumptions">
            {schema.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        )}

        <pre className="sql__preview" tabIndex={0}>
          {sql}
        </pre>

        <footer className="modal__footer">
          <button type="button" className="button" onClick={() => void copy()}>
            {copied ? 'Copied ✓' : 'Copy SQL'}
          </button>
          <button type="button" className="button" onClick={() => downloadSql(sql)}>
            Download .sql
          </button>
          <span className="modal__footer-spacer" />
          <button type="button" className="button button--ghost" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
