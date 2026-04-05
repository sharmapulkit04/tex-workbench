import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { TraceSummary, TraceTree, SpanDetailResponse, Collection, DomainKeyResponse } from '../types';

// ─── State ──────────────────────────────────────────────────

export interface AppState {
  isLoading: boolean;
  collections: Collection[];
  loadError: string | null;
  traces: TraceSummary[];
  selectedTraceId: string | null;
  traceTree: TraceTree | null;
  traceTreeLoading: boolean;
  traceTreeError: string | null;
  selectedSpanId: string | null;
  spanDetail: SpanDetailResponse | null;
  spanDetailLoading: boolean;
  domainKeys: DomainKeyResponse[];
  groupByKey: string | null;
}

export const initialState: AppState = {
  isLoading: false,
  collections: [],
  loadError: null,
  traces: [],
  selectedTraceId: null,
  traceTree: null,
  traceTreeLoading: false,
  traceTreeError: null,
  selectedSpanId: null,
  spanDetail: null,
  spanDetailLoading: false,
  domainKeys: [],
  groupByKey: null,
};

// ─── Actions ────────────────────────────────────────────────

export type Action =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; collection: Collection }
  | { type: 'LOAD_ERROR'; error: string }
  | { type: 'SET_TRACES'; traces: TraceSummary[] }
  | { type: 'SELECT_TRACE'; traceId: string }
  | { type: 'SET_TRACE_TREE'; tree: TraceTree }
  | { type: 'TRACE_TREE_ERROR'; error: string }
  | { type: 'RETRY_TRACE_TREE' }
  | { type: 'SELECT_SPAN'; spanId: string }
  | { type: 'SET_SPAN_DETAIL'; detail: SpanDetailResponse }
  | { type: 'SPAN_DETAIL_ERROR'; error: string }
  | { type: 'CLEAR_SPAN' }
  | { type: 'BACK_TO_TRACES' }
  | { type: 'CLEAR_ALL' }
  | { type: 'TOGGLE_COLLECTION'; collectionId: string }
  | { type: 'RENAME_COLLECTION'; collectionId: string; name: string }
  | { type: 'REMOVE_COLLECTION'; collectionId: string; deletedTraceIds: string[] }
  | { type: 'SET_COLLECTIONS'; collections: Collection[] }
  | { type: 'ADD_COLLECTION'; collection: Collection }
  | { type: 'ADD_TRACE_TO_COLLECTION'; traceId: string; collectionId: string }
  | { type: 'REMOVE_TRACE_FROM_COLLECTION'; traceId: string; collectionId: string; traceDeleted: boolean }
  | { type: 'DELETE_TRACE'; traceId: string }
  | { type: 'SET_DOMAIN_KEYS'; keys: DomainKeyResponse[] }
  | { type: 'ADD_DOMAIN_KEY'; key: DomainKeyResponse }
  | { type: 'REMOVE_DOMAIN_KEY'; keyName: string }
  | { type: 'SET_GROUP_BY'; key: string | null };

// ─── Helpers ────────────────────────────────────────────────

function clearSelectionIfAffected(
  state: AppState,
  removedTraceIds: Set<string>
): Partial<AppState> {
  if (state.selectedTraceId && removedTraceIds.has(state.selectedTraceId)) {
    return {
      selectedTraceId: null,
      traceTree: null,
      traceTreeLoading: false,
      traceTreeError: null,
      selectedSpanId: null,
      spanDetail: null,
      spanDetailLoading: false,
    };
  }
  return {};
}

// ─── Reducer ────────────────────────────────────────────────

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, isLoading: true, loadError: null };
    case 'LOAD_SUCCESS':
      return {
        ...state,
        isLoading: false,
        collections: [...state.collections, action.collection],
        loadError: null,
      };
    case 'LOAD_ERROR':
      return { ...state, isLoading: false, loadError: action.error };
    case 'SET_TRACES': {
      const traces = action.traces;
      if (traces.length > 0 && !state.selectedTraceId) {
        const first = [...traces].sort(
          (a, b) => (b.duration_nanos ?? 0) - (a.duration_nanos ?? 0)
        )[0];
        return {
          ...state,
          traces,
          selectedTraceId: first.trace_id,
          traceTree: null,
          traceTreeLoading: true,
          traceTreeError: null,
          selectedSpanId: null,
          spanDetail: null,
        };
      }
      return { ...state, traces };
    }
    case 'SELECT_TRACE':
      if (state.selectedTraceId === action.traceId) return state;
      return {
        ...state,
        selectedTraceId: action.traceId,
        traceTree: null,
        traceTreeLoading: true,
        traceTreeError: null,
        selectedSpanId: null,
        spanDetail: null,
      };
    case 'RETRY_TRACE_TREE':
      return { ...state, traceTreeLoading: true, traceTreeError: null };
    case 'SET_TRACE_TREE':
      return { ...state, traceTree: action.tree, traceTreeLoading: false, traceTreeError: null };
    case 'TRACE_TREE_ERROR':
      return { ...state, traceTreeLoading: false, traceTreeError: action.error };
    case 'SELECT_SPAN':
      if (state.selectedSpanId === action.spanId) return state;
      return { ...state, selectedSpanId: action.spanId, spanDetail: null, spanDetailLoading: true };
    case 'SET_SPAN_DETAIL':
      return { ...state, spanDetail: action.detail, spanDetailLoading: false };
    case 'SPAN_DETAIL_ERROR':
      return { ...state, spanDetailLoading: false };
    case 'CLEAR_SPAN':
      return { ...state, selectedSpanId: null, spanDetail: null, spanDetailLoading: false };
    case 'BACK_TO_TRACES':
      return {
        ...state,
        selectedTraceId: null,
        traceTree: null,
        traceTreeLoading: false,
        traceTreeError: null,
        selectedSpanId: null,
        spanDetail: null,
        spanDetailLoading: false,
      };
    case 'CLEAR_ALL':
      return { ...initialState };
    case 'TOGGLE_COLLECTION':
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.collectionId ? { ...c, isCollapsed: !c.isCollapsed } : c
        ),
      };
    case 'RENAME_COLLECTION':
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.collectionId ? { ...c, name: action.name } : c
        ),
      };
    case 'REMOVE_COLLECTION': {
      const removed = state.collections.find((c) => c.id === action.collectionId);
      if (!removed) return state;

      const deletedSet = new Set(action.deletedTraceIds);
      const newTraces = state.traces.filter((t) => !deletedSet.has(t.trace_id));

      return {
        ...state,
        collections: state.collections.filter((c) => c.id !== action.collectionId),
        traces: newTraces,
        ...clearSelectionIfAffected(state, deletedSet),
      };
    }
    case 'SET_COLLECTIONS':
      return { ...state, collections: action.collections };
    case 'ADD_COLLECTION':
      return {
        ...state,
        collections: [...state.collections, action.collection],
      };
    case 'ADD_TRACE_TO_COLLECTION': {
      const col = state.collections.find((c) => c.id === action.collectionId);
      if (!col) return state;
      if (col.traceIds.includes(action.traceId)) return state;
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.collectionId
            ? { ...c, traceIds: [...c.traceIds, action.traceId], traceCount: c.traceCount + 1 }
            : c
        ),
      };
    }
    case 'REMOVE_TRACE_FROM_COLLECTION': {
      const col = state.collections.find((c) => c.id === action.collectionId);
      if (!col || !col.traceIds.includes(action.traceId)) return state;

      const updatedCollections = state.collections.map((c) =>
        c.id === action.collectionId
          ? {
              ...c,
              traceIds: c.traceIds.filter((tid) => tid !== action.traceId),
              traceCount: c.traceCount - 1,
            }
          : c
      );

      const newTraces = action.traceDeleted
        ? state.traces.filter((t) => t.trace_id !== action.traceId)
        : state.traces;

      const affectedIds = action.traceDeleted ? new Set([action.traceId]) : new Set<string>();

      return {
        ...state,
        collections: updatedCollections,
        traces: newTraces,
        ...clearSelectionIfAffected(state, affectedIds),
      };
    }
    case 'DELETE_TRACE': {
      const updatedCollections = state.collections.map((c) => {
        if (!c.traceIds.includes(action.traceId)) return c;
        return {
          ...c,
          traceIds: c.traceIds.filter((tid) => tid !== action.traceId),
          traceCount: c.traceCount - 1,
        };
      });
      const newTraces = state.traces.filter((t) => t.trace_id !== action.traceId);

      return {
        ...state,
        collections: updatedCollections,
        traces: newTraces,
        ...clearSelectionIfAffected(state, new Set([action.traceId])),
      };
    }
    case 'SET_DOMAIN_KEYS':
      return { ...state, domainKeys: action.keys };
    case 'ADD_DOMAIN_KEY':
      return { ...state, domainKeys: [...state.domainKeys, action.key] };
    case 'REMOVE_DOMAIN_KEY': {
      const nextGroupByKey = state.groupByKey === action.keyName ? null : state.groupByKey;
      return {
        ...state,
        domainKeys: state.domainKeys.filter((k) => k.key_name !== action.keyName),
        groupByKey: nextGroupByKey,
      };
    }
    case 'SET_GROUP_BY':
      return { ...state, groupByKey: action.key };
    default:
      return state;
  }
}

// ─── Context ────────────────────────────────────────────────

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);
  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
};

export function useAppState(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be inside AppProvider');
  return ctx.state;
}

export function useAppDispatch(): React.Dispatch<Action> {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppDispatch must be inside AppProvider');
  return ctx.dispatch;
}
