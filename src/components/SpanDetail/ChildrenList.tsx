import React from 'react';
import { SpanRef } from '../../types';
import { shortClassName, formatDuration } from '../../utils/format';
import { useAppDispatch } from '../../context/AppContext';

interface ChildrenListProps {
  children: SpanRef[];
}

const statusDotColors: Record<string, string> = {
  OK: 'var(--status-ok-text)',
  ERROR: 'var(--status-error-text)',
  INCOMPLETE: 'var(--status-incomplete-text)',
};

export const ChildrenList: React.FC<ChildrenListProps> = ({ children }) => {
  const dispatch = useAppDispatch();

  if (children.length === 0) return null;

  return (
    <div style={{ padding: '8px 16px 16px' }}>
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--text-tertiary)',
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          marginBottom: 6,
        }}
      >
        Direct children
      </div>
      {children.map((child) => (
        <div
          key={child.span_id}
          onClick={() => dispatch({ type: 'SELECT_SPAN', spanId: child.span_id })}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 8px',
            cursor: 'pointer',
            borderRadius: 3,
            fontSize: 12,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-secondary)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: statusDotColors[child.status] || statusDotColors.OK,
              flexShrink: 0,
            }}
          />
          <span
            style={{
              flex: 1,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {shortClassName(child.class_name)}.{child.method_name}
          </span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10,
              color: 'var(--text-secondary)',
              flexShrink: 0,
            }}
          >
            {formatDuration(child.duration_nanos)}
          </span>
          <span
            style={{
              fontSize: 10,
              color: statusDotColors[child.status] || 'var(--text-secondary)',
              flexShrink: 0,
            }}
          >
            {child.status}
          </span>
        </div>
      ))}
    </div>
  );
};
