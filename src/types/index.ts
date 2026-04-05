// ─── Load ────────────────────────────────────────────────────

export interface LoadRequest {
  file_path: string;
  trace_filter?: string[] | null;
}

export interface LoadResponse {
  trace_count: number;
  span_count: number;
  trace_ids: string[];
  skipped_count: number;
}

// ─── Trace List ──────────────────────────────────────────────

export interface TraceSummary {
  trace_id: string;
  root_class: string;
  root_method: string;
  thread_name: string | null;
  status: string;
  span_count: number;
  duration_nanos: number | null;
  tags?: Record<string, string[]> | null;
}

// ─── Trace Tree (lightweight — no args, no return values) ────

export interface TraceTree {
  trace_id: string;
  status: string;
  duration_nanos: number | null;
  root: TreeNode | null;
}

export interface TreeNode {
  span_id: string;
  class_name: string;
  method_name: string;
  status: string;
  duration_nanos: number | null;
  children: TreeNode[];
}

// ─── Span Detail (full — fetched on click) ───────────────────

export interface SpanDetailResponse {
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  class_name: string;
  method_name: string;
  param_types: string[];
  param_names: string[];
  args: any[];
  return_value: string | null;
  status: string;
  exception_type: string | null;
  exception_message: string | null;
  exception_stack: string | null;
  depth: number;
  thread_name: string;
  entered_at: number;
  exited_at: number | null;
  duration_nanos: number | null;
  truncated: boolean;
  raw_enter: string | null;
  raw_exit: string | null;
  parent: SpanRef | null;
  children_summary: SpanRef[];
}

export interface SpanRef {
  span_id: string;
  class_name: string;
  method_name: string;
  status: string;
  duration_nanos: number | null;
}

// ─── Full Trace (GET /traces/{id}) ───────────────────────────

export interface TraceResponse {
  trace_id: string;
  status: string;
  thread_name: string;
  started_at: number;
  ended_at: number | null;
  duration_nanos: number | null;
  root: SpanResponse | null;
  tags?: Record<string, string[]> | null;
}

export interface SpanResponse {
  trace_id: string;
  span_id: string;
  parent_span_id: string | null;
  class_name: string;
  method_name: string;
  param_types: string[];
  param_names: string[];
  args: any[];
  return_value: string | null;
  status: string;
  exception_type: string | null;
  exception_message: string | null;
  exception_stack: string | null;
  depth: number;
  thread_name: string;
  entered_at: number;
  exited_at: number | null;
  duration_nanos: number | null;
  children: SpanResponse[];
  truncated: boolean;
  raw_enter: string | null;
  raw_exit: string | null;
}

// ─── Domain Keys (configuration) ─────────────────────────────

export interface DomainKeyRequest {
  key_name: string;
  aliases?: string[];
}

export interface DomainKeyResponse {
  key_name: string;
  aliases: string[];
}

export interface ReExtractResponse {
  traces_processed: number;
  keys_found: Record<string, number>;
}

// ─── Collections ─────────────────────────────────────────────

export interface Collection {
  id: string;             // collection_id from backend
  name: string;           // display name, editable
  fileName: string;       // original filename, immutable
  traceIds: string[];     // trace IDs in this collection
  traceCount: number;     // derived from traceIds.length
  spanCount: number;
  skippedCount: number;
  isCollapsed: boolean;   // UI-only state (not persisted to DB)
}

// API response shape from backend
export interface CollectionResponse {
  collection_id: string;
  name: string;
  file_name: string;
  trace_ids: string[];
  span_count: number;
  skipped_count: number;
}

export interface CreateCollectionRequest {
  name: string;
  file_name?: string;
  trace_ids?: string[];
  span_count?: number;
  skipped_count?: number;
}

export interface DeleteCollectionResponse {
  deleted_trace_ids: string[];
}

export interface RemoveTraceFromCollectionResponse {
  trace_deleted: boolean;
}

// ─── UI-only (not from API) ──────────────────────────────────

export interface FlatSpanRow {
  spanId: string;
  className: string;
  methodName: string;
  status: string;
  durationNanos: number | null;
  depth: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  offsetPercent: number;
  widthPercent: number;
}
