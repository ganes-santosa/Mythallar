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

  // Measures the anchor and picks a side; only sets state when the placement actually changes.
  const placeRef = useRef(() => {});
  placeRef.current = () => {
    const rect = anchorRef?.current?.getBoundingClientRect();
    if (!rect) return;
    // Natural content height (scrollHeight ignores the current max-height cap).
    const natural = layerRef.current?.scrollHeight || 0;
    const height = maxHeight ? Math.min(natural || maxHeight, maxHeight) : natural;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < height + gap + VIEWPORT_MARGIN && rect.top > spaceBelow;

    const next = openUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap };
    if (align === 'right') {
      next.right = Math.max(VIEWPORT_MARGIN, window.innerWidth - rect.right);
    } else {
      next.left = Math.max(VIEWPORT_MARGIN, rect.left);
      if (align === 'stretch') next.width = rect.width;
    }
    if (maxHeight) {
      // Never run past the viewport edge on the chosen side; the list scrolls instead.
      const room = (openUp ? rect.top : spaceBelow) - gap - VIEWPORT_MARGIN;
      next.maxHeight = Math.max(0, Math.min(maxHeight, Math.floor(room)));
    }
    setPosition((prev) => {
      if (prev && Object.keys(next).length === Object.keys(prev).length && Object.keys(next).every((k) => prev[k] === next[k])) {
        return prev;
      }
      return next;
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return undefined;
    }
    const place = () => placeRef.current();
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    // Anchor or list size changes that aren't scrolls or window resizes (filtering, layout shifts).
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(place);
      if (anchorRef?.current) observer.observe(anchorRef.current);
      if (layerRef.current) observer.observe(layerRef.current);
    }
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      observer?.disconnect();
    };
  }, [open, align, gap, maxHeight, anchorRef]);

  // Content changes (e.g. new suggestions) can move or resize the list: re-place after each render.
  useLayoutEffect(() => {
    if (open) placeRef.current();
  });

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <Tag
      ref={layerRef}
      data-floating-layer=""
      {...rest}
      style={{
        position: 'fixed',
        maxHeight,
        ...(position || { top: 0, left: 0 }),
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
