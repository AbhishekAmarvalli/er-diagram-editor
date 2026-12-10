import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useStore } from '../store';

type Props = { onClose: () => void };

function formatRelative(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minute = 60_000;
  if (diff < minute) return 'just now';
  if (diff < 60 * minute) return `${Math.round(diff / minute)} min ago`;
  if (diff < 24 * 60 * minute) return `${Math.round(diff / (60 * minute))} h ago`;
  const days = Math.round(diff / (24 * 60 * minute));
  if (days < 30) return `${days} d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function ProjectsDialog({ onClose }: Props) {
  const projects = useStore((state) => state.projects);
  const activeProjectId = useStore((state) => state.activeProjectId);
  const openProject = useStore((state) => state.openProject);
  const createProject = useStore((state) => state.createProject);
  const renameProject = useStore((state) => state.renameProject);
  const deleteProject = useStore((state) => state.deleteProject);
  const duplicateProject = useStore((state) => state.duplicateProject);

  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...projects]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter((project) => !needle || project.name.toLowerCase().includes(needle));
  }, [projects, query]);

  const startRename = (id: string, name: string) => {
    setDeletingId(null);
    setRenamingId(id);
    setRenameValue(name);
  };

  const commitRename = (event: FormEvent) => {
    event.preventDefault();
    if (!renamingId) return;
    renameProject(renamingId, renameValue);
    setRenamingId(null);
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
        className="modal__panel projects"
        role="dialog"
        aria-modal="true"
        aria-labelledby="projects-title"
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id="projects-title">
              Projects
            </h2>
            <p className="modal__subtitle">
              Auto-saved on this device. Open a recent file, rename it, or start a new one.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="projects__toolbar">
          <input
            className="projects__search"
            type="search"
            placeholder="Search projects…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search projects"
            autoFocus
          />
          <button
            type="button"
            className="button"
            onClick={() => {
              createProject();
              onClose();
            }}
          >
            + New project
          </button>
        </div>

        <div className="projects__list">
          {visible.length === 0 ? (
            <p className="projects__empty">
              {projects.length === 0
                ? 'No saved projects yet.'
                : `No project matches “${query.trim()}”.`}
            </p>
          ) : (
            visible.map((project) => {
              const isActive = project.id === activeProjectId;
              const isRenaming = renamingId === project.id;
              const isDeleting = deletingId === project.id;
              return (
                <div key={project.id} className={`project-row${isActive ? ' is-active' : ''}`}>
                  {isRenaming ? (
                    <form className="project-row__rename" onSubmit={commitRename}>
                      <input
                        autoFocus
                        value={renameValue}
                        maxLength={80}
                        onChange={(event) => setRenameValue(event.target.value)}
                        aria-label={`Rename ${project.name}`}
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            event.stopPropagation();
                            setRenamingId(null);
                          }
                        }}
                      />
                      <button type="submit" className="button">
                        Save
                      </button>
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => setRenamingId(null)}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      className="project-row__open"
                      onClick={() => {
                        openProject(project.id);
                        onClose();
                      }}
                    >
                      <span className="project-row__name">
                        {project.name}
                        {isActive && <span className="project-row__badge">Open</span>}
                      </span>
                      <span className="project-row__meta">
                        updated {formatRelative(project.updatedAt)} · created{' '}
                        {new Date(project.createdAt).toLocaleDateString()}
                      </span>
                    </button>
                  )}

                  {!isRenaming && (
                    <div className="project-row__actions">
                      {isDeleting ? (
                        <>
                          <span className="project-row__confirm">Delete this file?</span>
                          <button
                            type="button"
                            className="button button--danger"
                            onClick={() => {
                              deleteProject(project.id);
                              setDeletingId(null);
                            }}
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            className="button button--ghost"
                            onClick={() => setDeletingId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="button button--ghost"
                            onClick={() => startRename(project.id, project.name)}
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            className="button button--ghost"
                            onClick={() => duplicateProject(project.id)}
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            className="button button--danger"
                            onClick={() => {
                              setRenamingId(null);
                              setDeletingId(project.id);
                            }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <footer className="modal__footer">
          <span>
            {projects.length} project{projects.length === 1 ? '' : 's'} stored on this device
          </span>
          <button type="button" className="button" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
