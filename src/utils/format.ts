export function formatDuration(nanos: number | null): string {
  if (nanos == null) return '—';
  if (nanos < 1_000) return `${nanos}ns`;
  if (nanos < 1_000_000) return `${(nanos / 1_000).toFixed(1)}µs`;
  if (nanos < 1_000_000_000) return `${(nanos / 1_000_000).toFixed(1)}ms`;
  return `${(nanos / 1_000_000_000).toFixed(2)}s`;
}

export function shortClassName(fqcn: string): string {
  return fqcn.split('.').pop() || fqcn;
}

export function shortTraceId(id: string): string {
  return id.substring(0, 8);
}

export function formatSignature(
  className: string,
  methodName: string,
  paramTypes?: string[]
): string {
  const short = shortClassName(className);
  const params = (paramTypes || []).map(t => t.split('.').pop()).join(', ');
  return `${short}.${methodName}(${params})`;
}
