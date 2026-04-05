import React, { useState, useRef, useEffect } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Collection } from '../../types';

interface CollectionHeaderRowProps {
  collection: Collection;
  matchingCount: number;
  isFiltered: boolean;
  onToggle: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
  startEditing?: boolean;
  onEditingDone?: () => void;
}

export const CollectionHeaderRow: React.FC<CollectionHeaderRowProps> = ({
  collection,
  matchingCount,
  isFiltered,
  onToggle,
  onRename,
  onDelete,
  onContextMenu,
  style,
  startEditing = false,
  onEditingDone,
}) => {
  const [isEditing, setIsEditing] = useState(startEditing);
  const [editValue, setEditValue] = useState(collection.name);
  const [isHovered, setIsHovered] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { setNodeRef, isOver } = useDroppable({
    id: `drop-collection-${collection.id}`,
    data: { collectionId: collection.id },
  });

  // Start editing when startEditing prop changes to true
  useEffect(() => {
    if (startEditing && !isEditing) {
      setEditValue(collection.name);
      setIsEditing(true);
    }
  }, [startEditing]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue(collection.name);
    setIsEditing(true);
  };

  const commitRename = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== collection.name) {
      onRename(trimmed);
    }
    setIsEditing(false);
    onEditingDone?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      commitRename();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      onEditingDone?.();
    }
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete();
  };

  const countLabel = isFiltered
    ? `${matchingCount} of ${collection.traceCount}`
    : `${collection.traceCount}`;

  return (
    <div
      ref={setNodeRef}
      onClick={onToggle}
      onContextMenu={onContextMenu}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        ...style,
        display: 'flex',
        alignItems: 'center',
        padding: '0 10px',
        cursor: 'pointer',
        background: isOver
          ? 'var(--accent-info-bg)'
          : isHovered
            ? 'var(--bg-tertiary)'
            : 'var(--bg-secondary)',
        borderBottom: '0.5px solid var(--border-subtle)',
        borderLeft: isOver ? '2px solid var(--accent-info)' : '2px solid transparent',
        gap: 4,
        userSelect: 'none',
      }}
    >
      {/* Chevron */}
      <span
        style={{
          fontSize: 10,
          color: 'var(--text-tertiary)',
          width: 14,
          flexShrink: 0,
          textAlign: 'center',
        }}
      >
        {collection.isCollapsed ? '\u25B6' : '\u25BC'}
      </span>

      {/* Name (editable on double-click) */}
      {isEditing ? (
        <input
          ref={inputRef}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commitRename}
          onKeyDown={handleKeyDown}
          onClick={(e) => e.stopPropagation()}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: 'var(--font-sans)',
            fontSize: 12,
            padding: '1px 4px',
            border: '1px solid var(--accent-info)',
            borderRadius: 2,
            background: 'var(--bg-primary)',
            color: 'var(--text-primary)',
            outline: 'none',
          }}
        />
      ) : (
        <span
          onDoubleClick={handleDoubleClick}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: 'var(--font-sans)',
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={collection.fileName || collection.name}
        >
          {collection.name}
        </span>
      )}

      {/* Trace count */}
      <span
        style={{
          fontSize: 10,
          color: 'var(--text-tertiary)',
          fontFamily: 'var(--font-sans)',
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        {countLabel}
      </span>

      {/* Delete button (visible on hover) */}
      <button
        onClick={handleDeleteClick}
        style={{
          fontSize: 13,
          color: 'var(--text-tertiary)',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: '0 2px',
          lineHeight: 1,
          flexShrink: 0,
          visibility: isHovered ? 'visible' : 'hidden',
        }}
        title="Delete collection"
      >
        &times;
      </button>
    </div>
  );
};
