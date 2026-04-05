import React, { useState } from 'react';
import { useAppState } from '../../context/AppContext';
import { SpanHeader } from './SpanHeader';
import { Breadcrumb } from './Breadcrumb';
import { ArgsTab } from './ArgsTab';
import { ReturnTab } from './ReturnTab';
import { ExceptionTab } from './ExceptionTab';
import { ChildrenList } from './ChildrenList';

type Tab = 'args' | 'return' | 'exception';

export const SpanDetail: React.FC = () => {
  const { spanDetail, spanDetailLoading, traceTree, selectedSpanId } = useAppState();
  const [activeTab, setActiveTab] = useState<Tab>('args');

  if (spanDetailLoading) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary)',
          fontSize: 12,
        }}
      >
        Loading span detail...
      </div>
    );
  }

  if (!spanDetail || !selectedSpanId) return null;

  const hasException = !!spanDetail.exception_type;
  const tabs: { key: Tab; label: string; show: boolean }[] = [
    { key: 'args', label: 'Arguments', show: true },
    { key: 'return', label: 'Return', show: true },
    { key: 'exception', label: 'Exception', show: hasException },
  ];

  // Auto-select exception tab when it exists
  const currentTab = activeTab === 'exception' && !hasException ? 'args' : activeTab;

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        background: 'var(--bg-primary)',
      }}
    >
      <SpanHeader detail={spanDetail} />

      {traceTree && selectedSpanId && (
        <Breadcrumb tree={traceTree} spanId={selectedSpanId} />
      )}

      {/* Tab bar */}
      <div
        style={{
          display: 'flex',
          borderBottom: '0.5px solid var(--border-subtle)',
          padding: '0 16px',
        }}
      >
        {tabs
          .filter((t) => t.show)
          .map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                padding: '8px 12px',
                fontSize: 11,
                fontWeight: currentTab === tab.key ? 600 : 400,
                color: currentTab === tab.key ? 'var(--accent-info)' : 'var(--text-secondary)',
                borderBottom: currentTab === tab.key
                  ? '2px solid var(--accent-info)'
                  : '2px solid transparent',
                marginBottom: -0.5,
                transition: 'all 0.15s',
              }}
            >
              {tab.label}
            </button>
          ))}
      </div>

      {/* Tab content */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {currentTab === 'args' && <ArgsTab detail={spanDetail} />}
        {currentTab === 'return' && <ReturnTab detail={spanDetail} />}
        {currentTab === 'exception' && hasException && <ExceptionTab detail={spanDetail} />}

        <ChildrenList children={spanDetail.children_summary} />
      </div>
    </div>
  );
};
