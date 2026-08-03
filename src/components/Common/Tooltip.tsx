import { useState, useRef, ReactNode, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

interface Coords {
  top: number;
  left: number;
  transform: string;
}

const MAX_TOOLTIP_W = 224;
const VIEWPORT_PAD = 8;

function clampLeft(rawCenter: number): { left: number; transform: string } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const minLeft = VIEWPORT_PAD + MAX_TOOLTIP_W / 2;
  const maxLeft = vw - VIEWPORT_PAD - MAX_TOOLTIP_W / 2;
  const clamped = Math.max(minLeft, Math.min(rawCenter, maxLeft));
  return { left: clamped, transform: 'translateX(-50%)' };
}

function getCoords(rect: DOMRect, position: 'top' | 'bottom' | 'left' | 'right'): Coords {
  const gap = 8;
  const center = rect.left + rect.width / 2;
  switch (position) {
    case 'bottom': {
      const { left, transform } = clampLeft(center);
      return { top: rect.bottom + gap, left, transform };
    }
    case 'top': {
      const { left, transform } = clampLeft(center);
      return { top: rect.top - gap, left, transform: transform + ' translateY(-100%)' };
    }
    case 'left':
      return { top: rect.top + rect.height / 2, left: rect.left - gap, transform: 'translateX(-100%) translateY(-50%)' };
    case 'right':
      return { top: rect.top + rect.height / 2, left: rect.right + gap, transform: 'translateY(-50%)' };
  }
}

export function Tooltip({ content, children, position = 'top' }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<Coords>({ top: 0, left: 0, transform: '' });
  const containerRef = useRef<HTMLDivElement>(null);

  const updateCoords = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setCoords(getCoords(rect, position));
  }, [position]);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex"
      onMouseEnter={() => { updateCoords(); setVisible(true); }}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => { updateCoords(); setVisible(true); }}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && createPortal(
        <div
          className="pointer-events-none z-[9999] animate-fade-in"
          style={{ position: 'fixed', top: coords.top, left: coords.left, transform: coords.transform }}
          role="tooltip"
        >
          <div className="px-2.5 py-1.5 bg-bg-elevated border border-border-base rounded-md text-text-secondary text-xs font-mono shadow-lg" style={{ maxWidth: `${MAX_TOOLTIP_W}px`, wordBreak: 'break-word' }}>
            {content}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
