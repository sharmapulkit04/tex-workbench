import { describe, it, expect, beforeEach } from 'vitest';
import { reducer, initialState, AppState } from './AppContext';
import { TraceSummary, TraceTree, SpanDetailResponse, Collection, DomainKeyResponse } from '../types';

// ─── Fixtures ─────────────────────────────────────────────────

const makeTrace = (overrides: Partial<TraceSummary> = {}): TraceSummary => ({
  trace_id: 'trace-001',
  root_class: 'com.example.OrderService',
  root_method: 'createOrder',
  thread_name: 'http-exec-1',
  status: 'OK',
  span_count: 8,
  duration_nanos: 245_000_000,
  tags: null,
  ...overrides,
});

const makeTree = (overrides: Partial<TraceTree> = {}): TraceTree => ({
  trace_id: 'trace-001',
  status: 'OK',
  duration_nanos: 245_000_000,
  root: {
    span_id: 'span-001',
    class_name: 'com.example.OrderService',
    method_name: 'createOrder',
    status: 'OK',
    duration_nanos: 245_000_000,
    children: [],
  },
  ...overrides,
});

const makeSpanDetail = (overrides: Partial<SpanDetailResponse> = {}): SpanDetailResponse => ({
  trace_id: 'trace-001',
  span_id: 'span-001',
  parent_span_id: null,
  class_name: 'com.example.OrderService',
  method_name: 'createOrder',
  param_types: [],
  param_names: [],
  args: [],
  return_value: null,
  status: 'OK',
  exception_type: null,
  exception_message: null,
  exception_stack: null,
  depth: 0,
  thread_name: 'http-exec-1',
  entered_at: 1000000,
  exited_at: 2000000,
  duration_nanos: 1000000,
  truncated: false,
  raw_enter: null,
  raw_exit: null,
  parent: null,
  children_summary: [],
  ...overrides,
});

const makeCollection = (overrides: Partial<Collection> = {}): Collection => ({
  id: 'col-1',
  name: 'app.log',
  fileName: 'app.log',
  traceIds: ['t1'],
  traceCount: 1,
  spanCount: 5,
  skippedCount: 0,
  isCollapsed: false,
  ...overrides,
});

// ─── Tests ─────────────────────────────────────────��──────────

describe('reducer', () => {
  // ─── File Loading ─────────���───────────────────────────────

  describe('file loading', () => {
    it('LOAD_START sets loading state and clears previous error', () => {
      const state: AppState = { ...initialState, loadError: 'old error' };
      const next = reducer(state, { type: 'LOAD_START' });
      expect(next.isLoading).toBe(true);
      expect(next.loadError).toBeNull();
    });

    it('LOAD_SUCCESS appends a pre-created collection', () => {
      const state: AppState = { ...initialState, isLoading: true };
      const collection = makeCollection({
        id: 'col-abc',
        name: 'app.log',
        traceIds: ['t1', 't2'],
        traceCount: 2,
        spanCount: 42,
        skippedCount: 3,
      });
      const next = reducer(state, { type: 'LOAD_SUCCESS', collection });
      expect(next.isLoading).toBe(false);
      expect(next.collections).toHaveLength(1);
      expect(next.collections[0]).toMatchObject({
        id: 'col-abc',
        name: 'app.log',
        traceIds: ['t1', 't2'],
        traceCount: 2,
        spanCount: 42,
        skippedCount: 3,
        isCollapsed: false,
      });
    });

    it('LOAD_SUCCESS does NOT reset selection', () => {
      const state: AppState = {
        ...initialState,
        isLoading: true,
        selectedTraceId: 'trace-001',
        traceTree: makeTree(),
        selectedSpanId: 'span-001',
      };
      const next = reducer(state, {
        type: 'LOAD_SUCCESS',
        collection: makeCollection(),
      });
      expect(next.selectedTraceId).toBe('trace-001');
      expect(next.traceTree).not.toBeNull();
      expect(next.selectedSpanId).toBe('span-001');
    });

    it('LOAD_SUCCESS appends collections across multiple loads', () => {
      let state = reducer(initialState, {
        type: 'LOAD_SUCCESS',
        collection: makeCollection({ id: 'col-a', name: 'first.log' }),
      });
      expect(state.collections).toHaveLength(1);
      expect(state.collections[0].id).toBe('col-a');

      state = reducer(state, {
        type: 'LOAD_SUCCESS',
        collection: makeCollection({ id: 'col-b', name: 'second.log' }),
      });
      expect(state.collections).toHaveLength(2);
      expect(state.collections[0].name).toBe('first.log');
      expect(state.collections[1].id).toBe('col-b');
      expect(state.collections[1].name).toBe('second.log');
    });

    it('LOAD_ERROR stores error message', () => {
      const state: AppState = { ...initialState, isLoading: true };
      const next = reducer(state, { type: 'LOAD_ERROR', error: 'Network error' });
      expect(next.isLoading).toBe(false);
      expect(next.loadError).toBe('Network error');
    });
  });

  // ─── Auto-select first trace ─────────────��────────────────

  describe('SET_TRACES auto-select', () => {
    it('auto-selects trace with longest duration when no trace is selected', () => {
      const traces = [
        makeTrace({ trace_id: 'short', duration_nanos: 10_000_000 }),
        makeTrace({ trace_id: 'longest', duration_nanos: 500_000_000 }),
        makeTrace({ trace_id: 'medium', duration_nanos: 100_000_000 }),
      ];
      const next = reducer(initialState, { type: 'SET_TRACES', traces });
      expect(next.traces).toHaveLength(3);
      expect(next.selectedTraceId).toBe('longest');
      expect(next.traceTreeLoading).toBe(true);
      expect(next.traceTreeError).toBeNull();
    });

    it('treats null duration as 0 for sorting', () => {
      const traces = [
        makeTrace({ trace_id: 'null-dur', duration_nanos: null }),
        makeTrace({ trace_id: 'some-dur', duration_nanos: 50_000_000 }),
      ];
      const next = reducer(initialState, { type: 'SET_TRACES', traces });
      expect(next.selectedTraceId).toBe('some-dur');
    });

    it('does NOT auto-select when a trace is already selected', () => {
      const state: AppState = { ...initialState, selectedTraceId: 'existing-trace' };
      const traces = [makeTrace({ trace_id: 'new-trace', duration_nanos: 999_000_000 })];
      const next = reducer(state, { type: 'SET_TRACES', traces });
      expect(next.selectedTraceId).toBe('existing-trace');
      expect(next.traceTreeLoading).toBe(false);
    });

    it('does nothing for empty traces array', () => {
      const next = reducer(initialState, { type: 'SET_TRACES', traces: [] });
      expect(next.traces).toHaveLength(0);
      expect(next.selectedTraceId).toBeNull();
    });
  });

  // ─── Trace Selection ────��────────────────────────────────

  describe('trace selection', () => {
    it('SELECT_TRACE sets trace ID and loading state', () => {
      const next = reducer(initialState, { type: 'SELECT_TRACE', traceId: 'trace-001' });
      expect(next.selectedTraceId).toBe('trace-001');
      expect(next.traceTree).toBeNull();
      expect(next.traceTreeLoading).toBe(true);
      expect(next.traceTreeError).toBeNull();
    });

    it('SELECT_TRACE is a no-op when same trace is already selected', () => {
      const tree = makeTree();
      const state: AppState = {
        ...initialState,
        selectedTraceId: 'trace-001',
        traceTree: tree,
        traceTreeLoading: false,
      };
      const next = reducer(state, { type: 'SELECT_TRACE', traceId: 'trace-001' });
      expect(next).toBe(state);
      expect(next.traceTree).toBe(tree);
    });

    it('SELECT_TRACE clears previous span selection', () => {
      const state: AppState = {
        ...initialState,
        selectedTraceId: 'trace-001',
        traceTree: makeTree(),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };
      const next = reducer(state, { type: 'SELECT_TRACE', traceId: 'trace-002' });
      expect(next.selectedTraceId).toBe('trace-002');
      expect(next.selectedSpanId).toBeNull();
      expect(next.spanDetail).toBeNull();
      expect(next.traceTree).toBeNull();
    });

    it('SET_TRACE_TREE stores tree and clears loading/error', () => {
      const state: AppState = { ...initialState, traceTreeLoading: true, traceTreeError: 'old' };
      const tree = makeTree();
      const next = reducer(state, { type: 'SET_TRACE_TREE', tree });
      expect(next.traceTree).toBe(tree);
      expect(next.traceTreeLoading).toBe(false);
      expect(next.traceTreeError).toBeNull();
    });

    it('TRACE_TREE_ERROR stores error and clears loading', () => {
      const state: AppState = { ...initialState, traceTreeLoading: true };
      const next = reducer(state, { type: 'TRACE_TREE_ERROR', error: 'Trace not found: 500' });
      expect(next.traceTreeLoading).toBe(false);
      expect(next.traceTreeError).toBe('Trace not found: 500');
      expect(next.traceTree).toBeNull();
    });

    it('BACK_TO_TRACES clears all selection state', () => {
      const state: AppState = {
        ...initialState,
        selectedTraceId: 'trace-001',
        traceTree: makeTree(),
        traceTreeLoading: false,
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };
      const next = reducer(state, { type: 'BACK_TO_TRACES' });
      expect(next.selectedTraceId).toBeNull();
      expect(next.traceTree).toBeNull();
      expect(next.traceTreeLoading).toBe(false);
      expect(next.traceTreeError).toBeNull();
      expect(next.selectedSpanId).toBeNull();
      expect(next.spanDetail).toBeNull();
    });
  });

  // ─── Span Selection ───��──────────────────────────────────

  describe('span selection', () => {
    it('SELECT_SPAN sets span ID and loading state', () => {
      const state: AppState = { ...initialState, selectedTraceId: 'trace-001' };
      const next = reducer(state, { type: 'SELECT_SPAN', spanId: 'span-001' });
      expect(next.selectedSpanId).toBe('span-001');
      expect(next.spanDetail).toBeNull();
      expect(next.spanDetailLoading).toBe(true);
    });

    it('SELECT_SPAN is a no-op when same span is already selected', () => {
      const detail = makeSpanDetail();
      const state: AppState = {
        ...initialState,
        selectedSpanId: 'span-001',
        spanDetail: detail,
        spanDetailLoading: false,
      };
      const next = reducer(state, { type: 'SELECT_SPAN', spanId: 'span-001' });
      expect(next).toBe(state);
    });

    it('SET_SPAN_DETAIL stores detail and clears loading', () => {
      const state: AppState = { ...initialState, spanDetailLoading: true };
      const detail = makeSpanDetail();
      const next = reducer(state, { type: 'SET_SPAN_DETAIL', detail });
      expect(next.spanDetail).toBe(detail);
      expect(next.spanDetailLoading).toBe(false);
    });

    it('SPAN_DETAIL_ERROR clears loading', () => {
      const state: AppState = { ...initialState, spanDetailLoading: true };
      const next = reducer(state, { type: 'SPAN_DETAIL_ERROR', error: 'Not found' });
      expect(next.spanDetailLoading).toBe(false);
    });

    it('CLEAR_SPAN clears span selection', () => {
      const state: AppState = {
        ...initialState,
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
        spanDetailLoading: false,
      };
      const next = reducer(state, { type: 'CLEAR_SPAN' });
      expect(next.selectedSpanId).toBeNull();
      expect(next.spanDetail).toBeNull();
      expect(next.spanDetailLoading).toBe(false);
    });
  });

  // ─── Layered Escape ───────────────────────────────────────

  describe('layered escape behavior', () => {
    it('first escape clears span, second clears trace', () => {
      const state: AppState = {
        ...initialState,
        traces: [makeTrace()],
        selectedTraceId: 'trace-001',
        traceTree: makeTree(),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };

      const afterFirstEscape = reducer(state, { type: 'CLEAR_SPAN' });
      expect(afterFirstEscape.selectedSpanId).toBeNull();
      expect(afterFirstEscape.spanDetail).toBeNull();
      expect(afterFirstEscape.selectedTraceId).toBe('trace-001');
      expect(afterFirstEscape.traceTree).not.toBeNull();

      const afterSecondEscape = reducer(afterFirstEscape, { type: 'BACK_TO_TRACES' });
      expect(afterSecondEscape.selectedTraceId).toBeNull();
      expect(afterSecondEscape.traceTree).toBeNull();
    });
  });

  // ─── Clear All ────────────────────────────────────────────

  describe('CLEAR_ALL', () => {
    it('resets to initial state', () => {
      const state: AppState = {
        ...initialState,
        isLoading: false,
        collections: [makeCollection()],
        traces: [makeTrace()],
        selectedTraceId: 'trace-001',
        traceTree: makeTree(),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };
      const next = reducer(state, { type: 'CLEAR_ALL' });
      expect(next).toEqual(initialState);
    });
  });

  // ─── Collection Actions ─────────���───────────────────────────

  describe('collection actions', () => {
    it('TOGGLE_COLLECTION toggles isCollapsed', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection()],
      };
      const next = reducer(state, { type: 'TOGGLE_COLLECTION', collectionId: 'col-1' });
      expect(next.collections[0].isCollapsed).toBe(true);

      const next2 = reducer(next, { type: 'TOGGLE_COLLECTION', collectionId: 'col-1' });
      expect(next2.collections[0].isCollapsed).toBe(false);
    });

    it('RENAME_COLLECTION updates collection name', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection()],
      };
      const next = reducer(state, { type: 'RENAME_COLLECTION', collectionId: 'col-1', name: 'Production Logs' });
      expect(next.collections[0].name).toBe('Production Logs');
      expect(next.collections[0].fileName).toBe('app.log');
    });

    it('REMOVE_COLLECTION removes collection and provided deleted traces', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1', 't2'], traceCount: 2 }),
          makeCollection({ id: 'col-2', traceIds: ['t3'], traceCount: 1 }),
        ],
        traces: [
          makeTrace({ trace_id: 't1' }),
          makeTrace({ trace_id: 't2' }),
          makeTrace({ trace_id: 't3' }),
        ],
      };
      const next = reducer(state, {
        type: 'REMOVE_COLLECTION',
        collectionId: 'col-1',
        deletedTraceIds: ['t1', 't2'],
      });
      expect(next.collections).toHaveLength(1);
      expect(next.collections[0].id).toBe('col-2');
      expect(next.traces).toHaveLength(1);
      expect(next.traces[0].trace_id).toBe('t3');
    });

    it('REMOVE_COLLECTION keeps shared traces alive', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1', 't2'], traceCount: 2 }),
          makeCollection({ id: 'col-2', traceIds: ['t2', 't3'], traceCount: 2 }),
        ],
        traces: [
          makeTrace({ trace_id: 't1' }),
          makeTrace({ trace_id: 't2' }),
          makeTrace({ trace_id: 't3' }),
        ],
      };
      // Backend reports only t1 was deleted (t2 is shared)
      const next = reducer(state, {
        type: 'REMOVE_COLLECTION',
        collectionId: 'col-1',
        deletedTraceIds: ['t1'],
      });
      expect(next.collections).toHaveLength(1);
      expect(next.traces.map((t) => t.trace_id).sort()).toEqual(['t2', 't3']);
    });

    it('REMOVE_COLLECTION resets selection if deleted trace was selected', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
        traces: [makeTrace({ trace_id: 't1' })],
        selectedTraceId: 't1',
        traceTree: makeTree({ trace_id: 't1' }),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };
      const next = reducer(state, {
        type: 'REMOVE_COLLECTION',
        collectionId: 'col-1',
        deletedTraceIds: ['t1'],
      });
      expect(next.selectedTraceId).toBeNull();
      expect(next.traceTree).toBeNull();
      expect(next.selectedSpanId).toBeNull();
      expect(next.spanDetail).toBeNull();
    });

    it('REMOVE_COLLECTION preserves selection if trace is not deleted', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 }),
          makeCollection({ id: 'col-2', traceIds: ['t1'], traceCount: 1 }),
        ],
        traces: [makeTrace({ trace_id: 't1' })],
        selectedTraceId: 't1',
        traceTree: makeTree({ trace_id: 't1' }),
      };
      // Backend reports no traces deleted (t1 is shared)
      const next = reducer(state, {
        type: 'REMOVE_COLLECTION',
        collectionId: 'col-1',
        deletedTraceIds: [],
      });
      expect(next.selectedTraceId).toBe('t1');
      expect(next.traceTree).not.toBeNull();
    });

    it('REMOVE_COLLECTION is a no-op for unknown collectionId', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection()],
      };
      const next = reducer(state, { type: 'REMOVE_COLLECTION', collectionId: 'col-999', deletedTraceIds: [] });
      expect(next).toBe(state);
    });
  });

  // ─── SET_COLLECTIONS ─────────���─────────────────────────────

  describe('SET_COLLECTIONS', () => {
    it('hydrates collections from DB', () => {
      const collections = [
        makeCollection({ id: 'col-5', name: 'persisted.log' }),
        makeCollection({ id: 'col-6', name: 'another.log' }),
      ];
      const next = reducer(initialState, { type: 'SET_COLLECTIONS', collections });
      expect(next.collections).toHaveLength(2);
      expect(next.collections[0].name).toBe('persisted.log');
    });
  });

  // ─── ADD_COLLECTION ──────���───────────────────────────────

  describe('ADD_COLLECTION', () => {
    it('appends a pre-created collection', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1' })],
      };
      const next = reducer(state, {
        type: 'ADD_COLLECTION',
        collection: makeCollection({ id: 'col-2', name: 'New Collection' }),
      });
      expect(next.collections).toHaveLength(2);
      expect(next.collections[1].id).toBe('col-2');
      expect(next.collections[1].name).toBe('New Collection');
    });
  });

  // ─── ADD_TRACE_TO_COLLECTION ───────��────────────────────────

  describe('ADD_TRACE_TO_COLLECTION', () => {
    it('adds a trace to a collection', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
        traces: [makeTrace({ trace_id: 't1' }), makeTrace({ trace_id: 't2' })],
      };
      const next = reducer(state, {
        type: 'ADD_TRACE_TO_COLLECTION',
        traceId: 't2',
        collectionId: 'col-1',
      });
      expect(next.collections[0].traceIds).toEqual(['t1', 't2']);
      expect(next.collections[0].traceCount).toBe(2);
    });

    it('is a no-op if trace already in collection', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
      };
      const next = reducer(state, {
        type: 'ADD_TRACE_TO_COLLECTION',
        traceId: 't1',
        collectionId: 'col-1',
      });
      expect(next).toBe(state);
    });

    it('is a no-op for unknown collection', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection()],
      };
      const next = reducer(state, {
        type: 'ADD_TRACE_TO_COLLECTION',
        traceId: 't1',
        collectionId: 'col-999',
      });
      expect(next).toBe(state);
    });

    it('allows same trace in multiple collections', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 }),
          makeCollection({ id: 'col-2', traceIds: ['t2'], traceCount: 1 }),
        ],
        traces: [makeTrace({ trace_id: 't1' }), makeTrace({ trace_id: 't2' })],
      };
      const next = reducer(state, {
        type: 'ADD_TRACE_TO_COLLECTION',
        traceId: 't1',
        collectionId: 'col-2',
      });
      expect(next.collections[0].traceIds).toEqual(['t1']);
      expect(next.collections[1].traceIds).toEqual(['t2', 't1']);
    });
  });

  // ─── REMOVE_TRACE_FROM_COLLECTION ──────────────────────────

  describe('REMOVE_TRACE_FROM_COLLECTION', () => {
    it('removes trace from collection, deletes if traceDeleted=true', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1', 't2'], traceCount: 2 })],
        traces: [makeTrace({ trace_id: 't1' }), makeTrace({ trace_id: 't2' })],
      };
      const next = reducer(state, {
        type: 'REMOVE_TRACE_FROM_COLLECTION',
        traceId: 't1',
        collectionId: 'col-1',
        traceDeleted: true,
      });
      expect(next.collections[0].traceIds).toEqual(['t2']);
      expect(next.collections[0].traceCount).toBe(1);
      expect(next.traces.map((t) => t.trace_id)).toEqual(['t2']);
    });

    it('removes trace from collection, keeps if traceDeleted=false', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 }),
          makeCollection({ id: 'col-2', traceIds: ['t1'], traceCount: 1 }),
        ],
        traces: [makeTrace({ trace_id: 't1' })],
      };
      const next = reducer(state, {
        type: 'REMOVE_TRACE_FROM_COLLECTION',
        traceId: 't1',
        collectionId: 'col-1',
        traceDeleted: false,
      });
      expect(next.collections[0].traceIds).toEqual([]);
      expect(next.collections[1].traceIds).toEqual(['t1']);
      expect(next.traces).toHaveLength(1);
      expect(next.traces[0].trace_id).toBe('t1');
    });

    it('clears selection if deleted trace was selected', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
        traces: [makeTrace({ trace_id: 't1' })],
        selectedTraceId: 't1',
        traceTree: makeTree({ trace_id: 't1' }),
      };
      const next = reducer(state, {
        type: 'REMOVE_TRACE_FROM_COLLECTION',
        traceId: 't1',
        collectionId: 'col-1',
        traceDeleted: true,
      });
      expect(next.selectedTraceId).toBeNull();
      expect(next.traceTree).toBeNull();
    });

    it('is a no-op for trace not in the collection', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
      };
      const next = reducer(state, {
        type: 'REMOVE_TRACE_FROM_COLLECTION',
        traceId: 't2',
        collectionId: 'col-1',
        traceDeleted: false,
      });
      expect(next).toBe(state);
    });
  });

  // ─── DELETE_TRACE ──────────────────────────────────────────

  describe('DELETE_TRACE', () => {
    it('removes trace from all collections and traces array', () => {
      const state: AppState = {
        ...initialState,
        collections: [
          makeCollection({ id: 'col-1', traceIds: ['t1', 't2'], traceCount: 2 }),
          makeCollection({ id: 'col-2', traceIds: ['t1', 't3'], traceCount: 2 }),
        ],
        traces: [
          makeTrace({ trace_id: 't1' }),
          makeTrace({ trace_id: 't2' }),
          makeTrace({ trace_id: 't3' }),
        ],
      };
      const next = reducer(state, { type: 'DELETE_TRACE', traceId: 't1' });
      expect(next.collections[0].traceIds).toEqual(['t2']);
      expect(next.collections[0].traceCount).toBe(1);
      expect(next.collections[1].traceIds).toEqual(['t3']);
      expect(next.collections[1].traceCount).toBe(1);
      expect(next.traces.map((t) => t.trace_id)).toEqual(['t2', 't3']);
    });

    it('clears selection if deleted trace was selected', () => {
      const state: AppState = {
        ...initialState,
        collections: [makeCollection({ id: 'col-1', traceIds: ['t1'], traceCount: 1 })],
        traces: [makeTrace({ trace_id: 't1' })],
        selectedTraceId: 't1',
        traceTree: makeTree({ trace_id: 't1' }),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };
      const next = reducer(state, { type: 'DELETE_TRACE', traceId: 't1' });
      expect(next.selectedTraceId).toBeNull();
      expect(next.traceTree).toBeNull();
      expect(next.selectedSpanId).toBeNull();
    });
  });

  // ─── Full flow simulation ─────────────────��───────────────

  describe('full flow: load → auto-select → tree → span → escape', () => {
    it('simulates the complete user journey', () => {
      let state = reducer(initialState, { type: 'LOAD_START' });
      expect(state.isLoading).toBe(true);

      const collection = makeCollection({
        id: 'col-db-1',
        name: 'app.log',
        traceIds: ['t1', 't2', 't3'],
        traceCount: 3,
        spanCount: 20,
      });
      state = reducer(state, { type: 'LOAD_SUCCESS', collection });
      expect(state.isLoading).toBe(false);
      expect(state.collections).toHaveLength(1);
      expect(state.collections[0].name).toBe('app.log');
      expect(state.selectedTraceId).toBeNull();

      const traces = [
        makeTrace({ trace_id: 't1', duration_nanos: 100_000_000 }),
        makeTrace({ trace_id: 't2', duration_nanos: 500_000_000 }),
        makeTrace({ trace_id: 't3', duration_nanos: 200_000_000 }),
      ];
      state = reducer(state, { type: 'SET_TRACES', traces });
      expect(state.selectedTraceId).toBe('t2');
      expect(state.traceTreeLoading).toBe(true);

      const tree = makeTree({ trace_id: 't2' });
      state = reducer(state, { type: 'SET_TRACE_TREE', tree });
      expect(state.traceTree).toBe(tree);
      expect(state.traceTreeLoading).toBe(false);

      state = reducer(state, { type: 'SELECT_SPAN', spanId: 'span-001' });
      expect(state.selectedSpanId).toBe('span-001');
      expect(state.spanDetailLoading).toBe(true);

      const detail = makeSpanDetail();
      state = reducer(state, { type: 'SET_SPAN_DETAIL', detail });
      expect(state.spanDetail).toBe(detail);

      state = reducer(state, { type: 'CLEAR_SPAN' });
      expect(state.selectedSpanId).toBeNull();
      expect(state.selectedTraceId).toBe('t2');

      state = reducer(state, { type: 'BACK_TO_TRACES' });
      expect(state.selectedTraceId).toBeNull();

      expect(state.traces).toHaveLength(3);
      expect(state.collections).toHaveLength(1);
    });
  });

  // ─── Switching traces ───────��─────────────────────────────

  describe('switching between traces', () => {
    it('clears previous tree and span when selecting a different trace', () => {
      const state: AppState = {
        ...initialState,
        traces: [makeTrace({ trace_id: 't1' }), makeTrace({ trace_id: 't2' })],
        selectedTraceId: 't1',
        traceTree: makeTree({ trace_id: 't1' }),
        selectedSpanId: 'span-001',
        spanDetail: makeSpanDetail(),
      };

      const next = reducer(state, { type: 'SELECT_TRACE', traceId: 't2' });
      expect(next.selectedTraceId).toBe('t2');
      expect(next.traceTree).toBeNull();
      expect(next.traceTreeLoading).toBe(true);
      expect(next.selectedSpanId).toBeNull();
      expect(next.spanDetail).toBeNull();
    });
  });

  // ─── Error recovery ───────────────────────────────────────

  describe('error recovery', () => {
    it('RETRY_TRACE_TREE resets error and sets loading', () => {
      const state: AppState = {
        ...initialState,
        selectedTraceId: 'trace-001',
        traceTreeError: 'Trace not found: 500',
        traceTreeLoading: false,
      };
      const next = reducer(state, { type: 'RETRY_TRACE_TREE' });
      expect(next.traceTreeError).toBeNull();
      expect(next.traceTreeLoading).toBe(true);
      expect(next.selectedTraceId).toBe('trace-001');
    });
  });

  // ─── Domain Key Actions ──────────────────────────────────

  describe('domain key actions', () => {
    const mockKeys: DomainKeyResponse[] = [
      { key_name: 'orderId', aliases: ['order_id'] },
      { key_name: 'customerId', aliases: ['customer_id'] },
    ];

    it('SET_DOMAIN_KEYS sets the domain keys', () => {
      const next = reducer(initialState, { type: 'SET_DOMAIN_KEYS', keys: mockKeys });
      expect(next.domainKeys).toEqual(mockKeys);
    });

    it('ADD_DOMAIN_KEY appends a new key', () => {
      const state: AppState = { ...initialState, domainKeys: [mockKeys[0]] };
      const newKey: DomainKeyResponse = { key_name: 'userId', aliases: ['user_id'] };
      const next = reducer(state, { type: 'ADD_DOMAIN_KEY', key: newKey });
      expect(next.domainKeys).toHaveLength(2);
      expect(next.domainKeys[1]).toEqual(newKey);
    });

    it('REMOVE_DOMAIN_KEY removes the specified key', () => {
      const state: AppState = { ...initialState, domainKeys: mockKeys };
      const next = reducer(state, { type: 'REMOVE_DOMAIN_KEY', keyName: 'orderId' });
      expect(next.domainKeys).toHaveLength(1);
      expect(next.domainKeys[0].key_name).toBe('customerId');
    });

    it('REMOVE_DOMAIN_KEY resets groupByKey if it was the removed key', () => {
      const state: AppState = { ...initialState, domainKeys: mockKeys, groupByKey: 'orderId' };
      const next = reducer(state, { type: 'REMOVE_DOMAIN_KEY', keyName: 'orderId' });
      expect(next.groupByKey).toBeNull();
    });

    it('REMOVE_DOMAIN_KEY preserves groupByKey if different key removed', () => {
      const state: AppState = { ...initialState, domainKeys: mockKeys, groupByKey: 'customerId' };
      const next = reducer(state, { type: 'REMOVE_DOMAIN_KEY', keyName: 'orderId' });
      expect(next.groupByKey).toBe('customerId');
    });

    it('SET_GROUP_BY sets the groupByKey', () => {
      const next = reducer(initialState, { type: 'SET_GROUP_BY', key: 'orderId' });
      expect(next.groupByKey).toBe('orderId');
    });

    it('SET_GROUP_BY can clear groupByKey with null', () => {
      const state: AppState = { ...initialState, groupByKey: 'orderId' };
      const next = reducer(state, { type: 'SET_GROUP_BY', key: null });
      expect(next.groupByKey).toBeNull();
    });

    it('CLEAR_ALL resets domain key state', () => {
      const state: AppState = {
        ...initialState,
        domainKeys: mockKeys,
        groupByKey: 'orderId',
        traces: [makeTrace()],
      };
      const next = reducer(state, { type: 'CLEAR_ALL' });
      expect(next.domainKeys).toEqual([]);
      expect(next.groupByKey).toBeNull();
    });
  });
});
