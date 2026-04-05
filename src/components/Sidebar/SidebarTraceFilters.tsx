import React, { useState, useEffect, useRef } from 'react';
import { DomainKeyResponse } from '../../types';

interface SidebarTraceFiltersProps {
  onSearchChange: (query: string) => void;
  activeStatuses: Set<string>;
  onStatusToggle: (status: string) => void;
  groupByKey: string | null;
  domainKeys: DomainKeyResponse[];
  onGroupByChange: (key: string | null) => void;
}

const statuses = ['ALL', 'OK', 'ERR', 'INC'] as const;
const statusLabelsToValues: Record<string, string> = {
  ALL: 'ALL',
  OK: 'OK',
  ERR: 'ERROR',
  INC: 'INCOMPLETE',
};

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  ALL: { bg: 'var(--accent-info-bg)', text: 'var(--accent-info)', border: 'var(--accent-info)' },
  OK: { bg: 'var(--status-ok-bg)', text: 'var(--status-ok-text)', border: 'var(--status-ok-border)' },
  ERR: { bg: 'var(--status-error-bg)', text: 'var(--status-error-text)', border: 'var(--status-error-border)' },
  INC: { bg: 'var(--status-incomplete-bg)', text: 'var(--status-incomplete-text)', border: 'var(--status-incomplete-border)' },
};

export const SidebarTraceFilters: React.FC<SidebarTraceFiltersProps> = ({
  onSearchChange,
  activeStatuses,
  onStatusToggle,
  groupByKey,
  domainKeys,
  onGroupByChange,
}) => {
  const [inputValue, setInputValue] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => onSearchChange(inputValue), 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [inputValue, onSearchChange]);

  const isAllActive = activeStatuses.size === 0;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: '8px 12px',
        borderBottom: '0.5px solid var(--border-subtle)',
      }}
    >
      <input
        type="text"
        placeholder="Search traces..."
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        style={{
          width: '100%',
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          padding: '4px 8px',
          boxSizing: 'border-box',
        }}
      />
      <div style={{ display: 'flex', gap: 3 }}>
        {statuses.map((s) => {
          const statusValue = statusLabelsToValues[s];
          const isActive = s === 'ALL' ? isAllActive : activeStatuses.has(statusValue);
          const colors = statusColors[s];
          return (
            <button
              key={s}
              onClick={() => onStatusToggle(statusValue)}
              style={{
                flex: 1,
                padding: '2px 0',
                borderRadius: 3,
                fontSize: 9,
                fontWeight: 600,
                border: `0.5px solid ${isActive ? colors.border : 'var(--border-subtle)'}`,
                background: isActive ? colors.bg : 'transparent',
                color: isActive ? colors.text : 'var(--text-tertiary)',
                transition: 'all 0.15s',
                cursor: 'pointer',
              }}
            >
              {s}
            </button>
          );
        })}
      </div>
      {domainKeys.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-sans)',
              flexShrink: 0,
            }}
          >
            Group by
          </span>
          <select
            value={groupByKey || ''}
            onChange={(e) => onGroupByChange(e.target.value || null)}
            style={{
              flex: 1,
              fontSize: 11,
              fontFamily: 'var(--font-mono)',
              padding: '3px 6px',
              borderRadius: 3,
              border: '0.5px solid var(--border-medium)',
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <option value="">Collections</option>
            {domainKeys.map((dk) => (
              <option key={dk.key_name} value={dk.key_name}>
                {dk.key_name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
