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

const STORAGE_KEY = 'er-diagram-document-v2';
const HISTORY_LIMIT = 100;
const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };

type Doc = { nodes: AllNode[]; edges: AllEdge[] };

type StoreState = {
  nodes: AllNode[];
  edges: AllEdge[];
  viewport: Viewport;
  restoredViewport: boolean;
  past: Doc[];
  future: Doc[];
  clipboard: Doc | null;

  onNodesChange: (changes: NodeChange<AllNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<AllEdge>[]) => void;
  onConnect: (connection: Connection) => void;
  onViewportChange: (viewport: Viewport) => void;

  addNode: (shape: ErShape, position: { x: number; y: number }) => string;
  updateNodeData: (id: string, patch: Partial<ErNodeData>) => void;
  updateEdgeData: (id: string, patch: Partial<ErEdgeData>) => void;

  captureHistory: () => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  copySelection: () => void;
  pasteClipboard: () => void;
  undo: () => void;
  redo: () => void;
  newDiagram: () => void;
  importDocument: (doc: unknown) => void;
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

function loadDocument(): { doc: Doc; viewport: Viewport; restored: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeDocument(JSON.parse(raw));
      if (parsed) {
        return {
          doc: { nodes: parsed.nodes, edges: cleanEdges(parsed.nodes, parsed.edges) },
          viewport: parsed.viewport ?? DEFAULT_VIEWPORT,
          restored: Boolean(parsed.viewport),
        };
      }
    }
  } catch {
    // Corrupt or unavailable storage falls back to the demo diagram.
  }
  return { doc: seedDocument(), viewport: DEFAULT_VIEWPORT, restored: false };
}

const initial = loadDocument();

export const useStore = create<StoreState>((set, get) => ({
  nodes: initial.doc.nodes,
  edges: initial.doc.edges,
  viewport: initial.viewport,
  restoredViewport: initial.restored,
  past: [],
  future: [],
  clipboard: null,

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
    set((state) => ({
      ...pushHistory(state),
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

  importDocument: (doc) => {
    const parsed = sanitizeDocument(doc);
    if (!parsed) return;
    set((state) => ({
      ...pushHistory(state),
      nodes: parsed.nodes,
      edges: cleanEdges(parsed.nodes, parsed.edges),
      viewport: parsed.viewport ?? state.viewport,
      restoredViewport: Boolean(parsed.viewport),
    }));
  },
}));

let saveTimer: ReturnType<typeof setTimeout> | undefined;

useStore.subscribe((state, previous) => {
  if (
    state.nodes === previous.nodes &&
    state.edges === previous.edges &&
    state.viewport === previous.viewport
  ) {
    return;
  }
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const current = useStore.getState();
      const document: DiagramDocument = serializeDocument(
        current.nodes,
        current.edges,
        current.viewport,
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(document));
    } catch {
      // Storage can be full or blocked; the in-memory document stays usable.
    }
  }, 300);
});
