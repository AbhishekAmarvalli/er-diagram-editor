import { create } from 'zustand';
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type Viewport,
} from '@xyflow/react';
import type {
  AllEdge,
  AllNode,
  DiagramDocument,
  ErEdgeData,
  ErNodeData,
  ErShape,
} from './types';
import { findTemplate } from './templates';
import { cleanEdges } from './utils/cleanEdges';
import { sanitizeDocument, serializeDocument } from './utils/document';
import { newId, newNodeId } from './utils/ids';
import { layoutDiagram } from './utils/layout';
import {
  clearLegacyDocument,
  listProjects,
  readActiveProjectId,
  readLegacyDocument,
  readProjectDocument,
  removeProjectDocument,
  writeActiveProjectId,
  writeProjectDocument,
  writeProjects,
  type ProjectMeta,
} from './utils/storage';

const HISTORY_LIMIT = 100;
const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };
const TYPING_WINDOW = 900;
const TEXT_FIELDS = new Set<keyof ErNodeData>([
  'label',
  'attributes',
  'methods',
  'columnType',
  'references',
]);
let typingTarget: string | null = null;
let typingAt = 0;

type Doc = { nodes: AllNode[]; edges: AllEdge[] };
export type SaveState = 'saved' | 'saving' | 'error';

type StoreState = {
  nodes: AllNode[];
  edges: AllEdge[];
  viewport: Viewport;
  restoredViewport: boolean;
  past: Doc[];
  future: Doc[];
  clipboard: Doc | null;

  projects: ProjectMeta[];
  activeProjectId: string;
  saveState: SaveState;
  lastSavedAt: number | null;

  onNodesChange: (changes: NodeChange<AllNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<AllEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  onViewportChange: (viewport: Viewport) => void;

  addNode: (shape: ErShape, position: { x: number; y: number }) => string;
  updateNodeData: (id: string, patch: Partial<ErNodeData>) => void;
  updateEdgeData: (id: string, patch: Partial<ErEdgeData>) => void;
  selectOnly: (nodeIds: string[], edgeIds?: string[]) => void;
  applyLayout: () => void;

  captureHistory: () => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  pasteClipboard: () => void;
  undo: () => void;
  redo: () => void;
  newDiagram: () => void;

  createProject: (name?: string) => void;
  openProject: (id: string) => void;
  renameProject: (id: string, name: string) => void;
  deleteProject: (id: string) => void;
  duplicateProject: (id: string) => void;
  importAsProject: (name: string, doc: unknown) => boolean;
  saveNow: () => void;
};

const clone = <T,>(value: T): T => structuredClone(value);

const snapshot = (state: Pick<StoreState, 'nodes' | 'edges'>): Doc => ({
  nodes: clone(state.nodes),
  edges: clone(state.edges),
});

const pushHistory = (state: StoreState): Pick<StoreState, 'past' | 'future'> => ({
  past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
  future: [],
});

function seedDocument(): Doc {
  const customerId = newNodeId();
  const orderId = newNodeId();
  const placesId = newNodeId();
  const emailId = newNodeId();
  const customerKeyId = newNodeId();

  const nodes: AllNode[] = [
    {
      id: customerId,
      type: 'erNode',
      position: { x: 120, y: 240 },
      data: { shape: 'entity', label: 'Customer' },
    },
    {
      id: orderId,
      type: 'erNode',
      position: { x: 650, y: 240 },
      data: { shape: 'entity', label: 'Order' },
    },
    {
      id: placesId,
      type: 'erNode',
      position: { x: 385, y: 222 },
      data: { shape: 'relationship', label: 'places' },
    },
    {
      id: emailId,
      type: 'erNode',
      position: { x: 146, y: 88 },
      data: { shape: 'attribute', label: 'email' },
    },
    {
      id: customerKeyId,
      type: 'erNode',
      position: { x: 132, y: 390 },
      data: { shape: 'keyAttribute', label: 'customer_id' },
    },
  ];

  const edges: AllEdge[] = [
    {
      id: newId('edge'),
      source: customerId,
      target: placesId,
      sourceHandle: 'right',
      targetHandle: 'left',
      type: 'erEdge',
      data: { label: '', sourceCardinality: '1', targetCardinality: '' },
    },
    {
      id: newId('edge'),
      source: placesId,
      target: orderId,
      sourceHandle: 'right',
      targetHandle: 'left',
      type: 'erEdge',
      data: { label: '', sourceCardinality: '', targetCardinality: 'N' },
    },
    {
      id: newId('edge'),
      source: customerId,
      target: emailId,
      sourceHandle: 'top',
      targetHandle: 'bottom',
      type: 'erEdge',
      data: { label: '' },
    },
    {
      id: newId('edge'),
      source: customerId,
      target: customerKeyId,
      sourceHandle: 'bottom',
      targetHandle: 'top',
      type: 'erEdge',
      data: { label: '' },
    },
  ];

  return { nodes, edges };
}

function initWorkspace(): {
  projects: ProjectMeta[];
  activeId: string;
  doc: Doc;
  viewport: Viewport;
  restored: boolean;
} {
  let projects = listProjects();
  const now = Date.now();

  if (projects.length === 0) {
    const legacy = sanitizeDocument(readLegacyDocument());
    const meta: ProjectMeta = {
      id: newId('project'),
      name: legacy ? 'My diagram' : 'Customer orders',
      createdAt: now,
      updatedAt: now,
    };
    const doc: Doc = legacy
      ? { nodes: legacy.nodes, edges: cleanEdges(legacy.nodes, legacy.edges) }
      : seedDocument();
    const viewport = legacy?.viewport ?? DEFAULT_VIEWPORT;

    projects = [meta];
    writeProjects(projects);
    writeActiveProjectId(meta.id);
    writeProjectDocument(meta.id, serializeDocument(doc.nodes, doc.edges, viewport));
    if (legacy) clearLegacyDocument();

    return {
      projects,
      activeId: meta.id,
      doc,
      viewport,
      restored: Boolean(legacy?.viewport),
    };
  }

  let activeId = readActiveProjectId();
  if (!activeId || !projects.some((project) => project.id === activeId)) {
    activeId = [...projects].sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
    writeActiveProjectId(activeId);
  }

  const stored = sanitizeDocument(readProjectDocument(activeId));
  if (!stored) {
    const doc = seedDocument();
    writeProjectDocument(activeId, serializeDocument(doc.nodes, doc.edges, DEFAULT_VIEWPORT));
    return { projects, activeId, doc, viewport: DEFAULT_VIEWPORT, restored: false };
  }

  return {
    projects,
    activeId,
    doc: { nodes: stored.nodes, edges: cleanEdges(stored.nodes, stored.edges) },
    viewport: stored.viewport ?? DEFAULT_VIEWPORT,
    restored: Boolean(stored.viewport),
  };
}

const initial = initWorkspace();

const viewportFor = (stored: DiagramDocument | null): Viewport =>
  stored?.viewport ?? DEFAULT_VIEWPORT;

const docFor = (stored: DiagramDocument | null): Doc =>
  stored
    ? { nodes: stored.nodes, edges: cleanEdges(stored.nodes, stored.edges) }
    : { nodes: [], edges: [] };

const touchProject = (projects: ProjectMeta[], id: string): ProjectMeta[] =>
  projects.map((project) =>
    project.id === id ? { ...project, updatedAt: Date.now() } : project,
  );

export const useStore = create<StoreState>((set, get) => ({
  nodes: initial.doc.nodes,
  edges: initial.doc.edges,
  viewport: initial.viewport,
  restoredViewport: initial.restored,
  past: [],
  future: [],
  clipboard: null,

  projects: initial.projects,
  activeProjectId: initial.activeId,
  saveState: 'saved',
  lastSavedAt: Date.now(),

  onNodesChange: (changes) => {
    set((state) => ({ nodes: applyNodeChanges<AllNode>(changes, state.nodes) }));
  },

  onEdgesChange: (changes) => {
    set((state) => {
      const next = applyEdgeChanges<AllEdge>(changes, state.edges);
      return { edges: cleanEdges(state.nodes, next) };
    });
  },

  onConnect: (connection) => {
    if (!connection.source || !connection.target) return;
    if (connection.source === connection.target) return;
    set((state) => {
      const duplicate = state.edges.some(
        (edge) =>
          edge.source === connection.source &&
          edge.target === connection.target &&
          (edge.sourceHandle ?? '') === (connection.sourceHandle ?? '') &&
          (edge.targetHandle ?? '') === (connection.targetHandle ?? ''),
      );
      if (duplicate) return {};
      const edge: AllEdge = {
        id: `reactflow__edge-${connection.source}${connection.sourceHandle ?? ''}-${connection.target}${
          connection.targetHandle ?? ''
        }`,
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? undefined,
        targetHandle: connection.targetHandle ?? undefined,
        type: 'erEdge',
        data: { label: '' },
      };
      return {
        ...pushHistory(state),
        nodes: state.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node,
        ),
        edges: cleanEdges(
          state.nodes,
          addEdge<AllEdge>(
            edge,
            state.edges.map((item) => (item.selected ? { ...item, selected: false } : item)),
          ),
        ),
      };
    });
  },

  onViewportChange: (viewport) => set({ viewport }),

  addNode: (shape, position) => {
    const template = findTemplate(shape);
    const id = newNodeId();
    const node: AllNode = {
      id,
      type: 'erNode',
      position: {
        x: position.x - template.width / 2,
        y: position.y - template.height / 2,
      },
      selected: true,
      data: {
        shape: template.kind,
        label: template.label,
        ...(template.attributes ? { attributes: template.attributes } : {}),
        ...(template.methods ? { methods: template.methods } : {}),
      },
    };
    set((state) => ({
      ...pushHistory(state),
      nodes: [...state.nodes.map((item) => ({ ...item, selected: false })), node],
      edges: state.edges.map((edge) => ({ ...edge, selected: false })),
    }));
    return id;
  },

  updateNodeData: (id, patch) => {
    const keys = Object.keys(patch) as Array<keyof ErNodeData>;
    const isText = keys.length > 0 && keys.every((key) => TEXT_FIELDS.has(key));
    const now = Date.now();
    const coalesce = isText && typingTarget === id && now - typingAt < TYPING_WINDOW;
    if (isText) {
      typingTarget = id;
      typingAt = now;
    }
    set((state) => ({
      ...(coalesce ? {} : pushHistory(state)),
      nodes: state.nodes.map((node) =>
        node.id === id ? { ...node, data: { ...node.data, ...patch } } : node,
      ),
    }));
  },

  updateEdgeData: (id, patch) => {
    set((state) => ({
      ...pushHistory(state),
      edges: state.edges.map((edge) =>
        edge.id === id ? { ...edge, data: { ...edge.data, ...patch } } : edge,
      ),
    }));
  },

  selectOnly: (nodeIds, edgeIds = []) => {
    const nodeSet = new Set(nodeIds);
    const edgeSet = new Set(edgeIds);
    set((state) => ({
      nodes: state.nodes.map((node) => ({ ...node, selected: nodeSet.has(node.id) })),
      edges: state.edges.map((edge) => ({ ...edge, selected: edgeSet.has(edge.id) })),
    }));
  },

  applyLayout: () => {
    set((state) => {
      if (state.nodes.length === 0) return {};
      const positions = layoutDiagram(state.nodes, state.edges);
      return {
        ...pushHistory(state),
        nodes: state.nodes.map((node) => {
          const position = positions.get(node.id);
          return position ? { ...node, position } : node;
        }),
      };
    });
  },

  captureHistory: () => {
    set((state) => pushHistory(state));
  },

  deleteSelection: () => {
    set((state) => {
      const nodeIds = new Set(state.nodes.filter((node) => node.selected).map((node) => node.id));
      const edgeIds = new Set(state.edges.filter((edge) => edge.selected).map((edge) => edge.id));
      if (nodeIds.size === 0 && edgeIds.size === 0) return {};
      const nodes = state.nodes.filter((node) => !nodeIds.has(node.id));
      const edges = state.edges.filter(
        (edge) => !edgeIds.has(edge.id) && !nodeIds.has(edge.source) && !nodeIds.has(edge.target),
      );
      return { ...pushHistory(state), nodes, edges: cleanEdges(nodes, edges) };
    });
  },

  duplicateSelection: () => {
    set((state) => {
      const selected = state.nodes.filter((node) => node.selected);
      if (selected.length === 0) return {};
      const idMap = new Map<string, string>();
      const clones: AllNode[] = selected.map((node) => {
        const id = newNodeId();
        idMap.set(node.id, id);
        const copy = clone(node);
        return {
          ...copy,
          id,
          position: { x: copy.position.x + 32, y: copy.position.y + 32 },
          selected: true,
          dragging: false,
        };
      });
      const clonedEdges: AllEdge[] = state.edges
        .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
        .map((edge) => ({
          ...clone(edge),
          id: newId('edge'),
          source: idMap.get(edge.source)!,
          target: idMap.get(edge.target)!,
          selected: false,
        }));
      return {
        ...pushHistory(state),
        nodes: [...state.nodes.map((node) => ({ ...node, selected: false })), ...clones],
        edges: [...state.edges.map((edge) => ({ ...edge, selected: false })), ...clonedEdges],
      };
    });
  },

  copySelection: () => {
    const state = get();
    const selected = state.nodes.filter((node) => node.selected);
    if (selected.length === 0) return;
    const ids = new Set(selected.map((node) => node.id));
    set({
      clipboard: {
        nodes: selected.map((node) => clone(node)),
        edges: state.edges
          .filter((edge) => ids.has(edge.source) && ids.has(edge.target))
          .map((edge) => clone(edge)),
      },
    });
  },

  pasteClipboard: () => {
    set((state) => {
      if (!state.clipboard || state.clipboard.nodes.length === 0) return {};
      const idMap = new Map<string, string>();
      const nodes: AllNode[] = state.clipboard.nodes.map((node) => {
        const id = newNodeId();
        idMap.set(node.id, id);
        return {
          ...clone(node),
          id,
          position: { x: node.position.x + 32, y: node.position.y + 32 },
          selected: true,
          dragging: false,
        };
      });
      const edges: AllEdge[] = state.clipboard.edges
        .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
        .map((edge) => ({
          ...clone(edge),
          id: newId('edge'),
          source: idMap.get(edge.source)!,
          target: idMap.get(edge.target)!,
          selected: false,
        }));
      return {
        ...pushHistory(state),
        nodes: [...state.nodes.map((node) => ({ ...node, selected: false })), ...nodes],
        edges: [...state.edges.map((edge) => ({ ...edge, selected: false })), ...edges],
        clipboard: {
          nodes: nodes.map((node) => ({ ...clone(node), selected: false })),
          edges: edges.map((edge) => clone(edge)),
        },
      };
    });
  },

  undo: () => {
    set((state) => {
      const previous = state.past[state.past.length - 1];
      if (!previous) return {};
      return {
        nodes: previous.nodes,
        edges: previous.edges,
        past: state.past.slice(0, -1),
        future: [snapshot(state), ...state.future].slice(0, HISTORY_LIMIT),
      };
    });
  },

  redo: () => {
    set((state) => {
      const next = state.future[0];
      if (!next) return {};
      return {
        nodes: next.nodes,
        edges: next.edges,
        past: [...state.past, snapshot(state)].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
      };
    });
  },

  newDiagram: () => {
    set((state) => ({ ...pushHistory(state), nodes: [], edges: [] }));
  },

  createProject: (name) => {
    flushSave();
    const state = get();
    const taken = new Set(state.projects.map((project) => project.name.toLowerCase()));
    let finalName = (name ?? '').trim().slice(0, 80);
    if (!finalName) {
      let index = state.projects.length + 1;
      while (taken.has(`untitled project ${index}`)) index += 1;
      finalName = `Untitled project ${index}`;
    }
    const now = Date.now();
    const meta: ProjectMeta = {
      id: newId('project'),
      name: finalName,
      createdAt: now,
      updatedAt: now,
    };
    const projects = [meta, ...state.projects];
    writeProjectDocument(meta.id, serializeDocument([], [], DEFAULT_VIEWPORT));
    writeProjects(projects);
    writeActiveProjectId(meta.id);
    set({
      projects,
      activeProjectId: meta.id,
      nodes: [],
      edges: [],
      viewport: DEFAULT_VIEWPORT,
      restoredViewport: true,
      past: [],
      future: [],
      clipboard: null,
      saveState: 'saved',
      lastSavedAt: now,
    });
  },

  openProject: (id) => {
    const state = get();
    if (id === state.activeProjectId) return;
    if (!state.projects.some((project) => project.id === id)) return;
    flushSave();
    const latest = get();
    const stored = sanitizeDocument(readProjectDocument(id));
    const now = Date.now();
    const projects = touchProject(latest.projects, id);

    writeProjects(projects);
    writeActiveProjectId(id);
    set({
      projects,
      activeProjectId: id,
      ...docFor(stored),
      viewport: viewportFor(stored),
      restoredViewport: Boolean(stored?.viewport),
      past: [],
      future: [],
      clipboard: null,
      saveState: 'saved',
      lastSavedAt: now,
    });
  },

  renameProject: (id, name) => {
    const finalName = name.trim().slice(0, 80);
    if (!finalName) return;
    set((state) => {
      const projects = state.projects.map((project) =>
        project.id === id ? { ...project, name: finalName, updatedAt: Date.now() } : project,
      );
      writeProjects(projects);
      return { projects };
    });
  },

  deleteProject: (id) => {
    flushSave();
    const state = get();
    const remaining = state.projects.filter((project) => project.id !== id);
    removeProjectDocument(id);

    if (remaining.length === 0) {
      const now = Date.now();
      const meta: ProjectMeta = {
        id: newId('project'),
        name: 'Untitled project',
        createdAt: now,
        updatedAt: now,
      };
      writeProjects([meta]);
      writeActiveProjectId(meta.id);
      writeProjectDocument(meta.id, serializeDocument([], [], DEFAULT_VIEWPORT));
      set({
        projects: [meta],
        activeProjectId: meta.id,
        nodes: [],
        edges: [],
        viewport: DEFAULT_VIEWPORT,
        restoredViewport: true,
        past: [],
        future: [],
        clipboard: null,
        saveState: 'saved',
        lastSavedAt: now,
      });
      return;
    }

    if (state.activeProjectId !== id) {
      writeProjects(remaining);
      set({ projects: remaining });
      return;
    }

    const next = [...remaining].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const stored = sanitizeDocument(readProjectDocument(next.id));
    const now = Date.now();
    const projects = touchProject(remaining, next.id);
    writeProjects(projects);
    writeActiveProjectId(next.id);
    set({
      projects,
      activeProjectId: next.id,
      ...docFor(stored),
      viewport: viewportFor(stored),
      restoredViewport: Boolean(stored?.viewport),
      past: [],
      future: [],
      clipboard: null,
      saveState: 'saved',
      lastSavedAt: now,
    });
  },

  duplicateProject: (id) => {
    flushSave();
    const state = get();
    const source = state.projects.find((project) => project.id === id);
    if (!source) return;
    const stored = readProjectDocument(id);
    const now = Date.now();
    const copy: ProjectMeta = {
      id: newId('project'),
      name: `${source.name} copy`.slice(0, 80),
      createdAt: now,
      updatedAt: now,
    };
    writeProjectDocument(copy.id, stored ?? serializeDocument([], [], DEFAULT_VIEWPORT));
    const projects = [copy, ...state.projects];
    writeProjects(projects);
    writeActiveProjectId(copy.id);
    set({
      projects,
      activeProjectId: copy.id,
      ...docFor(stored),
      viewport: viewportFor(stored),
      restoredViewport: Boolean(stored?.viewport),
      past: [],
      future: [],
      clipboard: null,
      saveState: 'saved',
      lastSavedAt: now,
    });
  },

  importAsProject: (name, doc) => {
    const parsed = sanitizeDocument(doc);
    if (!parsed) return false;
    flushSave();
    const state = get();
    const now = Date.now();
    const trimmed = name.trim().slice(0, 80) || 'Imported diagram';
    const taken = new Set(state.projects.map((project) => project.name.toLowerCase()));
    let finalName = trimmed;
    let suffix = 2;
    while (taken.has(finalName.toLowerCase())) finalName = `${trimmed} ${suffix++}`.slice(0, 80);

    const meta: ProjectMeta = {
      id: newId('project'),
      name: finalName,
      createdAt: now,
      updatedAt: now,
    };
    const nodes = parsed.nodes;
    const edges = cleanEdges(nodes, parsed.edges);
    const viewport = viewportFor(parsed);

    writeProjectDocument(meta.id, serializeDocument(nodes, edges, viewport));
    const projects = [meta, ...state.projects];
    writeProjects(projects);
    writeActiveProjectId(meta.id);
    set({
      projects,
      activeProjectId: meta.id,
      nodes,
      edges,
      viewport,
      restoredViewport: Boolean(parsed.viewport),
      past: [],
      future: [],
      clipboard: null,
      saveState: 'saved',
      lastSavedAt: now,
    });
    return true;
  },

  saveNow: () => {
    flushSave();
  },
}));

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function flushSave(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  const state = useStore.getState();
  if (!state.activeProjectId) return;
  try {
    writeProjectDocument(
      state.activeProjectId,
      serializeDocument(state.nodes, state.edges, state.viewport),
    );
    const projects = touchProject(state.projects, state.activeProjectId);
    writeProjects(projects);
    useStore.setState({
      projects,
      saveState: 'saved',
      lastSavedAt: Date.now(),
    });
  } catch {
    useStore.setState({ saveState: 'error' });
  }
}

useStore.subscribe((state, previous) => {
  if (
    state.nodes === previous.nodes &&
    state.edges === previous.edges &&
    state.viewport === previous.viewport
  ) {
    return;
  }
  if (state.saveState !== 'saving') useStore.setState({ saveState: 'saving' });
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 350);
});

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => flushSave());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });
}
