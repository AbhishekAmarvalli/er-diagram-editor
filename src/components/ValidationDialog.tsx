import { useEffect, useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import type { AllEdge, AllNode } from '../types';
import { useStore } from '../store';
import { validateDiagram, type ValidationIssue, type ValidationSeverity } from '../utils/validate';

type Props = { onClose: () => void };

const ORDER: Record<ValidationSeverity, number> = { error: 0, warning: 1, info: 2 };
const LABEL: Record<ValidationSeverity, string> = {
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
};

export default function ValidationDialog({ onClose }: Props) {
  const nodes = useStore((state) => state.nodes);
  const edges = useStore((state) => state.edges);
  const selectOnly = useStore((state) => state.selectOnly);
  const { fitView } = useReactFlow<AllNode, AllEdge>();
  const report = useMemo(() => validateDiagram(nodes, edges), [nodes, edges]);
  const [showCoverage, setShowCoverage] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const issues = useMemo(
    () => [...report.issues].sort((a, b) => ORDER[a.severity] - ORDER[b.severity]),
    [report.issues],
  );

  const jumpTo = (issue: ValidationIssue) => {
    const nodeIds = issue.nodeIds.filter((id) => nodes.some((node) => node.id === id));
    const edgeIds = issue.edgeIds.filter((id) => edges.some((edge) => edge.id === id));
    if (nodeIds.length === 0 && edgeIds.length === 0) return;
    selectOnly(nodeIds, edgeIds);
    const fitIds =
      nodeIds.length > 0
        ? nodeIds
        : [
            ...new Set(
              edgeIds.flatMap((id) => {
                const edge = edges.find((item) => item.id === id);
                return edge ? [edge.source, edge.target] : [];
              }),
            ),
          ];
    if (fitIds.length > 0) {
      void fitView({
        nodes: fitIds.map((id) => ({ id })),
        padding: 1.6,
        maxZoom: 1.2,
        duration: 300,
      });
    }
    onClose();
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
        className="modal__panel validation"
        role="dialog"
        aria-modal="true"
        aria-labelledby="validation-title"
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id="validation-title">
              Check diagram
            </h2>
            <p className="modal__subtitle">
              Structural checks before exporting. Click an issue to select the elements involved.
            </p>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className="validation__summary">
          <span className={`validation__chip validation__chip--error${report.errors ? '' : ' is-zero'}`}>
            {report.errors} error{report.errors === 1 ? '' : 's'}
          </span>
          <span
            className={`validation__chip validation__chip--warning${report.warnings ? '' : ' is-zero'}`}
          >
            {report.warnings} warning{report.warnings === 1 ? '' : 's'}
          </span>
          <span className={`validation__chip validation__chip--info${report.infos ? '' : ' is-zero'}`}>
            {report.infos} info
          </span>
          <button
            type="button"
            className="button button--ghost validation__coverage-toggle"
            onClick={() => setShowCoverage((current) => !current)}
          >
            {showCoverage ? 'Hide coverage' : 'What is checked?'}
          </button>
        </div>

        {showCoverage && (
          <div className="validation__coverage">
            <div>
              <div className="validation__coverage-title">Checked</div>
              <ul>
                {report.checked.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="validation__coverage-title">Not checked</div>
              <ul>
                {report.notChecked.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="validation__list">
          {issues.length === 0 ? (
            <div className="validation__empty">
              <strong>No structural issues found.</strong>
              <p>
                This does not prove the model is correct. Open “What is checked?” to see the
                limits of these rules.
              </p>
            </div>
          ) : (
            issues.map((issue) => (
              <button
                key={issue.id}
                type="button"
                className={`validation__item validation__item--${issue.severity}`}
                onClick={() => jumpTo(issue)}
              >
                <span className={`validation__badge validation__badge--${issue.severity}`}>
                  {LABEL[issue.severity]}
                </span>
                <span className="validation__text">
                  <span className="validation__title">{issue.title}</span>
                  <span className="validation__detail">{issue.detail}</span>
                </span>
              </button>
            ))
          )}
        </div>

        <footer className="modal__footer">
          <span>
            {nodes.length} elements · {edges.length} connectors
          </span>
          <span className="modal__footer-spacer" />
          <button type="button" className="button" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
