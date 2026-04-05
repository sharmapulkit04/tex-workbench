import React, { useState } from 'react';

interface TagGroupHeaderRowProps {
  keyName: string;
  value: string;
  traceCount: number;
  isCollapsed: boolean;
  onToggle: () => void;
  style: React.CSSProperties;
}

const UNGROUPED_KEY = '__ungrouped__';

export const TagGroupHeaderRow: React.FC<TagGroupHeaderRowProps> = ({
  keyName,
  value,
  traceCount,
  isCollapsed,
  onToggle,
  style,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const isUngrouped = value === UNGROUPED_KEY;

  return (
    <div
      onClick={onToggle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'center',
        padding: '0 10px',
        cursor: 'pointer',
        background: isHovered ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
        borderBottom: '0.5px solid var(--border-subtle)',
        borderLeft: '2px solid var(--accent-info)',
        gap: 4,
        userSelect: 'none',
      }}
    >
      {/* Chevron */}
      <span
        style={{
          fontSize: 10,
          color: 'var(--text-tertiary)',
          width: 14,
          flexShrink: 0,
          textAlign: 'center',
        }}
      >
        {isCollapsed ? '\u25B6' : '\u25BC'}
      </span>

      {/* Value */}
      <span
        style={{
          flex: 1,
          minWidth: 0,
          fontFamily: isUngrouped ? 'var(--font-sans)' : 'var(--font-mono)',
          fontSize: 12,
          fontWeight: 500,
          color: isUngrouped ? 'var(--text-tertiary)' : 'var(--text-primary)',
          fontStyle: isUngrouped ? 'italic' : 'normal',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
        title={isUngrouped ? `No ${keyName}` : value}
      >
        {isUngrouped ? `No ${keyName}` : value}
      </span>

      {/* Trace count */}
      <span
        style={{
          fontSize: 11,
          color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-sans)',
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        {traceCount}
      </span>
    </div>
  );
};

export { UNGROUPED_KEY };
