import { useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { useUi } from '../ui';
import { serializeDocument } from '../utils/document';
import { exportDiagramImage } from '../utils/exportImage';
import Dropdown, { MenuItem, MenuSection, MenuSeparator } from './Dropdown';

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function FileMenu() {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const viewport = useStore((state) => state.viewport);
  const projects = useStore((state) => state.projects);
  const activeProjectId = useStore((state) => state.activeProjectId);
  const newDiagram = useStore((state) => state.newDiagram);
  const createProject = useStore((state) => state.createProject);
  const openProject = useStore((state) => state.openProject);
  const importAsProject = useStore((state) => state.importAsProject);
  const saveNow = useStore((state) => state.saveNow);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const activeProject = projects.find((project) => project.id === activeProjectId);
  const recent = [...projects]
    .filter((project) => project.id !== activeProjectId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 6);

  const exportJson = () => {
    download(
      'er-diagram.json',
      JSON.stringify(serializeDocument(nodes, edges, viewport), null, 2),
      'application/json',
    );
  };

  const exportImage = async (kind: 'png' | 'svg') => {
    setBusy(true);
    try {
      await exportDiagramImage(nodes, kind);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'The image could not be exported.');
    } finally {
      setBusy(false);
    }
  };

  const loadFile = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const name = file.name.replace(/\.json$/i, '') || 'Imported diagram';
      if (!importAsProject(name, parsed)) throw new Error('invalid document');
      window.setTimeout(() => fitView({ padding: 0.25, duration: 300 }), 150);
    } catch {
      window.alert('That file could not be read as an ER diagram JSON document.');
    }
  };

  const newProject = () => {
    const name = window.prompt('Name for the new project', 'Untitled project');
    if (name === null) return;
    createProject(name);
  };

  const saveAs = () => {
    const suggested = `${activeProject?.name ?? 'Diagram'} copy`;
    const name = window.prompt('Save the current diagram as a new project', suggested);
    if (name === null) return;
    const document = serializeDocument(nodes, edges, viewport);
    if (!importAsProject(name, document)) {
      window.alert('A new project could not be created.');
    }
  };

  const startFresh = () => {
    if (nodes.length > 0 || edges.length > 0) {
      const confirmed = window.confirm(
        'Clear the canvas and start a new diagram? You can still undo this.',
      );
      if (!confirmed) return;
    }
    newDiagram();
  };

  return (
    <Dropdown label="File" title="New, open, save and export">
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              close();
              startFresh();
            }}
          >
            New diagram
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              newProject();
            }}
          >
            New project…
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              fileRef.current?.click();
            }}
          >
            Open JSON…
          </MenuItem>

          <MenuSeparator />
          <MenuSection>Recent projects</MenuSection>
          {recent.length === 0 ? (
            <div className="menu__empty">No other projects yet</div>
          ) : (
            recent.map((project) => (
              <MenuItem
                key={project.id}
                onClick={() => {
                  close();
                  openProject(project.id);
                }}
              >
                {project.name}
              </MenuItem>
            ))
          )}

          <MenuSeparator />
          <MenuItem
            hint="Ctrl S"
            onClick={() => {
              close();
              saveNow();
            }}
          >
            Save
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              saveAs();
            }}
          >
            Save as…
          </MenuItem>

          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              exportJson();
            }}
          >
            Export JSON
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              useUi.getState().open('sql');
            }}
          >
            Export MySQL…
          </MenuItem>
          <MenuItem
            disabled={busy}
            onClick={() => {
              close();
              void exportImage('png');
            }}
          >
            {busy ? 'Exporting…' : 'Export PNG'}
          </MenuItem>
          <MenuItem
            disabled={busy}
            onClick={() => {
              close();
              void exportImage('svg');
            }}
          >
            {busy ? 'Exporting…' : 'Export SVG'}
          </MenuItem>

          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              window.close();
            }}
          >
            Close window
          </MenuItem>

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void loadFile(file);
              event.target.value = '';
            }}
          />
        </>
      )}
    </Dropdown>
  );
}
