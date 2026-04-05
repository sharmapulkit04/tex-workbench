import React from 'react';
import { TraceTree } from '../../types';
import { findPathToSpan } from '../../utils/flatten';
import { shortClassName } from '../../utils/format';
import { useAppDispatch } from '../../context/AppContext';

interface BreadcrumbProps {
  tree: TraceTree;
  spanId: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ tree, spanId }) => {
  const dispatch = useAppDispatch();

  if (!tree.root) return null;
  const path = findPathToSpan(tree.root, spanId);
  if (!path) return null;

  return (
    <div
      style={{
        padding: '6px 16px',
        borderBottom: '0.5px solid var(--border-subtle)',
        fontSize: 11,
        fontFamily: 'var(--font-mono)',
        color: 'var(--text-secondary)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 2,
      }}
    >
      {path.map((node, i) => (
        <React.Fragment key={node.span_id}>
          {i > 0 && <span style={{ color: 'var(--text-tertiary)', margin: '0 2px' }}>›</span>}
          <span
            onClick={() => dispatch({ type: 'SELECT_SPAN', spanId: node.span_id })}
            style={{
              cursor: 'pointer',
              color: node.span_id === spanId ? 'var(--text-primary)' : 'var(--accent-info)',
              fontWeight: node.span_id === spanId ? 600 : 400,
            }}
          >
            {shortClassName(node.class_name)}.{node.method_name}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};
