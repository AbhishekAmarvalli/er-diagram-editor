import type { DiagramDocument } from '../types';

export type ProjectMeta = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

const INDEX_KEY = 'er-projects-index-v1';
const ACTIVE_KEY = 'er-active-project-v1';
const LEGACY_KEY = 'er-diagram-document-v2';
const PROJECT_PREFIX = 'er-project-v1:';

const projectKey = (id: string) => `${PROJECT_PREFIX}${id}`;

const isMeta = (value: unknown): value is ProjectMeta => {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    record.id.length > 0 &&
    typeof record.name === 'string' &&
    typeof record.createdAt === 'number' &&
    typeof record.updatedAt === 'number'
  );
};

/** Every saved project, as recorded in the local index. */
export function listProjects(): ProjectMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const projects: ProjectMeta[] = [];
    for (const entry of parsed) {
      if (!isMeta(entry) || seen.has(entry.id)) continue;
      seen.add(entry.id);
      projects.push(entry);
    }
    return projects;
  } catch {
    return [];
  }
}

export function writeProjects(projects: ProjectMeta[]): void {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(projects));
  } catch {
    // Storage can be unavailable; the in-memory project list stays usable.
  }
}

export function readActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveProjectId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // Ignore unavailable storage.
  }
}

export function readProjectDocument(id: string): DiagramDocument | null {
  try {
    const raw = localStorage.getItem(projectKey(id));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as DiagramDocument;
  } catch {
    return null;
  }
}

export function writeProjectDocument(id: string, document: DiagramDocument): void {
  try {
    localStorage.setItem(projectKey(id), JSON.stringify(document));
  } catch {
    // Ignore quota or privacy-mode failures.
  }
}

export function removeProjectDocument(id: string): void {
  try {
    localStorage.removeItem(projectKey(id));
  } catch {
    // Ignore unavailable storage.
  }
}

/** The pre-project single-document payload, migrated once into a project. */
export function readLegacyDocument(): DiagramDocument | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as DiagramDocument;
  } catch {
    return null;
  }
}

export function clearLegacyDocument(): void {
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}
