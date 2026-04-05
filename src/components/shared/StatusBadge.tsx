import React from 'react';

interface StatusBadgeProps {
  status: string;
  size?: 'default' | 'small';
}

const statusStyles: Record<string, { bg: string; text: string; border: string }> = {
  OK: { bg: 'var(--status-ok-bg)', text: 'var(--status-ok-text)', border: 'var(--status-ok-border)' },
  ERROR: { bg: 'var(--status-error-bg)', text: 'var(--status-error-text)', border: 'var(--status-error-border)' },
  INCOMPLETE: { bg: 'var(--status-incomplete-bg)', text: 'var(--status-incomplete-text)', border: 'var(--status-incomplete-border)' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'default' }) => {
  const s = statusStyles[status] || statusStyles.OK;
  const isSmall = size === 'small';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isSmall ? 3 : 4,
        padding: isSmall ? '1px 5px' : '2px 8px',
        borderRadius: 3,
        border: `0.5px solid ${s.border}`,
        background: s.bg,
        color: s.text,
        fontSize: isSmall ? 10 : 11,
        fontWeight: 600,
        fontFamily: 'var(--font-sans)',
        lineHeight: 1,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: isSmall ? 5 : 6,
          height: isSmall ? 5 : 6,
          borderRadius: '50%',
          background: s.text,
          flexShrink: 0,
        }}
      />
      {status}
    </span>
  );
};
