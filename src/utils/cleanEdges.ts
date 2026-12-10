import type { AllEdge, AllNode } from '../types';

/**
 * Drop connectors whose endpoints disappeared and deduplicate exact parallel
 * connectors. Handles are optional (entities/attributes often connect without
 * a specific port), so only the ids that exist are compared.
 */
export function cleanEdges(nodes: AllNode[], edges: AllEdge[]): AllEdge[] {
  const ids = new Set(nodes.map((node) => node.id));
  const seen = new Set<string>();
  return edges.filter((edge) => {
    if (!ids.has(edge.source) || !ids.has(edge.target)) return false;
    const key = `${edge.source}|${edge.sourceHandle ?? ''}|${edge.target}|${edge.targetHandle ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
