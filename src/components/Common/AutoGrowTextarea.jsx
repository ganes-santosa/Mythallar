import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

// text-xs with relaxed line spacing is 19.5px a line; py-1.5 adds 12px
const LINE_PX = 19.5;
const PADDING_PX = 12;
const MIN_HEIGHT = 4 * LINE_PX + PADDING_PX; // 90
const MAX_HEIGHT = 16 * LINE_PX + PADDING_PX; // 324

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * A description box that is as tall as its text: four lines at least, sixteen at most, then it scrolls.
 * It measures the real wrapped height (not a characters-per-line guess), so it is right at any pane
 * width, and it measures again when the width changes. Height changes ease instead of snapping.
 */
export default function AutoGrowTextarea({ value, onChange, onScroll, className = '', style = {}, ...props }) {
  const ref = useRef(null);
  const hasFitRef = useRef(false);
  const [scrolls, setScrolls] = useState(false);

  const fit = useCallback((animate) => {
    const el = ref.current;
    if (!el) return;
    const current = el.style.height;
    // Collapse for a moment to read the content's own height, with the transition off so nothing shows
    el.style.transition = 'none';
    el.style.height = '0px';
    const content = el.scrollHeight;
    el.style.height = current;
    const target = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.ceil(content)));

    if (animate && current) {
      void el.offsetHeight; // commit the current height as the start of the transition
      el.style.transition = '';
      el.style.height = `${target}px`;
    } else {
      el.style.height = `${target}px`;
      void el.offsetHeight;
      el.style.transition = '';
    }

    const overflows = content > MAX_HEIGHT;
    setScrolls(overflows);
    // While everything fits there is nothing to scroll to; keep the first line at the top
    if (!overflows && el.scrollTop !== 0) el.scrollTop = 0;
  }, []);

  useIsomorphicLayoutEffect(() => {
    fit(hasFitRef.current);
    hasFitRef.current = true;
  }, [value, fit]);

  // A different width wraps the text differently
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let lastWidth = null;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect?.width ?? el.clientWidth);
      if (lastWidth !== null && width !== lastWidth) fit(false);
      lastWidth = width;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={onChange}
      onScroll={(e) => {
        // The caret moving to a new last line makes the browser scroll before the box has grown
        if (!scrolls && e.currentTarget.scrollTop !== 0) e.currentTarget.scrollTop = 0;
        onScroll?.(e);
      }}
      style={{ minHeight: `${MIN_HEIGHT}px`, maxHeight: `${MAX_HEIGHT}px`, ...style }}
      className={`w-full px-2 py-1.5 rounded bg-dnd-panel text-slate-200 text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-white/20 transition-[height] duration-150 ease-out resize-none ${
        scrolls ? 'overflow-y-auto custom-scroll' : 'overflow-y-hidden'
      } ${className}`}
      {...props}
    />
  );
}
