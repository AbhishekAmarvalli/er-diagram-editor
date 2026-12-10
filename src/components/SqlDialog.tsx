import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { generateMySql } from '../utils/mysql';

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
  const result = useMemo(() => generateMySql(nodes, edges), [nodes, edges]);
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
      await navigator.clipboard.writeText(result.sql);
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
              Export MySQL
            </h2>
            <p className="modal__subtitle">
              Generated from the entities, attributes and relationships on the canvas.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="sql__summary">
          <span className="sql__chip">{result.tables} tables</span>
          <span className="sql__chip">{result.foreignKeys} foreign keys</span>
          {result.warnings.length > 0 && (
            <span className="sql__chip sql__chip--warn">{result.warnings.length} notes</span>
          )}
        </div>

        {result.tables === 0 && (
          <p className="sql__empty">
            Add at least one entity to the canvas to generate tables. Attributes connected with
            dots become columns.
          </p>
        )}

        {result.warnings.length > 0 && (
          <ul className="sql__notes">
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}

        <pre className="sql__preview" tabIndex={0}>
          {result.sql}
        </pre>

        <footer className="modal__footer">
          <button type="button" className="button" onClick={() => void copy()}>
            {copied ? 'Copied ✓' : 'Copy SQL'}
          </button>
          <button type="button" className="button" onClick={() => downloadSql(result.sql)}>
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
