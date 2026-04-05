import React from 'react';
import { SpanDetailResponse } from '../../types';

interface ExceptionTabProps {
  detail: SpanDetailResponse;
}

export const ExceptionTab: React.FC<ExceptionTabProps> = ({ detail }) => {
  if (!detail.exception_type) {
    return null;
  }

  const stackLines = detail.exception_stack?.split('\n') || [];

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        style={{
          padding: '10px 12px',
          background: 'var(--status-error-bg)',
          border: `0.5px solid var(--status-error-border)`,
          borderRadius: 4,
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--status-error-text)',
            marginBottom: 4,
            wordBreak: 'break-all',
          }}
        >
          {detail.exception_type}
        </div>
        {detail.exception_message && (
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--status-error-text)',
              opacity: 0.85,
            }}
          >
            {detail.exception_message}
          </div>
        )}
      </div>

      {stackLines.length > 0 && (
        <div
          style={{
            padding: '8px 10px',
            background: 'var(--bg-secondary)',
            border: '0.5px solid var(--border-subtle)',
            borderRadius: 4,
            overflow: 'auto',
            maxHeight: 300,
          }}
        >
          <pre
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              lineHeight: '18px',
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
            }}
          >
            {stackLines.map((line, i) => {
              const isAppCode = line.includes('com.example.');
              return (
                <div
                  key={i}
                  style={{
                    color: isAppCode ? 'var(--text-primary)' : 'var(--text-tertiary)',
                  }}
                >
                  {line}
                </div>
              );
            })}
          </pre>
        </div>
      )}
    </div>
  );
};
