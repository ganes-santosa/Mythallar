import { useEffect, useLayoutEffect, useRef } from 'react';

// Safe layout effect for SSR / tests
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

/**
 * Animates an element's width when `watchKey` changes, for buttons and pills whose label or
 * contents change between states (Hide / Show, Equip / Equipped, edit-mode max inputs).
 * Measures the old and new widths, tweens between them, then clears the inline width so
 * normal layout takes over again. Re-renders with the same key never animate.
 * Returns the ref to attach to the element.
 */
export default function useAnimatedWidth(watchKey, duration = 200) {
  const ref = useRef(null);
  const prevKeyRef = useRef(watchKey);
  const prevWidthRef = useRef(null);
  const finishRef = useRef(null);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      prevKeyRef.current = watchKey;
      return;
    }

    const isAnimating = Boolean(finishRef.current);
    const keyChanged = !Object.is(prevKeyRef.current, watchKey);
    prevKeyRef.current = watchKey;

    if (!keyChanged) {
      // Track the settled width so the next state change starts from it.
      if (!isAnimating) prevWidthRef.current = el.getBoundingClientRect().width;
      return;
    }

    // Mid-tween, start from wherever it is now; otherwise from the last settled width.
    const from = isAnimating ? el.getBoundingClientRect().width : prevWidthRef.current;
    finishRef.current?.();
    const to = el.getBoundingClientRect().width;
    prevWidthRef.current = to;

    if (from === null || Math.abs(from - to) < 1 || prefersReducedMotion()) return;

    el.style.overflow = 'hidden';
    el.style.whiteSpace = 'nowrap';
    el.style.transition = 'none';
    el.style.width = `${from}px`;
    void el.offsetWidth; // commit the start width before transitioning
    el.style.transition = `width ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
    el.style.width = `${to}px`;

    let timer;
    const onEnd = (e) => {
      if (e.target === el && e.propertyName === 'width') finish();
    };
    function finish() {
      clearTimeout(timer);
      el.removeEventListener('transitionend', onEnd);
      el.style.width = '';
      el.style.transition = '';
      el.style.overflow = '';
      el.style.whiteSpace = '';
      finishRef.current = null;
    }
    el.addEventListener('transitionend', onEnd);
    timer = setTimeout(finish, duration + 60);
    finishRef.current = finish;
  });

  useEffect(() => () => finishRef.current?.(), []);

  return ref;
}
