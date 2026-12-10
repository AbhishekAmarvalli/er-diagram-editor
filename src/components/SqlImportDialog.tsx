import { useEffect, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { importMySql, type SqlImportResult } from '../utils/sqlImport';

type Props = { onClose: () => void };

const SAMPLE = `CREATE TABLE customers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) UNIQUE
);

CREATE TABLE orders (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  customer_id INT NOT NULL,
  total DECIMAL(10,2) NOT NULL,
  placed_at DATETIME,
  CONSTRAINT fk_orders_customer
    FOREIGN KEY (customer_id) REFERENCES customers (id)
);`;

export default function SqlImportDialog({ onClose }: Props) {
  const importAsProject = useStore((state) => state.importAsProject);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const [sql, setSql] = useState('');
  const [name, setName] = useState('Imported schema');
  const [result, setResult] = useState<SqlImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const analyze = () => {
    setError(null);
    try {
      const parsed = importMySql(sql);
      if (parsed.tables === 0) {
        setResult(parsed);
        setError('No tables were found. Check that the text contains CREATE TABLE statements.');
        return;
      }
      setResult(parsed);
    } catch (cause) {
      setResult(null);
      setError(cause instanceof Error ? cause.message : 'The SQL could not be parsed.');
    }
  };

  const apply = () => {
    if (!result || result.tables === 0) return;
    const document = { version: 2 as const, nodes: result.nodes, edges: result.edges };
    if (!importAsProject(name, document)) {
      setError('The parsed diagram could not be imported.');
      return;
    }
    window.setTimeout(() => fitView({ padding: 0.25, duration: 350 }), 180);
    onClose();
  };

  const loadFile = async (file: File) => {
    try {
      setSql(await file.text());
      setResult(null);
      setError(null);
      if (!name.trim() || name === 'Imported schema') {
        setName(file.name.replace(/\.sql$/i, '') || 'Imported schema');
      }
    } catch {
      setError('That file could not be read.');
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
        className="modal__panel import-sql"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-sql-title"
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id="import-sql-title">
              Import MySQL schema
            </h2>
            <p className="modal__subtitle">
              Rebuild a diagram from CREATE TABLE / ALTER TABLE DDL. Columns, keys, types and
              foreign keys are preserved. Unsupported clauses are reported, never dropped
              silently.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="import-sql__toolbar">
          <label className="field import-sql__name">
            <span>Project name</span>
            <input
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button type="button" className="button" onClick={() => fileRef.current?.click()}>
            Load .sql file
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => {
              setSql(SAMPLE);
              setResult(null);
              setError(null);
            }}
          >
            Use sample
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".sql,text/plain"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void loadFile(file);
              event.target.value = '';
            }}
          />
        </div>

        <textarea
          className="import-sql__editor"
          value={sql}
          spellCheck={false}
          placeholder={`Paste MySQL DDL here…\n\n${SAMPLE}`}
          aria-label="MySQL DDL"
          onChange={(event) => {
            setSql(event.target.value);
            setResult(null);
            setError(null);
          }}
        />

        {error && <p className="import-sql__error">{error}</p>}

        {result && (
          <div className="import-sql__report">
            <div className="import-sql__stats">
              <span className="sql__chip">{result.tables} tables</span>
              <span className="sql__chip">{result.columns} columns</span>
              <span className="sql__chip">{result.foreignKeys} foreign keys</span>
              {result.warnings.length > 0 && (
                <span className="sql__chip sql__chip--warn">
                  {result.warnings.length} note{result.warnings.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
            {result.warnings.length > 0 && (
              <ul className="import-sql__warnings">
                {result.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <footer className="modal__footer">
          <button
            type="button"
            className="button"
            onClick={analyze}
            disabled={!sql.trim()}
          >
            Analyze
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={apply}
            disabled={!result || result.tables === 0}
          >
            Import as project
          </button>
          <span className="modal__footer-spacer" />
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancel
          </button>
        </footer>
      </div>
    </div>
  );
}
