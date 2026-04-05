import { TreeNode, FlatSpanRow } from '../types';

export function flattenTree(
  node: TreeNode,
  depth: number,
  collapsed: Set<string>,
  traceDuration: number | null
): FlatSpanRow[] {
  const rows: FlatSpanRow[] = [];
  const widthPercent =
    traceDuration && node.duration_nanos
      ? (node.duration_nanos / traceDuration) * 100
      : 0.5;
  rows.push({
    spanId: node.span_id,
    className: node.class_name,
    methodName: node.method_name,
    status: node.status,
    durationNanos: node.duration_nanos,
    depth,
    hasChildren: node.children.length > 0,
    isCollapsed: collapsed.has(node.span_id),
    offsetPercent: 0,
    widthPercent,
  });
  if (!collapsed.has(node.span_id)) {
    for (const child of node.children) {
      rows.push(...flattenTree(child, depth + 1, collapsed, traceDuration));
    }
  }
  return rows;
}

export function countErrors(node: TreeNode): number {
  let count = node.status === 'ERROR' ? 1 : 0;
  node.children.forEach((ch) => (count += countErrors(ch)));
  return count;
}

export function findPathToSpan(
  node: TreeNode,
  targetId: string
): TreeNode[] | null {
  if (node.span_id === targetId) return [node];
  for (const child of node.children) {
    const path = findPathToSpan(child, targetId);
    if (path) return [node, ...path];
  }
  return null;
}
