import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface ContextMenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  submenu?: ContextMenuItem[];
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, items, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  // Adjust position to stay within viewport
  useEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.right > vw) {
      menuRef.current.style.left = `${x - rect.width}px`;
    }
    if (rect.bottom > vh) {
      menuRef.current.style.top = `${y - rect.height}px`;
    }
  }, [x, y]);

  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        zIndex: 10000,
        background: 'var(--bg-primary)',
        border: '1px solid var(--border-medium)',
        borderRadius: 6,
        boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
        padding: '4px 0',
        minWidth: 160,
        fontFamily: 'var(--font-sans)',
        fontSize: 12,
      }}
    >
      {items.map((item, i) => (
        <ContextMenuItemRow key={i} item={item} onClose={onClose} />
      ))}
    </div>,
    document.body
  );
};

const ContextMenuItemRow: React.FC<{ item: ContextMenuItem; onClose: () => void }> = ({
  item,
  onClose,
}) => {
  const [showSubmenu, setShowSubmenu] = React.useState(false);
  const rowRef = useRef<HTMLDivElement>(null);

  if (item.submenu) {
    return (
      <div
        ref={rowRef}
        onMouseEnter={() => setShowSubmenu(true)}
        onMouseLeave={() => setShowSubmenu(false)}
        style={{
          position: 'relative',
          padding: '6px 12px',
          cursor: 'default',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: 'var(--text-primary)',
          background: showSubmenu ? 'var(--bg-tertiary)' : 'transparent',
        }}
      >
        <span>{item.label}</span>
        <span style={{ fontSize: 10, color: 'var(--text-tertiary)', marginLeft: 8 }}>{'\u25B6'}</span>
        {showSubmenu && rowRef.current && (
          <div
            style={{
              position: 'absolute',
              left: '100%',
              top: -4,
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-medium)',
              borderRadius: 6,
              boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
              padding: '4px 0',
              minWidth: 140,
              zIndex: 10001,
            }}
          >
            {item.submenu.map((sub, i) => (
              <ContextMenuItemRow key={i} item={sub} onClose={onClose} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={() => {
        if (!item.disabled) {
          item.onClick();
          onClose();
        }
      }}
      style={{
        padding: '6px 12px',
        cursor: item.disabled ? 'default' : 'pointer',
        color: item.danger
          ? 'var(--status-error-text)'
          : item.disabled
            ? 'var(--text-tertiary)'
            : 'var(--text-primary)',
        opacity: item.disabled ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!item.disabled) e.currentTarget.style.background = 'var(--bg-tertiary)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      {item.label}
    </div>
  );
};
