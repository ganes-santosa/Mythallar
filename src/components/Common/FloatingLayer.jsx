import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const VIEWPORT_MARGIN = 8;

// Shared dropdown depth, from the Character Builder lists: card surface, deep shadow, no outline.
export const DROPDOWN_SURFACE_CLASS = 'rounded-lg bg-dnd-card shadow-2xl';
export const DROPDOWN_LIST_CLASS = `${DROPDOWN_SURFACE_CLASS} overflow-y-auto divide-y divide-white/5 py-1 text-xs custom-scroll`;
export const DROPDOWN_MAX_HEIGHT = 244;

/**
 * Dropdown surface portaled to <body> with fixed positioning, so accordion,
 * card and modal overflow can't clip it. Follows its anchor on scroll and
 * resize, and opens upward when there isn't room below.
 *
 * align: 'stretch' (anchor width), 'left' (left edges meet) or 'right' (right edges meet).
 * Marked data-floating-layer so useClickOutside treats clicks inside it as inside the owner.
 */
export default function FloatingLayer({
  as: Tag = 'div',
  anchorRef,
  open,
  align = 'stretch',
  gap = 4,
  maxHeight,
  className = '',
  style,
  children,
  ...rest
}) {
  const layerRef = useRef(null);
  const [position, setPosition] = useState(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }
    const place = () => {
      const rect = anchorRef?.current?.getBoundingClientRect();
      if (!rect) return;
      const height = layerRef.current?.offsetHeight || maxHeight || 0;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < height + gap + VIEWPORT_MARGIN && rect.top > spaceBelow;

      const next = openUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap };
      if (align === 'right') {
        next.right = Math.max(VIEWPORT_MARGIN, window.innerWidth - rect.right);
      } else {
        next.left = Math.max(VIEWPORT_MARGIN, rect.left);
        if (align === 'stretch') next.width = rect.width;
      }
      setPosition(next);
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, align, gap, maxHeight, anchorRef]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <Tag
      ref={layerRef}
      data-floating-layer=""
      {...rest}
      style={{
        position: 'fixed',
        ...(position || { top: 0, left: 0 }),
        maxHeight,
        maxWidth: `calc(100vw - ${VIEWPORT_MARGIN * 2}px)`,
        visibility: position ? 'visible' : 'hidden',
        ...style,
      }}
      className={`z-[60] ${className}`}
    >
      {children}
    </Tag>,
    document.body
  );
}
