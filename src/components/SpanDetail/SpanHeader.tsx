import React from 'react';
import { SpanDetailResponse } from '../../types';
import { StatusBadge } from '../shared/StatusBadge';
import { shortClassName, shortTraceId, formatDuration } from '../../utils/format';
import { useAppDispatch } from '../../context/AppContext';

interface SpanHeaderProps {
  detail: SpanDetailResponse;
}

export const SpanHeader: React.FC<SpanHeaderProps> = ({ detail }) => {
  const dispatch = useAppDispatch();

  return (
    <div style={{ padding: '12px 16px', borderBottom: '0.5px solid var(--border-subtle)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 14,
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {shortClassName(detail.class_name)}.{detail.method_name}
            </span>
            <StatusBadge status={detail.status} />
          </div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-tertiary)',
              marginBottom: 6,
              wordBreak: 'break-all',
            }}
          >
            {detail.class_name}
          </div>
          <div
            style={{
              fontSize: 11,
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-mono)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '4px 12px',
            }}
          >
            <span title={detail.trace_id}>trace: {shortTraceId(detail.trace_id)}</span>
            <span>span: {detail.span_id}</span>
            <span>depth: {detail.depth}</span>
            <span>thread: {detail.thread_name}</span>
            <span>{formatDuration(detail.duration_nanos)}</span>
          </div>
        </div>
        <button
          onClick={() => dispatch({ type: 'CLEAR_SPAN' })}
          style={{
            fontSize: 16,
            color: 'var(--text-tertiary)',
            padding: '0 4px',
            lineHeight: 1,
          }}
          title="Close"
        >
          ×
        </button>
      </div>

      {detail.truncated && (
        <div
          style={{
            marginTop: 8,
            padding: '4px 8px',
            background: 'var(--status-incomplete-bg)',
            border: `0.5px solid var(--status-incomplete-border)`,
            borderRadius: 3,
            fontSize: 11,
            color: 'var(--status-incomplete-text)',
          }}
        >
          Truncated — data may be incomplete.
        </div>
      )}
    </div>
  );
};
