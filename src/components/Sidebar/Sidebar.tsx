import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { VariableSizeList as List } from 'react-window';
import { DndContext, DragEndEvent, DragOverlay, MouseSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useAppState, useAppDispatch } from '../../context/AppContext';
import { UploadZone } from './UploadZone';
import { SidebarTraceFilters } from './SidebarTraceFilters';
import { SidebarTraceRow } from './SidebarTraceRow';
import { CollectionHeaderRow } from './CollectionHeaderRow';
import { TagGroupHeaderRow, UNGROUPED_KEY } from './TagGroupHeaderRow';
import { DomainKeyConfig } from './DomainKeyConfig';
import { ContextMenu, ContextMenuItem } from '../shared/ContextMenu';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { shortClassName, formatDuration } from '../../utils/format';
import { bridge } from '../../bridge';
import { toCollection } from '../App';
import { TraceSummary, Collection } from '../../types';

type SortField = 'status' | 'root_method' | 'duration_nanos';
type SortDir = 'asc' | 'desc';

type SidebarRow =
  | { type: 'collection'; collection: Collection; matchingCount: number }
  | { type: 'tag-group'; value: string; keyName: string; traceCount: number; isCollapsed: boolean }
  | { type: 'trace'; trace: TraceSummary; collectionId: string };

const COLLECTION_ROW_HEIGHT = 36;
const TRACE_ROW_HEIGHT = 44;

interface ContextMenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
}

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export const Sidebar: React.FC = () => {
  const { traces, selectedTraceId, collections, domainKeys, groupByKey } = useAppState();
  const dispatch = useAppDispatch();
  const [isDark, setIsDark] = useState(false);

  const [search, setSearch] = useState('');
  const [activeStatuses, setActiveStatuses] = useState<Set<string>>(new Set());
  const [collapsedTagGroups, setCollapsedTagGroups] = useState<Set<string>>(new Set());
  const [sortField] = useState<SortField>('duration_nanos');
  const [sortDir] = useState<SortDir>('desc');
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<List>(null);
  const [listHeight, setListHeight] = useState(300);

  // Context menu and confirm dialog state
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);
  const [newCollectionId, setNewCollectionId] = useState<string | null>(null);

  // Drag sensor with activation constraint to differentiate from click
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 8 },
  });
  const sensors = useSensors(mouseSensor);

  useEffect(() => {
    const el = listContainerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(([entry]) => {
      setListHeight(entry.contentRect.height);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Reset collapsed tag groups when groupByKey changes
  useEffect(() => {
    setCollapsedTagGroups(new Set());
  }, [groupByKey]);

  const toggleTagGroup = useCallback((value: string) => {
    setCollapsedTagGroups((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  };

  const handleStatusToggle = useCallback((status: string) => {
    if (status === 'ALL') {
      setActiveStatuses(new Set());
    } else {
      setActiveStatuses((prev) => {
        const next = new Set(prev);
        if (next.has(status)) next.delete(status);
        else next.add(status);
        return next;
      });
    }
  }, []);

  const isFiltered = search.trim().length > 0 || activeStatuses.size > 0;

  const filterTrace = useCallback(
    (t: TraceSummary): boolean => {
      if (activeStatuses.size > 0 && !activeStatuses.has(t.status)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesBasic =
          t.root_class.toLowerCase().includes(q) ||
          t.root_method.toLowerCase().includes(q) ||
          t.trace_id.toLowerCase().startsWith(q);
        if (matchesBasic) return true;

        // Search tag values
        if (t.tags) {
          for (const values of Object.values(t.tags)) {
            for (const v of values) {
              if (v.toLowerCase().includes(q)) return true;
            }
          }
        }
        return false;
      }
      return true;
    },
    [activeStatuses, search]
  );

  const sortTraces = useCallback(
    (list: TraceSummary[]): TraceSummary[] => {
      return [...list].sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
          case 'status':
            cmp = a.status.localeCompare(b.status);
            break;
          case 'root_method':
            cmp = `${shortClassName(a.root_class)}.${a.root_method}`.localeCompare(
              `${shortClassName(b.root_class)}.${b.root_method}`
            );
            break;
          case 'duration_nanos':
            cmp = (a.duration_nanos ?? 0) - (b.duration_nanos ?? 0);
            break;
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
    },
    [sortField, sortDir]
  );

  // Build a lookup from trace_id -> TraceSummary
  const traceMap = useMemo(() => {
    const map = new Map<string, TraceSummary>();
    for (const t of traces) map.set(t.trace_id, t);
    return map;
  }, [traces]);

  // Compute flattened sidebar rows — dual mode: collections vs tag-value groups
  const sidebarRows = useMemo<SidebarRow[]>(() => {
    const rows: SidebarRow[] = [];

    if (groupByKey) {
      // Tag-value grouping mode
      const filtered = traces.filter(filterTrace);
      const valueToTraces = new Map<string, TraceSummary[]>();

      for (const t of filtered) {
        const values = t.tags?.[groupByKey];
        if (values && values.length > 0) {
          for (const v of values) {
            if (!valueToTraces.has(v)) valueToTraces.set(v, []);
            valueToTraces.get(v)!.push(t);
          }
        } else {
          if (!valueToTraces.has(UNGROUPED_KEY)) valueToTraces.set(UNGROUPED_KEY, []);
          valueToTraces.get(UNGROUPED_KEY)!.push(t);
        }
      }

      // Sort group keys alphabetically, ungrouped last
      const keys = [...valueToTraces.keys()].sort((a, b) => {
        if (a === UNGROUPED_KEY) return 1;
        if (b === UNGROUPED_KEY) return -1;
        return a.localeCompare(b);
      });

      for (const key of keys) {
        const groupTraces = valueToTraces.get(key)!;
        const collapsed = collapsedTagGroups.has(key);
        rows.push({
          type: 'tag-group',
          value: key,
          keyName: groupByKey,
          traceCount: groupTraces.length,
          isCollapsed: collapsed,
        });
        if (!collapsed) {
          const sorted = sortTraces(groupTraces);
          for (const t of sorted) {
            rows.push({ type: 'trace', trace: t, collectionId: 'tag-group' });
          }
        }
      }
    } else {
      // Collection-based grouping mode (existing logic)
      for (const col of collections) {
        const colTraces: TraceSummary[] = [];
        for (const tid of col.traceIds) {
          const t = traceMap.get(tid);
          if (t && filterTrace(t)) colTraces.push(t);
        }

        if (isFiltered && colTraces.length === 0) continue;

        const matchingCount = colTraces.length;
        rows.push({ type: 'collection', collection: col, matchingCount });

        if (!col.isCollapsed) {
          const sorted = sortTraces(colTraces);
          for (const t of sorted) {
            rows.push({ type: 'trace', trace: t, collectionId: col.id });
          }
        }
      }
    }

    return rows;
  }, [collections, traces, traceMap, filterTrace, sortTraces, isFiltered, groupByKey, collapsedTagGroups]);

  // Reset VariableSizeList cache when rows change
  useEffect(() => {
    listRef.current?.resetAfterIndex(0);
  }, [sidebarRows]);

  const getItemSize = useCallback(
    (index: number) => {
      const row = sidebarRows[index];
      if (row.type === 'collection' || row.type === 'tag-group') return COLLECTION_ROW_HEIGHT;
      return TRACE_ROW_HEIGHT;
    },
    [sidebarRows]
  );

  const selectTrace = useCallback(
    (traceId: string) => {
      dispatch({ type: 'SELECT_TRACE', traceId });
    },
    [dispatch]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (sidebarRows.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((i) => {
          let next = i + 1;
          while (next < sidebarRows.length && sidebarRows[next].type !== 'trace') next++;
          return next < sidebarRows.length ? next : i;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((i) => {
          let next = i - 1;
          while (next >= 0 && sidebarRows[next].type !== 'trace') next--;
          return next >= 0 ? next : i;
        });
      } else if (e.key === 'Enter' && focusedIndex >= 0 && focusedIndex < sidebarRows.length) {
        const row = sidebarRows[focusedIndex];
        if (row.type === 'trace') selectTrace(row.trace.trace_id);
      }
    },
    [sidebarRows, focusedIndex, selectTrace]
  );

  useEffect(() => {
    if (focusedIndex >= 0 && listRef.current) {
      listRef.current.scrollToItem(focusedIndex, 'smart');
    }
  }, [focusedIndex]);

  const handleClear = async () => {
    try {
      await bridge.clearTraces();
      dispatch({ type: 'CLEAR_ALL' });
    } catch (err: any) {
      console.error('Clear failed:', err);
    }
  };

  // ─── Drag & Drop ──────────────────────────────────────────

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const traceId = active.data.current?.traceId as string | undefined;
    const targetCollectionId = over.data.current?.collectionId as string | undefined;
    if (!traceId || !targetCollectionId) return;

    try {
      await bridge.addTracesToCollection(targetCollectionId, [traceId]);
      dispatch({
        type: 'ADD_TRACE_TO_COLLECTION',
        traceId,
        collectionId: targetCollectionId,
      });
    } catch (err: any) {
      console.error('Failed to add trace to collection:', err);
    }
  };

  // ─── Context Menus ─────────────────────────────────────────

  const handleTraceContextMenu = (e: React.MouseEvent, traceId: string, collectionId: string) => {
    e.preventDefault();
    e.stopPropagation();

    const otherCollections = collections.filter((c) => !c.traceIds.includes(traceId));

    const items: ContextMenuItem[] = [];

    if (otherCollections.length > 0) {
      items.push({
        label: 'Add to',
        onClick: () => {},
        submenu: otherCollections.map((c) => ({
          label: c.name,
          onClick: async () => {
            try {
              await bridge.addTracesToCollection(c.id, [traceId]);
              dispatch({ type: 'ADD_TRACE_TO_COLLECTION', traceId, collectionId: c.id });
            } catch (err: any) {
              console.error('Failed to add trace to collection:', err);
            }
          },
        })),
      });
    }

    items.push({
      label: 'Remove from this collection',
      onClick: () => {
        const refCount = collections.filter((c) => c.traceIds.includes(traceId)).length;
        if (refCount <= 1) {
          setConfirmDialog({
            title: 'Delete trace',
            message:
              'This is the only collection containing this trace. Removing it will permanently delete the trace from the database.',
            confirmLabel: 'Delete',
            onConfirm: async () => {
              try {
                const result = await bridge.removeTraceFromCollection(collectionId, traceId);
                dispatch({
                  type: 'REMOVE_TRACE_FROM_COLLECTION',
                  traceId,
                  collectionId,
                  traceDeleted: result.trace_deleted,
                });
              } catch (err: any) {
                console.error('Failed to remove trace:', err);
              }
              setConfirmDialog(null);
            },
          });
        } else {
          (async () => {
            try {
              const result = await bridge.removeTraceFromCollection(collectionId, traceId);
              dispatch({
                type: 'REMOVE_TRACE_FROM_COLLECTION',
                traceId,
                collectionId,
                traceDeleted: result.trace_deleted,
              });
            } catch (err: any) {
              console.error('Failed to remove trace:', err);
            }
          })();
        }
      },
    });

    items.push({
      label: 'Delete trace',
      danger: true,
      onClick: () => {
        setConfirmDialog({
          title: 'Delete trace',
          message: 'This will permanently delete this trace from the database and all collections.',
          confirmLabel: 'Delete',
          onConfirm: async () => {
            try {
              await bridge.deleteTrace(traceId);
              dispatch({ type: 'DELETE_TRACE', traceId });
            } catch (err: any) {
              console.error('Failed to delete trace:', err);
            }
            setConfirmDialog(null);
          },
        });
      },
    });

    setContextMenu({ x: e.clientX, y: e.clientY, items });
  };

  const handleCollectionContextMenu = (e: React.MouseEvent, collection: Collection) => {
    e.preventDefault();
    e.stopPropagation();

    const items: ContextMenuItem[] = [
      {
        label: 'Rename',
        onClick: () => {
          setNewCollectionId(collection.id);
        },
      },
      {
        label: 'Delete collection',
        danger: true,
        onClick: () => {
          // Find traces that are ONLY in this collection
          const otherCols = collections.filter((c) => c.id !== collection.id);
          const inOtherColIds = new Set<string>();
          for (const c of otherCols) {
            for (const tid of c.traceIds) inOtherColIds.add(tid);
          }
          const orphanCount = collection.traceIds.filter((tid) => !inOtherColIds.has(tid)).length;

          const message =
            orphanCount > 0
              ? `This will delete the collection and permanently delete ${orphanCount} trace${orphanCount > 1 ? 's' : ''} that ${orphanCount > 1 ? 'are' : 'is'} only in this collection.`
              : 'This will delete the collection. All traces are in other collections and will be preserved.';

          setConfirmDialog({
            title: 'Delete collection',
            message,
            confirmLabel: 'Delete',
            onConfirm: async () => {
              try {
                const result = await bridge.deleteCollection(collection.id);
                dispatch({
                  type: 'REMOVE_COLLECTION',
                  collectionId: collection.id,
                  deletedTraceIds: result.deleted_trace_ids,
                });
              } catch (err: any) {
                console.error('Failed to delete collection:', err);
              }
              setConfirmDialog(null);
            },
          });
        },
      },
    ];

    setContextMenu({ x: e.clientX, y: e.clientY, items });
  };

  const handleDeleteCollection = (collection: Collection) => {
    const otherCols = collections.filter((c) => c.id !== collection.id);
    const inOtherColIds = new Set<string>();
    for (const c of otherCols) {
      for (const tid of c.traceIds) inOtherColIds.add(tid);
    }
    const orphanCount = collection.traceIds.filter((tid) => !inOtherColIds.has(tid)).length;

    const message =
      orphanCount > 0
        ? `This will delete the collection and permanently delete ${orphanCount} trace${orphanCount > 1 ? 's' : ''} that ${orphanCount > 1 ? 'are' : 'is'} only in this collection.`
        : 'This will delete the collection. All traces are in other collections and will be preserved.';

    setConfirmDialog({
      title: 'Delete collection',
      message,
      confirmLabel: 'Delete',
      onConfirm: async () => {
        try {
          const result = await bridge.deleteCollection(collection.id);
          dispatch({
            type: 'REMOVE_COLLECTION',
            collectionId: collection.id,
            deletedTraceIds: result.deleted_trace_ids,
          });
        } catch (err: any) {
          console.error('Failed to delete collection:', err);
        }
        setConfirmDialog(null);
      },
    });
  };

  const handleCreateCollection = async () => {
    try {
      const colResp = await bridge.createCollection({ name: 'New Collection' });
      const col = toCollection(colResp);
      dispatch({ type: 'ADD_COLLECTION', collection: col });
      setNewCollectionId(col.id);
    } catch (err: any) {
      console.error('Failed to create collection:', err);
    }
  };

  const handleRenameCollection = async (collectionId: string, name: string) => {
    try {
      await bridge.renameCollection(collectionId, name);
      dispatch({ type: 'RENAME_COLLECTION', collectionId, name });
    } catch (err: any) {
      console.error('Failed to rename collection:', err);
    }
  };

  useEffect(() => {
    if (newCollectionId) {
      listRef.current?.resetAfterIndex(0);
    }
  }, [newCollectionId, collections]);

  const hasTraces = traces.length > 0 || collections.length > 0;

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div
        style={{
          height: '100%',
          background: 'var(--bg-secondary)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Header */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '0.5px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-sans)' }}>
            TEX Workbench
          </span>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <button
              onClick={handleCreateCollection}
              style={{
                fontSize: 14,
                padding: '2px 6px',
                borderRadius: 4,
                background: 'var(--bg-tertiary)',
                cursor: 'pointer',
                border: 'none',
                color: 'var(--text-secondary)',
              }}
              title="New collection"
            >
              +
            </button>
            <button
              onClick={toggleTheme}
              style={{
                fontSize: 14,
                padding: '2px 6px',
                borderRadius: 4,
                background: 'var(--bg-tertiary)',
                cursor: 'pointer',
                border: 'none',
                color: 'var(--text-secondary)',
              }}
              title="Toggle theme"
            >
              {isDark ? '\u2600' : '\u263E'}
            </button>
          </div>
        </div>

        {/* Upload zone */}
        <div style={{ flexShrink: 0 }}>
          <UploadZone />
        </div>

        {/* Domain key config */}
        {hasTraces && (
          <DomainKeyConfig domainKeys={domainKeys} />
        )}

        {/* Divider + filters (only show when traces exist) */}
        {hasTraces && (
          <>
            <div style={{ borderTop: '0.5px solid var(--border-medium)', flexShrink: 0 }} />
            <div style={{ flexShrink: 0 }}>
              <SidebarTraceFilters
                onSearchChange={setSearch}
                activeStatuses={activeStatuses}
                onStatusToggle={handleStatusToggle}
                groupByKey={groupByKey}
                domainKeys={domainKeys}
                onGroupByChange={(key) => dispatch({ type: 'SET_GROUP_BY', key })}
              />
            </div>
          </>
        )}

        {/* Virtualized collection/trace list */}
        <div ref={listContainerRef} style={{ flex: 1, minHeight: 0 }}>
          {sidebarRows.length > 0 ? (
            <List
              ref={listRef}
              height={listHeight}
              itemCount={sidebarRows.length}
              itemSize={getItemSize}
              width="100%"
            >
              {({ index, style }) => {
                const row = sidebarRows[index];
                if (row.type === 'collection') {
                  const isNewlyCreated = newCollectionId === row.collection.id;
                  return (
                    <CollectionHeaderRow
                      key={row.collection.id}
                      collection={row.collection}
                      matchingCount={row.matchingCount}
                      isFiltered={isFiltered}
                      onToggle={() =>
                        dispatch({ type: 'TOGGLE_COLLECTION', collectionId: row.collection.id })
                      }
                      onRename={(name) => handleRenameCollection(row.collection.id, name)}
                      onDelete={() => handleDeleteCollection(row.collection)}
                      onContextMenu={(e) => handleCollectionContextMenu(e, row.collection)}
                      style={style}
                      startEditing={isNewlyCreated}
                      onEditingDone={() => setNewCollectionId(null)}
                    />
                  );
                }
                if (row.type === 'tag-group') {
                  return (
                    <TagGroupHeaderRow
                      key={`tag-${row.keyName}-${row.value}`}
                      keyName={row.keyName}
                      value={row.value}
                      traceCount={row.traceCount}
                      isCollapsed={row.isCollapsed}
                      onToggle={() => toggleTagGroup(row.value)}
                      style={style}
                    />
                  );
                }
                const isTagGroupMode = groupByKey !== null;
                return (
                  <SidebarTraceRow
                    key={`${row.collectionId}-${row.trace.trace_id}`}
                    trace={row.trace}
                    isSelected={row.trace.trace_id === selectedTraceId}
                    onClick={() => selectTrace(row.trace.trace_id)}
                    onContextMenu={
                      isTagGroupMode
                        ? undefined
                        : (e) => handleTraceContextMenu(e, row.trace.trace_id, row.collectionId)
                    }
                    style={style}
                    indented
                    disableDrag={isTagGroupMode}
                  />
                );
              }}
            </List>
          ) : hasTraces ? (
            <div
              style={{
                padding: 16,
                fontSize: 11,
                color: 'var(--text-tertiary)',
                textAlign: 'center',
              }}
            >
              No matching traces
            </div>
          ) : null}
        </div>

        {/* Footer: Clear all traces */}
        {hasTraces && (
          <div
            style={{
              padding: '8px 12px',
              borderTop: '0.5px solid var(--border-subtle)',
              flexShrink: 0,
            }}
          >
            <button
              onClick={handleClear}
              style={{
                width: '100%',
                padding: '5px 0',
                background: 'var(--bg-tertiary)',
                borderRadius: 4,
                fontSize: 11,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                border: 'none',
              }}
            >
              Clear all traces
            </button>
          </div>
        )}

        {/* Context menu */}
        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            items={contextMenu.items}
            onClose={() => setContextMenu(null)}
          />
        )}

        {/* Confirm dialog */}
        {confirmDialog && (
          <ConfirmDialog
            title={confirmDialog.title}
            message={confirmDialog.message}
            confirmLabel={confirmDialog.confirmLabel}
            onConfirm={confirmDialog.onConfirm}
            onCancel={() => setConfirmDialog(null)}
          />
        )}
      </div>
      <DragOverlay dropAnimation={null}>
        {/* Empty overlay — we just show visual feedback on the drop target */}
      </DragOverlay>
    </DndContext>
  );
};
