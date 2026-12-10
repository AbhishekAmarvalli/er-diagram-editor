import { useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import FileMenu from './FileMenu';
import LogoMark from './LogoMark';
import ProjectsDialog from './ProjectsDialog';
import ToolsMenu from './ToolsMenu';

type Props = {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
};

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
  const projects = useStore((state) => state.projects);
  const activeProjectId = useStore((state) => state.activeProjectId);
  const saveState = useStore((state) => state.saveState);
  const lastSavedAt = useStore((state) => state.lastSavedAt);
  const canUndo = useStore((state) => state.past.length > 0);
  const canRedo = useStore((state) => state.future.length > 0);
  const undo = useStore((state) => state.undo);
  const redo = useStore((state) => state.redo);
  const saveNow = useStore((state) => state.saveNow);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const [showProjects, setShowProjects] = useState(false);

  const currentProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0];

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <div className="toolbar__brandmark">
          <LogoMark />
          <span className="toolbar__title">ER Diagram Studio</span>
        </div>
        <span className="toolbar__stats">
          {nodes.length} element{nodes.length === 1 ? '' : 's'} · {edges.length} connector
          {edges.length === 1 ? '' : 's'} · {saveLabel(saveState, lastSavedAt)}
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

      <FileMenu />
      <ToolsMenu />

      <span className="toolbar__divider" />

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

      {showProjects && <ProjectsDialog onClose={() => setShowProjects(false)} />}
    </header>
  );
}
