import React, { useEffect, useCallback, useRef } from 'react';
import { AppProvider, useAppState, useAppDispatch } from '../context/AppContext';
import { bridge } from '../bridge';
import { Collection, CollectionResponse } from '../types';
import { Sidebar } from './Sidebar/Sidebar';
import { WaterfallView } from './Waterfall/WaterfallView';
import { SpanDetail } from './SpanDetail/SpanDetail';
import { ResizablePanel } from './shared/ResizablePanel';

/** Convert backend CollectionResponse to frontend Collection. */
function toCollection(resp: CollectionResponse): Collection {
  return {
    id: resp.collection_id,
    name: resp.name,
    fileName: resp.file_name,
    traceIds: resp.trace_ids,
    traceCount: resp.trace_ids.length,
    spanCount: resp.span_count,
    skippedCount: resp.skipped_count,
    isCollapsed: false,
  };
}

const EmptyMainArea: React.FC = () => (
  <div
    style={{
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'var(--text-tertiary)',
      fontSize: 13,
      fontFamily: 'var(--font-sans)',
    }}
  >
    Select a trace to view its call tree
  </div>
);

const AppInner: React.FC = () => {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const reconciled = useRef(false);

  // Startup reconciliation: load collections + traces from DB
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;

    (async () => {
      try {
        const [dbCollections, dbTraces, domainKeys] = await Promise.all([
          bridge.listCollections(),
          bridge.listTraces(),
          bridge.listDomainKeys(),
        ]);

        if (dbCollections.length > 0) {
          const collections = dbCollections.map(toCollection);
          dispatch({ type: 'SET_COLLECTIONS', collections });
        }

        if (domainKeys.length > 0) {
          dispatch({ type: 'SET_DOMAIN_KEYS', keys: domainKeys });
        }

        if (dbTraces.length > 0) {
          dispatch({ type: 'SET_TRACES', traces: dbTraces });
        }
      } catch (err) {
        console.error('Startup reconciliation failed:', err);
      }
    })();
  }, [dispatch]);

  // Fetch trace tree when selectedTraceId changes
  useEffect(() => {
    if (!state.selectedTraceId) return;
    let cancelled = false;
    bridge
      .getTraceTree(state.selectedTraceId)
      .then((tree) => {
        if (!cancelled) dispatch({ type: 'SET_TRACE_TREE', tree });
      })
      .catch((err) => {
        if (!cancelled) dispatch({ type: 'TRACE_TREE_ERROR', error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [state.selectedTraceId, dispatch]);

  // Fetch span detail when selectedSpanId changes
  useEffect(() => {
    if (!state.selectedSpanId || !state.selectedTraceId) return;
    let cancelled = false;
    bridge
      .getSpanDetail(state.selectedTraceId, state.selectedSpanId)
      .then((detail) => {
        if (!cancelled) dispatch({ type: 'SET_SPAN_DETAIL', detail });
      })
      .catch((err) => {
        if (!cancelled) dispatch({ type: 'SPAN_DETAIL_ERROR', error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [state.selectedSpanId, state.selectedTraceId, dispatch]);

  // Global keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const isMeta = e.metaKey || e.ctrlKey;
      if (isMeta && e.key === 'o') {
        e.preventDefault();
        bridge.openFileDialog().then((filePath) => {
          if (!filePath) return;
          dispatch({ type: 'LOAD_START' });
          bridge
            .loadFile(filePath)
            .then(async (result) => {
              const fileName = filePath.split('/').pop() || filePath;
              // Create collection in DB
              const colResp = await bridge.createCollection({
                name: fileName,
                file_name: fileName,
                trace_ids: result.trace_ids,
                span_count: result.span_count,
                skipped_count: result.skipped_count,
              });
              dispatch({ type: 'LOAD_SUCCESS', collection: toCollection(colResp) });
              return bridge.listTraces();
            })
            .then((traces) => dispatch({ type: 'SET_TRACES', traces }))
            .catch((err) => dispatch({ type: 'LOAD_ERROR', error: err.message }));
        });
      }
      if (isMeta && e.key === '[') {
        e.preventDefault();
        if (state.selectedTraceId) {
          dispatch({ type: 'BACK_TO_TRACES' });
        }
      }
      if (e.key === 'Escape') {
        if (state.selectedSpanId) {
          dispatch({ type: 'CLEAR_SPAN' });
        } else if (state.selectedTraceId) {
          dispatch({ type: 'BACK_TO_TRACES' });
        }
      }
    },
    [state.selectedTraceId, state.selectedSpanId, dispatch]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const showDetail = !!state.selectedSpanId;

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      {/* Sidebar */}
      <ResizablePanel direction="horizontal" initialSize={300} minSize={260} maxSize={450} side="left">
        <Sidebar />
      </ResizablePanel>

      {/* Main area */}
      <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
        {state.selectedTraceId ? <WaterfallView /> : <EmptyMainArea />}
      </div>

      {/* Detail panel */}
      {showDetail && (
        <ResizablePanel direction="horizontal" initialSize={360} minSize={280} maxSize={600} side="right">
          <SpanDetail />
        </ResizablePanel>
      )}
    </div>
  );
};

export { toCollection };

export const App: React.FC = () => (
  <AppProvider>
    <AppInner />
  </AppProvider>
);
