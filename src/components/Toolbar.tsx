import { useRef } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { serializeDocument } from '../utils/document';

type Props = {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
};

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function Toolbar({ theme, onToggleTheme }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const viewport = useStore((state) => state.viewport);
  const canUndo = useStore((state) => state.past.length > 0);
  const canRedo = useStore((state) => state.future.length > 0);
  const undo = useStore((state) => state.undo);
  const redo = useStore((state) => state.redo);
  const newDiagram = useStore((state) => state.newDiagram);
  const duplicateSelection = useStore((state) => state.duplicateSelection);
  const deleteSelection = useStore((state) => state.deleteSelection);
  const importDocument = useStore((state) => state.importDocument);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportJson = () => {
    const document = serializeDocument(nodes, edges, viewport);
    download('er-diagram.json', JSON.stringify(document, null, 2), 'application/json');
  };

  const handleImport = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      importDocument(parsed);
      requestAnimationFrame(() => fitView({ padding: 0.25, duration: 300 }));
    } catch {
      window.alert('That file could not be read as an ER diagram JSON document.');
    }
  };

  const handleNew = () => {
    if (nodes.length > 0 && !window.confirm('Clear the canvas and start a new diagram?')) return;
    newDiagram();
  };

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__title">ER Diagram Studio</span>
        <span className="toolbar__stats">
          {nodes.length} element{nodes.length === 1 ? '' : 's'} · {edges.length} connector
          {edges.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="toolbar__group">
        <button type="button" className="button" onClick={handleNew} title="Start a new diagram">
          New
        </button>
        <span className="toolbar__divider" />
        <button
          type="button"
          className="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl/Cmd+Z)"
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl/Cmd+Shift+Z)"
        >
          ↷ Redo
        </button>
      </div>

      <span className="toolbar__spacer" />

      <div className="toolbar__group">
        <button
          type="button"
          className="button"
          onClick={duplicateSelection}
          title="Duplicate selection (Ctrl/Cmd+D)"
        >
          Duplicate
        </button>
        <button
          type="button"
          className="button"
          onClick={deleteSelection}
          title="Delete selection (Delete)"
        >
          Delete
        </button>
        <span className="toolbar__divider" />
        <button type="button" className="button" onClick={exportJson} title="Download the diagram as JSON">
          Export JSON
        </button>
        <button
          type="button"
          className="button"
          onClick={() => fileInputRef.current?.click()}
          title="Load a diagram from JSON"
        >
          Import JSON
        </button>
        <span className="toolbar__divider" />
        <button
          type="button"
          className="button"
          onClick={() => fitView({ padding: 0.25, duration: 300 })}
          title="Fit the diagram in the viewport"
        >
          Fit
        </button>
        <button
          type="button"
          className="button"
          onClick={onToggleTheme}
          title="Toggle light and dark theme"
        >
          {theme === 'dark' ? '☀ Light' : '☾ Dark'}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImport(file);
          event.target.value = '';
        }}
      />
    </header>
  );
}
