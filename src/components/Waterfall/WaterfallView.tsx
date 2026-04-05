import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import { FixedSizeList as List } from 'react-window';
import { useAppState, useAppDispatch } from '../../context/AppContext';
import { bridge } from '../../bridge';
import { flattenTree } from '../../utils/flatten';
import { WaterfallHeader } from './WaterfallHeader';
import { SpanRow } from './SpanRow';

export const WaterfallView: React.FC = () => {
  const { traceTree, traceTreeLoading, traceTreeError, selectedSpanId, selectedTraceId, traces } = useAppState();

  const traceSummary = useMemo(
    () => traces.find((t) => t.trace_id === selectedTraceId) || null,
    [traces, selectedTraceId]
  );
  const dispatch = useAppDispatch();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<List>(null);
  const [containerHeight, setContainerHeight] = useState(500);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(([entry]) => {
      setContainerHeight(entry.contentRect.height);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Reset collapsed when tree changes
  useEffect(() => {
    setCollapsed(new Set());
    setFocusedIndex(-1);
  }, [traceTree]);

  const rows = useMemo(() => {
    if (!traceTree?.root) return [];
    return flattenTree(traceTree.root, 0, collapsed, traceTree.duration_nanos);
  }, [traceTree, collapsed]);

  const toggleCollapse = useCallback((spanId: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(spanId)) next.delete(spanId);
      else next.add(spanId);
      return next;
    });
  }, []);

  const selectSpan = useCallback(
    (spanId: string) => {
      dispatch({ type: 'SELECT_SPAN', spanId });
    },
    [dispatch]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (rows.length === 0) return;
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setFocusedIndex((i) => Math.min(i + 1, rows.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedIndex((i) => Math.max(i - 1, 0));
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (focusedIndex >= 0 && rows[focusedIndex]?.hasChildren && rows[focusedIndex]?.isCollapsed) {
            toggleCollapse(rows[focusedIndex].spanId);
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (focusedIndex >= 0 && rows[focusedIndex]?.hasChildren && !rows[focusedIndex]?.isCollapsed) {
            toggleCollapse(rows[focusedIndex].spanId);
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (focusedIndex >= 0 && focusedIndex < rows.length) {
            selectSpan(rows[focusedIndex].spanId);
          }
          break;
        case 'Escape':
          e.preventDefault();
          if (selectedSpanId) {
            dispatch({ type: 'CLEAR_SPAN' });
          } else {
            dispatch({ type: 'BACK_TO_TRACES' });
          }
          break;
      }
    },
    [rows, focusedIndex, selectedSpanId, toggleCollapse, selectSpan, dispatch]
  );

  useEffect(() => {
    if (focusedIndex >= 0 && listRef.current) {
      listRef.current.scrollToItem(focusedIndex, 'smart');
    }
  }, [focusedIndex]);

  if (traceTreeLoading) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary)',
        }}
      >
        Loading trace...
      </div>
    );
  }

  if (traceTreeError) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            padding: '8px 12px',
            background: 'var(--status-error-bg)',
            border: '0.5px solid var(--status-error-border)',
            borderRadius: 4,
            fontSize: 12,
            color: 'var(--status-error-text)',
            fontFamily: 'var(--font-mono)',
            maxWidth: 400,
            textAlign: 'center',
          }}
        >
          {traceTreeError}
        </div>
        <button
          onClick={() => {
            if (selectedTraceId) {
              dispatch({ type: 'RETRY_TRACE_TREE' });
              bridge
                .getTraceTree(selectedTraceId)
                .then((tree) => dispatch({ type: 'SET_TRACE_TREE', tree }))
                .catch((err) => dispatch({ type: 'TRACE_TREE_ERROR', error: err.message }));
            }
          }}
          style={{
            padding: '6px 16px',
            fontSize: 12,
            color: 'var(--accent-info)',
            background: 'var(--accent-info-bg)',
            borderRadius: 4,
            cursor: 'pointer',
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!traceTree) return null;

  return (
    <div
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <WaterfallHeader tree={traceTree} spanCount={rows.length} traceSummary={traceSummary} />

      <div ref={containerRef} style={{ flex: 1 }}>
        <List
          ref={listRef}
          height={containerHeight}
          itemCount={rows.length}
          itemSize={28}
          width="100%"
        >
          {({ index, style }) => {
            const row = rows[index];
            return (
              <SpanRow
                key={row.spanId}
                row={row}
                isSelected={row.spanId === selectedSpanId}
                isFocused={index === focusedIndex}
                traceDuration={traceTree.duration_nanos}
                onClick={() => selectSpan(row.spanId)}
                onToggle={() => toggleCollapse(row.spanId)}
                style={style}
              />
            );
          }}
        </List>
      </div>
    </div>
  );
};
