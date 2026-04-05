import React from 'react';

interface DurationBarProps {
  percent: number;
  status: string;
}

const statusColors: Record<string, string> = {
  OK: 'var(--status-ok-text)',
  ERROR: 'var(--status-error-text)',
  INCOMPLETE: 'var(--status-incomplete-text)',
};

export const DurationBar: React.FC<DurationBarProps> = ({ percent, status }) => {
  const color = statusColors[status] || statusColors.OK;
  const clampedPercent = Math.min(Math.max(percent, 0), 100);

  return (
    <div
      style={{
        width: '100%',
        height: 3,
        borderRadius: 1.5,
        background: 'var(--border-subtle)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: `${clampedPercent}%`,
          height: '100%',
          borderRadius: 1.5,
          background: color,
          minWidth: clampedPercent > 0 ? 2 : 0,
        }}
      />
    </div>
  );
};
