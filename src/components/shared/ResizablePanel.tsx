import React, { useCallback, useRef, useEffect, useState } from 'react';

interface ResizablePanelProps {
  direction: 'horizontal' | 'vertical';
  initialSize: number;
  minSize: number;
  maxSize?: number;
  side: 'left' | 'right';
  children: React.ReactNode;
  onResize?: (size: number) => void;
}

export const ResizablePanel: React.FC<ResizablePanelProps> = ({
  direction,
  initialSize,
  minSize,
  maxSize,
  side,
  children,
  onResize,
}) => {
  const [size, setSize] = useState(initialSize);
  const isDragging = useRef(false);
  const startPos = useRef(0);
  const startSize = useRef(0);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isDragging.current = true;
      startPos.current = direction === 'horizontal' ? e.clientX : e.clientY;
      startSize.current = size;
      document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';
      document.body.style.userSelect = 'none';
    },
    [direction, size]
  );

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const pos = direction === 'horizontal' ? e.clientX : e.clientY;
      const delta = pos - startPos.current;
      const newSize = side === 'left' ? startSize.current + delta : startSize.current - delta;
      const clamped = Math.max(minSize, maxSize ? Math.min(maxSize, newSize) : newSize);
      setSize(clamped);
      onResize?.(clamped);
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [direction, minSize, maxSize, side, onResize]);

  const dividerStyle: React.CSSProperties = {
    position: 'absolute',
    [direction === 'horizontal' ? (side === 'left' ? 'right' : 'left') : 'bottom']: 0,
    [direction === 'horizontal' ? 'top' : 'left']: 0,
    [direction === 'horizontal' ? 'width' : 'height']: 4,
    [direction === 'horizontal' ? 'height' : 'width']: '100%',
    cursor: direction === 'horizontal' ? 'col-resize' : 'row-resize',
    zIndex: 10,
    background: 'transparent',
  };

  const dividerLineStyle: React.CSSProperties = {
    position: 'absolute',
    [direction === 'horizontal' ? (side === 'left' ? 'right' : 'left') : 'bottom']: 1,
    [direction === 'horizontal' ? 'top' : 'left']: 0,
    [direction === 'horizontal' ? 'width' : 'height']: '0.5px',
    [direction === 'horizontal' ? 'height' : 'width']: '100%',
    background: 'var(--border-medium)',
  };

  return (
    <div
      style={{
        position: 'relative',
        [direction === 'horizontal' ? 'width' : 'height']: size,
        flexShrink: 0,
        overflow: 'hidden',
      }}
    >
      {children}
      <div style={dividerLineStyle} />
      <div style={dividerStyle} onMouseDown={handleMouseDown} />
    </div>
  );
};
