import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Same timing as SmoothSize so moving rows and resizing cards feel like one motion.
const MOVE_DURATION = 300;
const MOVE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';
const ENTER_DURATION = 200;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Layout position inside the container. offsetTop/offsetLeft ignore transforms, so a
// row that is still sliding doesn't skew the next measurement.
function positionWithin(el, container) {
  let x = 0;
  let y = 0;
  let node = el;
  while (node && node !== container) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return node === container ? { x, y } : null;
}

// Translation a running animation currently applies, so an interrupted slide continues smoothly.
function currentTranslate(el) {
  if (typeof window === 'undefined' || !window.getComputedStyle) return { x: 0, y: 0 };
  const transform = window.getComputedStyle(el).transform;
  if (!transform || transform === 'none') return { x: 0, y: 0 };
  const values = transform.match(/matrix(?:3d)?\(([^)]+)\)/)?.[1]?.split(',').map(Number) || [];
  if (values.length === 16) return { x: values[12] || 0, y: values[13] || 0 };
  if (values.length === 6) return { x: values[4] || 0, y: values[5] || 0 };
  return { x: 0, y: 0 };
}

/**
 * FLIP animation for keyed lists: rows that move slide to their new place,
 * rows that appear fade in. Rows that leave simply go; the rest slide to close the gap.
 *
 *   const { containerRef, register } = useFlipList();
 *   <div ref={containerRef} className="relative">{items.map((i) => <Row key={i.id} ref={register(i.id)} />)}</div>
 *
 * The container should be `relative` so it is the rows' offsetParent.
 */
export default function useFlipList() {
  const containerRef = useRef(null);
  const nodesRef = useRef(new Map());
  const positionsRef = useRef(new Map());
  const animationsRef = useRef(new Map());
  const refCallbacksRef = useRef(new Map());
  const hasSnapshotRef = useRef(false);
  const orderRef = useRef('');

  const register = useCallback((key) => {
    // Stable callback per key so React doesn't detach and reattach every render.
    let callback = refCallbacksRef.current.get(key);
    if (!callback) {
      callback = (el) => {
        if (el) nodesRef.current.set(key, el);
        else nodesRef.current.delete(key);
      };
      refCallbacksRef.current.set(key, callback);
    }
    return callback;
  }, []);

  const snapshot = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const next = new Map();
    for (const [key, el] of nodesRef.current) {
      const pos = positionWithin(el, container);
      if (pos) next.set(key, pos);
    }
    positionsRef.current = next;
  }, []);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isFirst = !hasSnapshotRef.current;
    const previous = positionsRef.current;
    const reduced = prefersReducedMotion();
    const next = new Map();

    // Only a change to the list itself (entries added, removed or reordered) animates.
    // Shifts caused by something else growing are left to that thing's own animation.
    // Document order, not ref-attach order: a pure reorder keeps the same elements.
    const order = [...nodesRef.current.entries()]
      .sort(([, a], [, b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map(([key]) => key)
      .join('\u0000');
    const listChanged = order !== orderRef.current;
    orderRef.current = order;

    for (const [key, el] of nodesRef.current) {
      const pos = positionWithin(el, container);
      if (!pos) continue;
      next.set(key, pos);
      if (isFirst || !listChanged || reduced || typeof el.animate !== 'function') continue;

      const before = previous.get(key);
      if (!before) {
        animationsRef.current.set(
          key,
          el.animate(
            [
              { opacity: 0, transform: 'scale(0.97)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: ENTER_DURATION, easing: 'ease-out' }
          )
        );
        continue;
      }

      const running = animationsRef.current.get(key);
      const offset = running ? currentTranslate(el) : { x: 0, y: 0 };
      const dx = before.x + offset.x - pos.x;
      const dy = before.y + offset.y - pos.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      running?.cancel?.();
      animationsRef.current.set(
        key,
        el.animate(
          [{ transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px)` }, { transform: 'none' }],
          { duration: MOVE_DURATION, easing: MOVE_EASING }
        )
      );
    }

    for (const key of animationsRef.current.keys()) {
      if (!nodesRef.current.has(key)) animationsRef.current.delete(key);
    }
    for (const key of refCallbacksRef.current.keys()) {
      if (!nodesRef.current.has(key)) refCallbacksRef.current.delete(key);
    }

    positionsRef.current = next;
    hasSnapshotRef.current = true;
  });

  // Re-measure without animating whenever the container resizes: the grid gaining a
  // column, or a detail card inside it growing. Offsets ignore transforms, so this is
  // safe while rows are mid-slide.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => snapshot());
    observer.observe(container);
    return () => observer.disconnect();
  }, [snapshot]);

  return { containerRef, register };
}
