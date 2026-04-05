import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import { TraceSummary } from '../../types';
import { shortClassName, formatDuration } from '../../utils/format';

interface SidebarTraceRowProps {
  trace: TraceSummary;
  isSelected: boolean;
  onClick: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
  indented?: boolean;
  disableDrag?: boolean;
}

const statusDotColors: Record<string, string> = {
  OK: 'var(--status-ok-text)',
  ERROR: 'var(--status-error-text)',
  INCOMPLETE: 'var(--status-incomplete-text)',
};

export const SidebarTraceRow: React.FC<SidebarTraceRowProps> = ({
  trace,
  isSelected,
  onClick,
  onContextMenu,
  style,
  indented,
  disableDrag,
}) => {
  const dotColor = statusDotColors[trace.status] || statusDotColors.OK;

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `drag-trace-${trace.trace_id}`,
    data: { traceId: trace.trace_id },
    disabled: disableDrag,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={{
        ...style,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: `4px 12px 4px ${indented ? 24 : 10}px`,
        cursor: isDragging ? 'grabbing' : 'pointer',
        background: isSelected ? 'var(--accent-info-bg)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--accent-info)' : '2px solid transparent',
        overflow: 'hidden',
        opacity: isDragging ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!isSelected && !isDragging) e.currentTarget.style.background = 'var(--bg-tertiary)';
      }}
      onMouseLeave={(e) => {
        if (!isSelected) e.currentTarget.style.background = 'transparent';
      }}
    >
      {/* Line 1: status dot + method name */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflow: 'hidden',
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: dotColor,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {shortClassName(trace.root_class)}.{trace.root_method}()
        </span>
      </div>

      {/* Line 2: metadata + tag chips */}
      <div
        style={{
          paddingLeft: 12,
          fontSize: 10,
          color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-sans)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          marginTop: 1,
        }}
      >
        {trace.status} · {trace.span_count} spans · {formatDuration(trace.duration_nanos)}
        {trace.tags && Object.keys(trace.tags).length > 0 && (() => {
          const entries = Object.entries(trace.tags!);
          const shown = entries.slice(0, 2);
          const remaining = entries.length - shown.length;
          return (
            <>
              {shown.map(([key, values]) => {
                const val = values[0];
                const truncated = val.length > 16 ? val.substring(0, 16) + '...' : val;
                return (
                  <span key={key} style={{ fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                    {' · '}{key}: {truncated}
                  </span>
                );
              })}
              {remaining > 0 && (
                <span style={{ fontSize: 10 }}> +{remaining}</span>
              )}
            </>
          );
        })()}
      </div>
    </div>
  );
};
