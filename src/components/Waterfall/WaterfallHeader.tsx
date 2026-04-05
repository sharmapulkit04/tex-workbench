import React from 'react';
import { TraceTree, TraceSummary } from '../../types';
import { StatusBadge } from '../shared/StatusBadge';
import { shortClassName, shortTraceId, formatDuration } from '../../utils/format';
import { useAppDispatch } from '../../context/AppContext';

interface WaterfallHeaderProps {
  tree: TraceTree;
  spanCount: number;
  traceSummary?: TraceSummary | null;
}

export const WaterfallHeader: React.FC<WaterfallHeaderProps> = ({ tree, spanCount, traceSummary }) => {
  const dispatch = useAppDispatch();

  const rootName = tree.root
    ? `${shortClassName(tree.root.class_name)}.${tree.root.method_name}()`
    : 'Unknown';

  const tags = traceSummary?.tags;
  const hasTagEntries = tags && Object.keys(tags).length > 0;

  return (
    <div
      style={{
        padding: '8px 12px',
        borderBottom: '0.5px solid var(--border-medium)',
        background: 'var(--bg-secondary)',
      }}
    >
      {/* Line 1: method name, status, duration, span count, close button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 13,
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {rootName}
        </span>

        <StatusBadge status={tree.status} size="small" />

        <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
          {formatDuration(tree.duration_nanos)}
        </span>

        <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
          {spanCount} spans
        </span>

        <div style={{ flex: 1 }} />

        <button
          onClick={() => dispatch({ type: 'BACK_TO_TRACES' })}
          style={{
            fontSize: 14,
            color: 'var(--text-tertiary)',
            cursor: 'pointer',
            padding: '2px 6px',
            borderRadius: 4,
            lineHeight: 1,
            flexShrink: 0,
          }}
          title="Close trace"
          onMouseEnter={(e) => {
            e.currentTarget.style.color = 'var(--text-primary)';
            e.currentTarget.style.background = 'var(--bg-tertiary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--text-tertiary)';
            e.currentTarget.style.background = 'transparent';
          }}
        >
          ×
        </button>
      </div>

      {/* Line 2: trace ID + thread */}
      <div
        style={{
          marginTop: 4,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          fontSize: 11,
          color: 'var(--text-secondary)',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <span title={tree.trace_id}>trace: {shortTraceId(tree.trace_id)}</span>
        {traceSummary?.thread_name && <span>thread: {traceSummary.thread_name}</span>}
      </div>

      {/* Line 3: domain key tags */}
      {hasTagEntries && (
        <div
          style={{
            marginTop: 6,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 5,
          }}
        >
          {Object.entries(tags!).map(([key, values]) =>
            values.map((val) => (
              <span
                key={`${key}-${val}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '2px 8px',
                  borderRadius: 3,
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  background: 'var(--accent-info-bg)',
                  color: 'var(--accent-info)',
                  border: '0.5px solid var(--border-subtle)',
                }}
              >
                <span style={{ color: 'var(--text-secondary)' }}>{key}:</span> {val}
              </span>
            ))
          )}
        </div>
      )}
    </div>
  );
};
