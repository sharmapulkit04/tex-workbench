import { describe, it, expect } from 'vitest';
import { flattenTree, countErrors, findPathToSpan } from './flatten';
import { TreeNode } from '../types';

const sampleTree: TreeNode = {
  span_id: 'root',
  class_name: 'com.example.RootService',
  method_name: 'handle',
  status: 'OK',
  duration_nanos: 100_000_000,
  children: [
    {
      span_id: 'child-1',
      class_name: 'com.example.ChildA',
      method_name: 'doA',
      status: 'OK',
      duration_nanos: 30_000_000,
      children: [],
    },
    {
      span_id: 'child-2',
      class_name: 'com.example.ChildB',
      method_name: 'doB',
      status: 'ERROR',
      duration_nanos: 60_000_000,
      children: [
        {
          span_id: 'grandchild-1',
          class_name: 'com.example.GrandChild',
          method_name: 'doC',
          status: 'ERROR',
          duration_nanos: 50_000_000,
          children: [],
        },
      ],
    },
  ],
};

describe('flattenTree', () => {
  it('flattens all nodes when nothing collapsed', () => {
    const rows = flattenTree(sampleTree, 0, new Set(), 100_000_000);
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.spanId)).toEqual(['root', 'child-1', 'child-2', 'grandchild-1']);
  });

  it('respects depth', () => {
    const rows = flattenTree(sampleTree, 0, new Set(), 100_000_000);
    expect(rows[0].depth).toBe(0);
    expect(rows[1].depth).toBe(1);
    expect(rows[2].depth).toBe(1);
    expect(rows[3].depth).toBe(2);
  });

  it('collapses children when parent is collapsed', () => {
    const collapsed = new Set(['child-2']);
    const rows = flattenTree(sampleTree, 0, collapsed, 100_000_000);
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.spanId)).toEqual(['root', 'child-1', 'child-2']);
    expect(rows[2].isCollapsed).toBe(true);
  });

  it('calculates widthPercent', () => {
    const rows = flattenTree(sampleTree, 0, new Set(), 100_000_000);
    expect(rows[0].widthPercent).toBe(100);
    expect(rows[1].widthPercent).toBe(30);
    expect(rows[2].widthPercent).toBe(60);
  });
});

describe('countErrors', () => {
  it('counts error nodes recursively', () => {
    expect(countErrors(sampleTree)).toBe(2);
  });

  it('returns 0 for all-OK tree', () => {
    const okTree: TreeNode = { ...sampleTree, children: [sampleTree.children[0]] };
    expect(countErrors(okTree)).toBe(0);
  });
});

describe('findPathToSpan', () => {
  it('finds path to root', () => {
    const path = findPathToSpan(sampleTree, 'root');
    expect(path).toHaveLength(1);
    expect(path![0].span_id).toBe('root');
  });

  it('finds path to grandchild', () => {
    const path = findPathToSpan(sampleTree, 'grandchild-1');
    expect(path).toHaveLength(3);
    expect(path!.map((n) => n.span_id)).toEqual(['root', 'child-2', 'grandchild-1']);
  });

  it('returns null for non-existent span', () => {
    expect(findPathToSpan(sampleTree, 'nonexistent')).toBeNull();
  });
});
