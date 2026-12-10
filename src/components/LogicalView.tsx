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

export default function LogicalView({ onClose }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const schema = useMemo(() => buildSchema(nodes, edges), [nodes, edges]);
  const sql = useMemo(() => renderMySql(schema), [schema]);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const tables = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return schema.tables;
    return schema.tables.filter(
      (table) =>
        table.name.toLowerCase().includes(needle) ||
        table.label.toLowerCase().includes(needle) ||
        table.columns.some((column) => column.name.toLowerCase().includes(needle)),
    );
  }, [schema.tables, query]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.alert('The SQL could not be copied.');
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
        className="modal__panel logical"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logical-title"
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id="logical-title">
              Logical schema
            </h2>
            <p className="modal__subtitle">
              The relational tables implied by the canvas. Generated keys and inferred references
              are marked; assumptions are listed below.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="logical__toolbar">
          <input
            className="logical__search"
            type="search"
            value={query}
            placeholder="Filter tables or columns…"
            aria-label="Filter logical tables"
            onChange={(event) => setQuery(event.target.value)}
          />
          <span className="logical__count">
            {schema.tables.length} table{schema.tables.length === 1 ? '' : 's'} ·{' '}
            {schema.foreignKeys.length} FK{schema.foreignKeys.length === 1 ? '' : 's'}
          </span>
          {schema.assumptions.length > 0 && (
            <span className="logical__count logical__count--warn">
              {schema.assumptions.length} assumption{schema.assumptions.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {(schema.warnings.length > 0 || schema.assumptions.length > 0) && (
          <details className="logical__notes">
            <summary>
              {schema.warnings.length + schema.assumptions.length} note
              {schema.warnings.length + schema.assumptions.length === 1 ? '' : 's'} about this
              schema
            </summary>
            <ul>
              {schema.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
              {schema.assumptions.map((assumption) => (
                <li key={assumption} className="logical__assumption">
                  Assumption: {assumption}
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="logical__grid">
          {schema.tables.length === 0 ? (
            <p className="logical__empty">
              Add entities and attributes to the canvas to see the relational schema.
            </p>
          ) : tables.length === 0 ? (
            <p className="logical__empty">No table matches “{query.trim()}”.</p>
          ) : (
            tables.map((table) => (
              <article className="logical__table" key={table.name}>
                <header className="logical__table-head">
                  <h3 className="logical__table-name">{table.label}</h3>
                  {table.label !== table.name && (
                    <code className="logical__table-id">{table.name}</code>
                  )}
                </header>
                <div className="logical__columns">
                  {table.columns.map((column) => {
                    const isPk = table.primaryKey.includes(column.name);
                    return (
                      <div className="logical__row" key={column.name}>
                        <span className={`logical__col${isPk ? ' is-pk' : ''}`}>
                          {column.name}
                        </span>
                        <span className="logical__type">{column.type}</span>
                        <span className="logical__badges">
                          {isPk && <span className="logical__badge is-pk">PK</span>}
                          {column.references && <span className="logical__badge is-fk">FK</span>}
                          {column.notNull && (
                            <span className="logical__badge is-null">NOT NULL</span>
                          )}
                          {column.autoIncrement && (
                            <span className="logical__badge is-auto">AUTO</span>
                          )}
                          {column.generated && (
                            <span className="logical__badge is-generated">generated</span>
                          )}
                        </span>
                        {column.references && (
                          <span className="logical__ref">
                            → {column.references.table}.{column.references.column}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {table.comments.length > 0 && (
                  <footer className="logical__table-foot">
                    {table.comments.map((comment) => (
                      <span key={comment}>{comment.replace(/^--\s*/, '')}</span>
                    ))}
                  </footer>
                )}
              </article>
            ))
          )}
        </div>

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
