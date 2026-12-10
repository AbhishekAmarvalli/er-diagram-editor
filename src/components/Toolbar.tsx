import { useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { serializeDocument } from '../utils/document';
import ProjectsDialog from './ProjectsDialog';
import SqlDialog from './SqlDialog';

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

function saveLabel(state: 'saved' | 'saving' | 'error', timestamp: number | null): string {
  if (state === 'saving') return 'Saving…';
  if (state === 'error') return 'Not saved';
  if (!timestamp) return 'Saved';
  const time = new Date(timestamp);
  return `Saved ${time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export default function Toolbar({ theme, onToggleTheme }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const viewport = useStore((state) => state.viewport);
  const projects = useStore((state) => state.projects);
  const activeProjectId = useStore((state) => state.activeProjectId);
  const saveState = useStore((state) => state.saveState);
  const lastSavedAt = useStore((state) => state.lastSavedAt);
  const canUndo = useStore((state) => state.past.length > 0);
  const canRedo = useStore((state) => state.future.length > 0);
  const undo = useStore((state) => state.undo);
  const redo = useStore((state) => state.redo);
  const saveNow = useStore((state) => state.saveNow);
  const importAsProject = useStore((state) => state.importAsProject);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showProjects, setShowProjects] = useState(false);
  const [showSql, setShowSql] = useState(false);

  const currentProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0];

  const exportJson = () => {
    const document = serializeDocument(nodes, edges, viewport);
    download('er-diagram.json', JSON.stringify(document, null, 2), 'application/json');
  };

  const handleImport = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const name = file.name.replace(/\.json$/i, '') || 'Imported diagram';
      if (!importAsProject(name, parsed)) throw new Error('invalid document');
      window.setTimeout(() => fitView({ padding: 0.25, duration: 300 }), 150);
    } catch {
      window.alert('That file could not be read as an ER diagram JSON document.');
    }
  };

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__title">ER Diagram Studio</span>
        <span className="toolbar__stats">
          <span className="toolbar__counts">
            {nodes.length} element{nodes.length === 1 ? '' : 's'} · {edges.length} connector
            {edges.length === 1 ? '' : 's'} ·{' '}
          </span>
          <span>{saveLabel(saveState, lastSavedAt)}</span>
        </span>
      </div>

      <button
        type="button"
        className="project-chip"
        onClick={() => setShowProjects(true)}
        title="Open projects and recent files"
      >
        <span className="project-chip__name">{currentProject?.name ?? 'Untitled project'}</span>
        <span className="project-chip__caret" aria-hidden="true">
          ▾
        </span>
      </button>

      <button
        type="button"
        className="button"
        onClick={() => saveNow()}
        title="Save now (Ctrl/Cmd+S). Your work is also saved automatically."
      >
        Save
      </button>

      <span className="toolbar__divider" />
      <button
        type="button"
        className="button button--icon"
        onClick={undo}
        disabled={!canUndo}
        title="Undo (Ctrl/Cmd+Z)"
        aria-label="Undo"
      >
        ↶
      </button>
      <button
        type="button"
        className="button button--icon"
        onClick={redo}
        disabled={!canRedo}
        title="Redo (Ctrl/Cmd+Shift+Z)"
        aria-label="Redo"
      >
        ↷
      </button>

      <span className="toolbar__spacer" />

      <div className="toolbar__group">
        <button
          type="button"
          className="button"
          onClick={() => setShowSql(true)}
          title="Preview and download a MySQL schema for this diagram"
        >
          Export MySQL
        </button>
        <button
          type="button"
          className="button"
          onClick={exportJson}
          title="Download the diagram as JSON"
        >
          Export JSON
        </button>
        <button
          type="button"
          className="button"
          onClick={() => fileInputRef.current?.click()}
          title="Load a diagram from JSON as a new project"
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

      {showProjects && <ProjectsDialog onClose={() => setShowProjects(false)} />}
      {showSql && <SqlDialog onClose={() => setShowSql(false)} />}
    </header>
  );
}
