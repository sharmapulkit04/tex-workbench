import React from 'react';
import { useAppState, useAppDispatch } from '../../context/AppContext';
import { bridge } from '../../bridge';
import { toCollection } from '../App';

export const UploadZone: React.FC = () => {
  const state = useAppState();
  const dispatch = useAppDispatch();

  const handleOpen = async () => {
    try {
      const filePath = await bridge.openFileDialog();
      if (!filePath) return;
      dispatch({ type: 'LOAD_START' });
      const result = await bridge.loadFile(filePath);
      const fileName = filePath.split('/').pop() || filePath;
      // Create collection in DB
      const colResp = await bridge.createCollection({
        name: fileName,
        file_name: fileName,
        trace_ids: result.trace_ids,
        span_count: result.span_count,
        skipped_count: result.skipped_count,
      });
      dispatch({ type: 'LOAD_SUCCESS', collection: toCollection(colResp) });
      const traces = await bridge.listTraces();
      dispatch({ type: 'SET_TRACES', traces });
    } catch (err: any) {
      dispatch({ type: 'LOAD_ERROR', error: err.message || 'Failed to load file' });
    }
  };

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <button
        onClick={handleOpen}
        disabled={state.isLoading}
        style={{
          padding: '8px 16px',
          background: 'var(--accent-info)',
          color: '#fff',
          borderRadius: 6,
          fontSize: 13,
          fontWeight: 500,
          fontFamily: 'var(--font-sans)',
          opacity: state.isLoading ? 0.6 : 1,
          transition: 'opacity 0.15s',
        }}
      >
        {state.isLoading ? 'Loading...' : 'Open log file'}
      </button>

      {state.isLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Loading file...</span>
          <div
            style={{
              height: 3,
              background: 'var(--border-subtle)',
              borderRadius: 1.5,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: '60%',
                height: '100%',
                background: 'var(--accent-info)',
                borderRadius: 1.5,
                animation: 'indeterminate 1.5s ease-in-out infinite',
              }}
            />
          </div>
          <style>{`
            @keyframes indeterminate {
              0% { transform: translateX(-100%); }
              100% { transform: translateX(200%); }
            }
          `}</style>
        </div>
      )}

      {state.loadError && (
        <div
          style={{
            padding: 8,
            background: 'var(--status-error-bg)',
            border: `0.5px solid var(--status-error-border)`,
            borderRadius: 4,
            fontSize: 11,
            color: 'var(--status-error-text)',
          }}
        >
          {state.loadError}
          <button
            onClick={handleOpen}
            style={{
              display: 'block',
              marginTop: 6,
              fontSize: 11,
              color: 'var(--status-error-text)',
              textDecoration: 'underline',
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  );
};
