import React from 'react';
import { FlatSpanRow } from '../../types';
import { DurationBar } from '../shared/DurationBar';
import { shortClassName, formatDuration } from '../../utils/format';

interface SpanRowProps {
  row: FlatSpanRow;
  isSelected: boolean;
  isFocused: boolean;
  traceDuration: number | null;
  onClick: () => void;
  onToggle: () => void;
  style: React.CSSProperties;
}

const statusDotColors: Record<string, string> = {
  OK: 'var(--status-ok-text)',
  ERROR: 'var(--status-error-text)',
  INCOMPLETE: 'var(--status-incomplete-text)',
};

export const SpanRow: React.FC<SpanRowProps> = ({
  row,
  isSelected,
  isFocused,
  traceDuration,
  onClick,
  onToggle,
  style,
}) => {
  const percent = traceDuration && row.durationNanos
    ? (row.durationNanos / traceDuration) * 100
    : 0;

  const dotColor = statusDotColors[row.status] || statusDotColors.OK;

  return (
    <div
      onClick={onClick}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        paddingLeft: 8 + row.depth * 20,
        paddingRight: 12,
        cursor: 'pointer',
        background: isSelected
          ? 'var(--accent-info-bg)'
          : isFocused
          ? 'var(--bg-secondary)'
          : 'transparent',
        borderLeft: isSelected ? '2px solid var(--accent-info)' : '2px solid transparent',
        fontSize: 12,
        userSelect: 'none',
      }}
      onMouseEnter={(e) => {
        if (!isSelected) e.currentTarget.style.background = 'var(--bg-secondary)';
      }}
      onMouseLeave={(e) => {
        if (!isSelected && !isFocused) e.currentTarget.style.background = 'transparent';
      }}
    >
      {/* Toggle */}
      <span
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        style={{
          width: 14,
          textAlign: 'center',
          fontSize: 9,
          color: row.hasChildren ? 'var(--text-secondary)' : 'transparent',
          cursor: row.hasChildren ? 'pointer' : 'default',
          flexShrink: 0,
        }}
      >
        {row.hasChildren ? (row.isCollapsed ? '▶' : '▼') : '·'}
      </span>

      {/* Status dot */}
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: dotColor,
          flexShrink: 0,
        }}
      />

      {/* Method signature */}
      <span
        style={{
          flex: 1,
          fontFamily: 'var(--font-mono)',
          fontSize: 12,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {shortClassName(row.className)}.{row.methodName}()
      </span>

      {/* Duration bar */}
      <div style={{ width: 80, flexShrink: 0 }}>
        <DurationBar percent={percent} status={row.status} />
      </div>

      {/* Duration text */}
      <span
        style={{
          width: 70,
          flexShrink: 0,
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          textAlign: 'right',
          color: 'var(--text-secondary)',
        }}
      >
        {formatDuration(row.durationNanos)}
      </span>

      {/* Percentage */}
      {percent >= 5 && (
        <span
          style={{
            fontSize: 10,
            fontFamily: 'var(--font-mono)',
            padding: '1px 4px',
            borderRadius: 2,
            background: percent > 50 ? 'var(--status-incomplete-bg)' : 'var(--bg-tertiary)',
            color: percent > 50 ? 'var(--status-incomplete-text)' : 'var(--text-secondary)',
            flexShrink: 0,
          }}
        >
          {percent.toFixed(0)}%
        </span>
      )}
    </div>
  );
};
