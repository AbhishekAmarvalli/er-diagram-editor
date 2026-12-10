import { useEffect, useMemo, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { useUi } from '../ui';

type Props = { onClose: () => void };

type Result =
  | { kind: 'node'; node: AllNode; label: string; detail: string }
  | { kind: 'edge'; edge: AllEdge; label: string; detail: string };

export default function SearchDialog({ onClose }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const selectOnly = useStore((state) => state.selectOnly);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const results = useMemo<Result[]>(() => {
    const needle = query.trim().toLowerCase();
    const nodeById = new Map(nodes.map((node) => [node.id, node]));
    const nodeResults: Result[] = nodes
      .filter((node) => {
        if (!needle) return true;
        return `${node.data.label} ${node.data.shape}`.toLowerCase().includes(needle);
      })
      .map((node) => ({
        kind: 'node',
        node,
        label: node.data.label || '(unnamed)',
        detail: node.data.shape,
      }));

    const edgeResults: Result[] = edges
      .map((edge) => {
        const source = nodeById.get(edge.source);
        const target = nodeById.get(edge.target);
        const label =
          edge.data?.label?.trim() ||
          `${source?.data.label ?? '?'} → ${target?.data.label ?? '?'}`;
        const detail = [edge.data?.sourceCardinality, edge.data?.targetCardinality]
          .filter(Boolean)
          .join(' · ');
        return { edge, source, target, label, detail };
      })
      .filter((item) => {
        if (!needle) return true;
        return `${item.label} ${item.source?.data.label ?? ''} ${item.target?.data.label ?? ''}`
          .toLowerCase()
          .includes(needle);
      })
      .map(({ edge, label, detail }) => ({
        kind: 'edge' as const,
        edge,
        label,
        detail: detail ? `connector · ${detail}` : 'connector',
      }));

    return [...nodeResults, ...edgeResults].slice(0, 80);
  }, [nodes, edges, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const item = listRef.current?.querySelector('.search__item.is-active');
    item?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (result: Result | undefined) => {
    if (!result) return;
    if (result.kind === 'node') {
      selectOnly([result.node.id]);
      void fitView({
        nodes: [{ id: result.node.id }],
        padding: 2,
        maxZoom: 1.4,
        duration: 300,
      });
    } else {
      selectOnly([], [result.edge.id]);
      void fitView({
        nodes: [{ id: result.edge.source }, { id: result.edge.target }],
        padding: 1.2,
        maxZoom: 1.2,
        duration: 300,
      });
    }
    onClose();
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
        className="modal__panel search"
        role="dialog"
        aria-modal="true"
        aria-labelledby="search-title"
      >
        <header className="modal__header search__header">
          <div>
            <h2 className="modal__title" id="search-title">
              Find element
            </h2>
            <p className="modal__subtitle">
              Search entities, attributes, relationships and connectors. Press Enter to select and
              jump to the result.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="search__toolbar">
          <input
            className="search__input"
            type="search"
            value={query}
            autoFocus
            placeholder="Search labels, shapes or connector endpoints…"
            aria-label="Search diagram elements"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActive((current) => Math.min(current + 1, results.length - 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActive((current) => Math.max(current - 1, 0));
              } else if (event.key === 'Enter') {
                event.preventDefault();
                choose(results[active]);
              }
            }}
          />
        </div>

        <div className="search__list" ref={listRef}>
          {results.length === 0 ? (
            <p className="search__empty">No element matches “{query.trim()}”.</p>
          ) : (
            results.map((result, index) => (
              <button
                key={result.kind === 'node' ? result.node.id : result.edge.id}
                type="button"
                className={`search__item${index === active ? ' is-active' : ''}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(result)}
              >
                <span className={`search__kind search__kind--${result.kind}`}>
                  {result.kind === 'node' ? result.node.data.shape : 'connector'}
                </span>
                <span className="search__text">
                  <span className="search__label">{result.label}</span>
                  <span className="search__detail">{result.detail}</span>
                </span>
              </button>
            ))
          )}
        </div>

        <footer className="modal__footer">
          <span>{results.length} result{results.length === 1 ? '' : 's'}</span>
          <span className="modal__footer-spacer" />
          <kbd className="kbd">↑↓</kbd>
          <span>navigate</span>
          <kbd className="kbd">Enter</kbd>
          <span>select</span>
          <kbd className="kbd">Esc</kbd>
          <span>close</span>
        </footer>
      </div>
    </div>
  );
}

/** Small helper so App can open search without importing the dialog. */
export function openSearch(): void {
  useUi.getState().open('search');
}
