import { useStore } from '../store';

export default function MultiSelectBar() {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const duplicateSelection = useStore((state) => state.duplicateSelection);
  const deleteSelection = useStore((state) => state.deleteSelection);

  const count = nodes.filter((node) => node.selected).length + edges.filter((edge) => edge.selected).length;
  if (count < 2) return null;

  return (
    <div className="multi-bar">
      <span className="multi-bar__count">{count} selected</span>
      <button type="button" className="button button--ghost" onClick={duplicateSelection}>
        Duplicate
      </button>
      <button type="button" className="button button--danger" onClick={deleteSelection}>
        Delete
      </button>
    </div>
  );
}
