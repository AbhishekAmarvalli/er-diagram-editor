import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type NodeTypes,
  type EdgeTypes,
  type OnNodesChange,
} from '@xyflow/react';
import type { AllEdge, AllNode, ErShape } from './types';
import { useStore } from './store';
import { useUi } from './ui';
import ErNode from './components/ErNode';
import ErEdge from './components/ErEdge';
import Palette from './components/Palette';
import Inspector from './components/Inspector';
import Toolbar from './components/Toolbar';
import MultiSelectBar from './components/MultiSelectBar';
import HelperLines from './components/HelperLines';
import Dialogs from './components/Dialogs';
import { computeSnap, type HelperLinesState } from './utils/helperLines';

const nodeTypes = { erNode: ErNode } as NodeTypes;
const edgeTypes = { erEdge: ErEdge } as EdgeTypes;

const ENTITY_SHAPES = new Set<ErShape>([
  'entity',
  'weakEntity',
  'associativeEntity',
  'class',
]);
const RELATIONSHIP_SHAPES = new Set<ErShape>([
  'relationship',
  'weakRelationship',
  'isa',
]);
const ATTRIBUTE_SHAPES = new Set<ErShape>([
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
]);

/** Reject connections that cannot mean anything in an ER model. */
function canConnect(source: ErShape, target: ErShape): boolean {
  if (ENTITY_SHAPES.has(source) && ENTITY_SHAPES.has(target)) return true;
  if (ENTITY_SHAPES.has(source) && ATTRIBUTE_SHAPES.has(target)) return true;
  if (ATTRIBUTE_SHAPES.has(source) && ENTITY_SHAPES.has(target)) return true;
  if (ENTITY_SHAPES.has(source) && RELATIONSHIP_SHAPES.has(target)) return true;
  if (RELATIONSHIP_SHAPES.has(source) && ENTITY_SHAPES.has(target)) return true;
  if (RELATIONSHIP_SHAPES.has(source) && ATTRIBUTE_SHAPES.has(target)) return true;
  if (ATTRIBUTE_SHAPES.has(source) && RELATIONSHIP_SHAPES.has(target)) return true;
  if (
    ATTRIBUTE_SHAPES.has(source) &&
    ATTRIBUTE_SHAPES.has(target) &&
    (source === 'compositeAttribute' || target === 'compositeAttribute')
  ) {
    return true;
  }
  return false;
}

export default function App() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  );
}

function Editor() {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const onNodesChange = useStore((state) => state.onNodesChange);
  const onEdgesChange = useStore((state) => state.onEdgesChange);
  const onConnect = useStore((state) => state.onConnect);
  const onViewportChange = useStore((state) => state.onViewportChange);
  const addNode = useStore((state) => state.addNode);
  const captureHistory = useStore((state) => state.captureHistory);
  const deleteSelection = useStore((state) => state.deleteSelection);
  const duplicateSelection = useStore((state) => state.duplicateSelection);
  const copySelection = useStore((state) => state.copySelection);
  const pasteClipboard = useStore((state) => state.pasteClipboard);
  const undo = useStore((state) => state.undo);
  const redo = useStore((state) => state.redo);
  const saveNow = useStore((state) => state.saveNow);

  const { screenToFlowPosition, fitView, setViewport } = useReactFlow<AllNode, AllEdge>();
  const [helper, setHelper] = useState<HelperLinesState>({});
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

  const initialViewport = useRef(useStore.getState().viewport).current;
  const initialRestored = useRef(useStore.getState().restoredViewport).current;

  // A viewport saved under a collapsed pane can end up at minZoom; recover it.
  const degenerateViewport = initialRestored && initialViewport.zoom <= 0.3;

  const selectionCount =
    nodes.filter((node) => node.selected).length + edges.filter((edge) => edge.selected).length;

  useEffect(() => {
    if (selectionCount === 0) setInspectorOpen(false);
  }, [selectionCount]);

  // Fit once the nodes have been measured, so a first run cannot zoom to minZoom.
  useEffect(() => {
    if (initialRestored && !degenerateViewport) return;
    const timer = window.setTimeout(() => {
      if (degenerateViewport) {
        void setViewport({ x: 60, y: 60, zoom: 1 }, { duration: 200 });
      } else {
        void fitView({ padding: 0.25 });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [degenerateViewport, fitView, setViewport, initialRestored]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('er-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Key events can be targeted at `window` or `document`, which have no
      // `closest`, so only inspect real elements before filtering fields.
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;

      // A modal owns the keyboard; do not delete or mutate the diagram behind it.
      if (document.querySelector('.modal')) return;

      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === 'k') {
        event.preventDefault();
        useUi.getState().open('search');
        return;
      }
      if (mod && key === 's') {
        event.preventDefault();
        saveNow();
        return;
      }
      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && key === 'd') {
        event.preventDefault();
        duplicateSelection();
        return;
      }
      if (mod && key === 'c') {
        event.preventDefault();
        copySelection();
        return;
      }
      if (mod && key === 'v') {
        event.preventDefault();
        pasteClipboard();
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, duplicateSelection, copySelection, pasteClipboard, deleteSelection, saveNow]);

  // Snap the dragged node to nearby edges/centers of other nodes and surface
  // the matching guide lines. React Flow sends one position change per frame.
  const handleNodesChange = useCallback<OnNodesChange<AllNode>>(
    (changes) => {
      const current = useStore.getState().nodes;
      const selectedCount = current.filter((node) => node.selected).length;
      const helperRef: { value: HelperLinesState | null } = { value: null };

      const adjusted = changes.map((change) => {
        if (
          change.type !== 'position' ||
          !change.position ||
          !change.dragging ||
          selectedCount > 1
        ) {
          return change;
        }
        const node = current.find((item) => item.id === change.id);
        if (!node) return change;
        const width = node.measured?.width ?? 0;
        const height = node.measured?.height ?? 0;
        if (width <= 0 || height <= 0) return change;

        const result = computeSnap(change.id, change.position, { width, height }, current);
        helperRef.value = { vertical: result.vertical, horizontal: result.horizontal };
        return { ...change, position: result.position };
      });

      onNodesChange(adjusted);
      if (helperRef.value) setHelper(helperRef.value);
    },
    [onNodesChange],
  );

  const handleDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const kind =
        event.dataTransfer.getData('application/x-erd-node') ||
        event.dataTransfer.getData('text/plain');
      if (!kind) return;
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addNode(kind as ErShape, position);
    },
    [addNode, screenToFlowPosition],
  );

  const isValidConnection = useCallback((connection: Connection | AllEdge) => {
    const current = useStore.getState().nodes;
    const source = current.find((node) => node.id === connection.source);
    const target = current.find((node) => node.id === connection.target);
    if (!source || !target) return false;
    if (source.id === target.id) return ENTITY_SHAPES.has(source.data.shape);
    return canConnect(source.data.shape, target.data.shape);
  }, []);

  return (
    <div className={`app${inspectorOpen ? '' : ' is-inspector-closed'}`}>
      <Toolbar
        theme={theme}
        onToggleTheme={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
      />
      <Palette />

      <main className="canvas" onDrop={handleDrop} onDragOver={handleDragOver}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={handleNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          onNodeClick={(event) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('.react-flow__handle')) return;
            setInspectorOpen(true);
          }}
          onEdgeClick={() => setInspectorOpen(true)}
          onPaneClick={() => setInspectorOpen(false)}
          onNodeDragStart={captureHistory}
          onNodeDragStop={() => setHelper({})}
          onViewportChange={onViewportChange}
          defaultViewport={initialViewport}
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.25}
          maxZoom={2}
          deleteKeyCode={null}
          connectionMode={ConnectionMode.Loose}
          connectOnClick
          connectionRadius={40}
          connectionLineStyle={{ stroke: 'var(--accent)', strokeWidth: 2 }}
          defaultEdgeOptions={{ type: 'erEdge' }}
          colorMode={theme}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} />
          <Controls showInteractive={false} />
          <MiniMap
            pannable
            zoomable
            nodeColor="#7c7cf0"
            maskColor={theme === 'dark' ? 'rgba(12,12,16,0.72)' : 'rgba(244,244,248,0.72)'}
          />
        </ReactFlow>

        <svg className="edge-defs" width="0" height="0" aria-hidden="true" focusable="false">
          <defs>
            <marker
              id="erd-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--edge)" />
            </marker>
            <marker
              id="erd-arrow-selected"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--accent)" />
            </marker>
          </defs>
        </svg>

        <HelperLines {...helper} />
        <MultiSelectBar />
      </main>

      <Inspector open={inspectorOpen} />
      <Dialogs />
    </div>
  );
}
