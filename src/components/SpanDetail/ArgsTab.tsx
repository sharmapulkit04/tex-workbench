import React from 'react';
import { SpanDetailResponse } from '../../types';
import { JsonTreeViewer } from '../shared/JsonTreeViewer';

interface ArgsTabProps {
  detail: SpanDetailResponse;
}

export const ArgsTab: React.FC<ArgsTabProps> = ({ detail }) => {
  if (detail.param_names.length === 0 && detail.args.length === 0) {
    return (
      <div style={{ padding: 16, color: 'var(--text-tertiary)', fontSize: 12, fontStyle: 'italic' }}>
        No arguments.
      </div>
    );
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
      {detail.args.map((arg, i) => {
        const name = detail.param_names[i] || `arg${i}`;
        const type = detail.param_types[i] || '';
        const shortType = type.split('.').pop() || type;

        return (
          <div key={i}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  color: 'var(--accent-info)',
                  fontWeight: 500,
                }}
              >
                {name}
              </span>
              {shortType && (
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10,
                    color: 'var(--text-tertiary)',
                  }}
                >
                  {shortType}
                </span>
              )}
            </div>
            <div
              style={{
                padding: '6px 8px',
                background: 'var(--bg-secondary)',
                borderRadius: 4,
                border: '0.5px solid var(--border-subtle)',
                overflow: 'auto',
                maxHeight: 200,
              }}
            >
              {arg === null ? (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>
                  null
                </span>
              ) : typeof arg === 'object' ? (
                <JsonTreeViewer data={arg} defaultExpanded={true} />
              ) : typeof arg === 'string' ? (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--status-ok-text)' }}>
                  "{arg}"
                </span>
              ) : typeof arg === 'number' ? (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-info)' }}>
                  {arg}
                </span>
              ) : typeof arg === 'boolean' ? (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#8b5cf6' }}>
                  {String(arg)}
                </span>
              ) : (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{String(arg)}</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
