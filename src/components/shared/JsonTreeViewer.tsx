import React, { useState } from 'react';

interface JsonTreeViewerProps {
  data: any;
  defaultExpanded?: boolean;
}

export const JsonTreeViewer: React.FC<JsonTreeViewerProps> = ({
  data,
  defaultExpanded = true,
}) => {
  const parsed = typeof data === 'string' ? tryParse(data) : data;
  return <JsonNode value={parsed} depth={0} defaultExpanded={defaultExpanded} />;
};

function tryParse(str: string): any {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}

interface JsonNodeProps {
  value: any;
  depth: number;
  keyName?: string;
  defaultExpanded: boolean;
}

const JsonNode: React.FC<JsonNodeProps> = ({ value, depth, keyName, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(depth === 0 ? defaultExpanded : false);

  if (value === null) {
    return (
      <Line depth={depth} keyName={keyName}>
        <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic' }}>null</span>
      </Line>
    );
  }

  if (value === undefined) {
    return (
      <Line depth={depth} keyName={keyName}>
        <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic' }}>undefined</span>
      </Line>
    );
  }

  if (typeof value === 'boolean') {
    return (
      <Line depth={depth} keyName={keyName}>
        <span style={{ color: '#8b5cf6' }}>{String(value)}</span>
      </Line>
    );
  }

  if (typeof value === 'number') {
    return (
      <Line depth={depth} keyName={keyName}>
        <span style={{ color: 'var(--accent-info)' }}>{value}</span>
      </Line>
    );
  }

  if (typeof value === 'string') {
    if (value === 'void') {
      return (
        <Line depth={depth} keyName={keyName}>
          <span style={{ color: 'var(--text-tertiary)', fontStyle: 'italic' }}>void</span>
        </Line>
      );
    }
    const display = value.length > 200 ? value.substring(0, 200) + `... (${value.length} chars)` : value;
    return (
      <Line depth={depth} keyName={keyName}>
        <span style={{ color: 'var(--status-ok-text)' }}>"{display}"</span>
      </Line>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <Line depth={depth} keyName={keyName}>
          <span style={{ color: 'var(--text-tertiary)' }}>[]</span>
        </Line>
      );
    }
    return (
      <div>
        <Line depth={depth} keyName={keyName}>
          <Toggle expanded={expanded} onClick={() => setExpanded(!expanded)} />
          <span style={{ color: 'var(--text-secondary)' }}>
            Array({value.length})
          </span>
        </Line>
        {expanded &&
          value.map((item, i) => (
            <JsonNode
              key={i}
              value={item}
              depth={depth + 1}
              keyName={String(i)}
              defaultExpanded={false}
            />
          ))}
      </div>
    );
  }

  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      return (
        <Line depth={depth} keyName={keyName}>
          <span style={{ color: 'var(--text-tertiary)' }}>{'{}'}</span>
        </Line>
      );
    }
    return (
      <div>
        <Line depth={depth} keyName={keyName}>
          <Toggle expanded={expanded} onClick={() => setExpanded(!expanded)} />
          <span style={{ color: 'var(--text-secondary)' }}>
            Object({keys.length})
          </span>
        </Line>
        {expanded &&
          keys.map((k) => (
            <JsonNode
              key={k}
              value={value[k]}
              depth={depth + 1}
              keyName={k}
              defaultExpanded={false}
            />
          ))}
      </div>
    );
  }

  return (
    <Line depth={depth} keyName={keyName}>
      <span>{String(value)}</span>
    </Line>
  );
};

const Toggle: React.FC<{ expanded: boolean; onClick: () => void }> = ({
  expanded,
  onClick,
}) => (
  <span
    onClick={onClick}
    style={{
      cursor: 'pointer',
      userSelect: 'none',
      marginRight: 4,
      fontSize: 10,
      color: 'var(--text-tertiary)',
    }}
  >
    {expanded ? '▼' : '▶'}
  </span>
);

const Line: React.FC<{
  depth: number;
  keyName?: string;
  children: React.ReactNode;
}> = ({ depth, keyName, children }) => (
  <div
    style={{
      paddingLeft: depth * 16,
      fontFamily: 'var(--font-mono)',
      fontSize: 12,
      lineHeight: '20px',
      whiteSpace: 'nowrap',
      display: 'flex',
      alignItems: 'center',
      gap: 4,
    }}
  >
    {keyName !== undefined && (
      <span style={{ color: 'var(--accent-info)' }}>{keyName}: </span>
    )}
    {children}
  </div>
);
