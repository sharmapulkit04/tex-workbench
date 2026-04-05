import React from 'react';
import { SpanDetailResponse } from '../../types';
import { JsonTreeViewer } from '../shared/JsonTreeViewer';

interface ReturnTabProps {
  detail: SpanDetailResponse;
}

export const ReturnTab: React.FC<ReturnTabProps> = ({ detail }) => {
  const { return_value, status } = detail;

  if (return_value === null && status === 'INCOMPLETE') {
    return (
      <div style={{ padding: 16, color: 'var(--text-tertiary)', fontSize: 12, fontStyle: 'italic' }}>
        Method has not returned yet.
      </div>
    );
  }

  if (return_value === null && status === 'ERROR') {
    return (
      <div style={{ padding: 16, color: 'var(--text-tertiary)', fontSize: 12, fontStyle: 'italic' }}>
        No return value — threw exception.
      </div>
    );
  }

  if (return_value === null) {
    return (
      <div style={{ padding: 16, color: 'var(--text-tertiary)', fontSize: 12, fontStyle: 'italic' }}>
        null
      </div>
    );
  }

  if (return_value === '"void"' || return_value === 'void') {
    return (
      <div style={{ padding: 16, color: 'var(--text-tertiary)', fontSize: 12, fontStyle: 'italic' }}>
        void
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 12,
      }}
    >
      <div
        style={{
          padding: '8px 10px',
          background: 'var(--bg-secondary)',
          borderRadius: 4,
          border: '0.5px solid var(--border-subtle)',
          overflow: 'auto',
          maxHeight: 300,
        }}
      >
        <JsonTreeViewer data={return_value} defaultExpanded={true} />
      </div>
    </div>
  );
};
