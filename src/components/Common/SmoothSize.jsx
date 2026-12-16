import React, { useRef, useLayoutEffect, useEffect } from 'react';

// Safe layout effect for SSR / tests
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * SmoothSize
 * Smoothly animates container height when content changes size (e.g. switching species,
 * classes, backgrounds, or ability score generation methods).
 * With a watchKey it animates when the key changes. Without one it follows its content's size
 * (through an inner wrapper) and animates every change.
 * ponytail: upgrade path: CSS interpolate-size when baseline.
 */
export default function SmoothSize({
  children,
  watchKey,
  className = '',
  duration = 300,
  ...rest
}) {
  const containerRef = useRef(null);
  const innerRef = useRef(null);
  const prevHeightRef = useRef(null);
  const prevKeyRef = useRef(null);
  const isAnimatingRef = useRef(false);

  const serializedKey = Array.isArray(watchKey)
    ? watchKey.map((k) => String(k ?? '')).join(':')
    : watchKey !== undefined
    ? String(watchKey)
    : undefined;

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Temporarily clear inline height so we measure true natural target height
    const prevInlineHeight = container.style.height;
    container.style.height = '';
    const currentHeight = container.offsetHeight;
    container.style.height = prevInlineHeight;

    if (typeof currentHeight !== 'number' || currentHeight === 0) {
      if (serializedKey !== undefined) prevKeyRef.current = serializedKey;
      return;
    }

    if (prevKeyRef.current === null) {
      prevKeyRef.current = serializedKey;
      prevHeightRef.current = currentHeight;
      return;
    }

    // If key hasn't changed, do not interrupt ongoing animation
    if (serializedKey !== undefined && prevKeyRef.current === serializedKey) {
      if (!isAnimatingRef.current) {
        prevHeightRef.current = currentHeight;
      }
      return;
    }

    const prevHeight = isAnimatingRef.current
      ? container.getBoundingClientRect().height
      : prevHeightRef.current ?? currentHeight;

    isAnimatingRef.current = false;
    prevKeyRef.current = serializedKey;
    prevHeightRef.current = currentHeight;

    // If height difference is negligible, skip animation
    if (Math.abs(prevHeight - currentHeight) < 2) {
      container.style.height = '';
      container.style.overflow = '';
      container.style.transition = '';
      return;
    }

    isAnimatingRef.current = true;
    container.style.overflow = 'hidden';
    container.style.transition = 'none';
    container.style.height = `${prevHeight}px`;

    // Force reflow to commit start height
    void container.offsetHeight;

    container.style.transition = `height ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
    container.style.height = `${currentHeight}px`;

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (container) {
        container.style.transition = '';
        container.style.height = '';
        container.style.overflow = '';
      }
      isAnimatingRef.current = false;
    };

    const handleTransitionEnd = (e) => {
      if (e.target !== container || e.propertyName !== 'height') return;
      cleanup();
      container.removeEventListener('transitionend', handleTransitionEnd);
    };

    container.addEventListener('transitionend', handleTransitionEnd);
    const timer = setTimeout(cleanup, duration + 60);

    return () => {
      container.removeEventListener('transitionend', handleTransitionEnd);
      clearTimeout(timer);
      // Only clean up inline styles if key changed to a different method
      cleanup();
    };
  }, [serializedKey, duration]);

  // No watchKey: follow the content's own size (a note editor growing as you type).
  // The observer watches an inner wrapper, never the animated box itself: the box changes size on
  // every frame of its own animation, which would re-trigger the observer and freeze it mid-way.
  const followsContent = serializedKey === undefined;
  useIsomorphicLayoutEffect(() => {
    if (!followsContent) return;
    if (typeof ResizeObserver === 'undefined') return;

    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    let prevH = null;
    let timer = null;

    const release = () => {
      clearTimeout(timer);
      timer = null;
      container.style.transition = '';
      container.style.height = '';
      container.style.overflow = '';
      isAnimatingRef.current = false;
    };
    const onEnd = (e) => {
      if (e.target === container && e.propertyName === 'height') release();
    };
    container.addEventListener('transitionend', onEnd);

    const ro = new ResizeObserver(([entry]) => {
      const h = entry?.borderBoxSize?.[0]?.blockSize ?? entry?.contentRect?.height ?? inner.offsetHeight;
      if (typeof h !== 'number' || h <= 0) return;
      if (prevH === null) {
        prevH = h;
        return;
      }
      if (Math.abs(prevH - h) < 2) return;

      // Mid-animation, carry on from wherever the box is now
      const startH = isAnimatingRef.current ? container.getBoundingClientRect().height || prevH : prevH;
      prevH = h;
      if (Math.abs(startH - h) < 2) {
        release();
        return;
      }

      isAnimatingRef.current = true;
      container.style.overflow = 'hidden';
      container.style.transition = 'none';
      container.style.height = `${startH}px`;
      void container.offsetHeight; // commit the start height
      container.style.transition = `height ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
      container.style.height = `${h}px`;
      // transitionend does not fire if the animation is interrupted, so never rely on it alone
      clearTimeout(timer);
      timer = setTimeout(release, duration + 60);
    });

    ro.observe(inner);
    return () => {
      ro.disconnect();
      container.removeEventListener('transitionend', onEnd);
      release();
    };
  }, [followsContent, duration]);

  return (
    <div ref={containerRef} className={className} {...rest}>
      {followsContent ? <div ref={innerRef}>{children}</div> : children}
    </div>
  );
}
