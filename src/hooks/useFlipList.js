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
 * rows that appear fade in, and rows that leave fade out where they were (the reverse of
 * appearing) while the rest slide to close the gap. A leaving row is kept as a detached,
 * non-interactive ghost laid over its old spot until it has faded.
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
  // Last element seen for each key, so a row React just removed can still fade out.
  const lastNodesRef = useRef(new Map());
  // Fading copies of rows that left, by key.
  const ghostsRef = useRef(new Map());
  // The container's settled height, and its running height tween, if any.
  const containerHeightRef = useRef(null);
  const heightAnimationRef = useRef(null);

  const removeGhost = useCallback((key) => {
    const ghost = ghostsRef.current.get(key);
    if (!ghost) return;
    ghostsRef.current.delete(key);
    ghost.remove();
  }, []);

  const register = useCallback(
    (key) => {
      // Stable callback per key so React doesn't detach and reattach every render.
      let callback = refCallbacksRef.current.get(key);
      if (!callback) {
        callback = (el) => {
          if (el) {
            // The row is back: drop any ghost of it that is still fading.
            removeGhost(key);
            nodesRef.current.set(key, el);
            lastNodesRef.current.set(key, el);
          } else {
            nodesRef.current.delete(key);
          }
        };
        refCallbacksRef.current.set(key, callback);
      }
      return callback;
    },
    [removeGhost]
  );

  const measure = (el, container) => {
    const pos = positionWithin(el, container);
    return pos ? { ...pos, width: el.offsetWidth } : null;
  };

  const snapshot = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const next = new Map();
    for (const [key, el] of nodesRef.current) {
      const pos = measure(el, container);
      if (pos) next.set(key, pos);
    }
    positionsRef.current = next;
    if (!heightAnimationRef.current) containerHeightRef.current = container.offsetHeight;
  }, []);

  // Tweens the container from its old height to its new one, clipped so rows fold away
  // or are revealed inside it, instead of everything below jumping in one frame.
  const tweenContainerHeight = (container, animate) => {
    const running = heightAnimationRef.current;
    // Mid-tween, start from where it is now; otherwise from the last settled height.
    const from = running ? container.offsetHeight : containerHeightRef.current;
    running?.cancel?.();
    heightAnimationRef.current = null;
    const to = container.offsetHeight;
    containerHeightRef.current = to;
    if (!animate || from === null || Math.abs(from - to) < 1 || typeof container.animate !== 'function') {
      container.style.overflow = '';
      container.style.overflowClipMargin = '';
      return;
    }

    // `clip` with a margin keeps the rows' rings and glows visible while it is clipped.
    container.style.overflow = 'clip';
    container.style.overflowClipMargin = '8px';
    const animation = container.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: MOVE_DURATION,
      easing: MOVE_EASING,
    });
    heightAnimationRef.current = animation;
    const done = () => {
      if (heightAnimationRef.current !== animation) return;
      heightAnimationRef.current = null;
      container.style.overflow = '';
      container.style.overflowClipMargin = '';
    };
    animation?.finished?.then(done, done);
  };

  // Lays a removed row back over its old spot, outside React's tree, and fades it out.
  const fadeOutLeaving = (key, el, before, container) => {
    removeGhost(key);
    el.removeAttribute('data-testid');
    el.setAttribute('data-flip-leaving', 'true');
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, {
      position: 'absolute',
      top: `${before.y}px`,
      left: `${before.x}px`,
      width: `${before.width}px`,
      margin: '0',
      pointerEvents: 'none',
    });
    container.appendChild(el);
    ghostsRef.current.set(key, el);

    const remove = () => {
      if (ghostsRef.current.get(key) === el) removeGhost(key);
    };
    const animation = el.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(0.97)' },
      ],
      { duration: ENTER_DURATION, easing: 'ease-in', fill: 'forwards' }
    );
    animation?.finished?.then(remove, remove);
    setTimeout(remove, ENTER_DURATION + 100);
  };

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
      const pos = measure(el, container);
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

    // Rows that left fade out where they were, while the rows above slide into the gap.
    if (!isFirst && listChanged && !reduced) {
      for (const [key, before] of previous) {
        if (nodesRef.current.has(key)) continue;
        const el = lastNodesRef.current.get(key);
        if (!el || el.isConnected || typeof el.animate !== 'function') continue;
        fadeOutLeaving(key, el, before, container);
      }
    }
    for (const key of lastNodesRef.current.keys()) {
      if (!nodesRef.current.has(key)) lastNodesRef.current.delete(key);
    }

    // The list's own height follows the rows, so what sits below glides instead of snapping.
    if (listChanged) {
      tweenContainerHeight(container, !isFirst && !reduced);
    } else if (!heightAnimationRef.current) {
      containerHeightRef.current = container.offsetHeight;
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

  // Don't leave fading ghosts behind when the list unmounts.
  useEffect(
    () => () => {
      for (const key of [...ghostsRef.current.keys()]) removeGhost(key);
    },
    [removeGhost]
  );

  return { containerRef, register };
}
