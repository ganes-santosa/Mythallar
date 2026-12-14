import React, { useRef } from 'react';
import useAccordionMount from '../../hooks/useAccordionMount';

/**
 * Mounts children with the app's accordion expand animation and keeps them
 * mounted while they collapse. `innerClassName` pads the clipped box so rings
 * and shadows inside aren't cut off.
 * `animateOnMount={false}` shows content that mounts already open at full size, without
 * the expand animation (e.g. when a parent is already animating its own height); later
 * opens and closes still animate.
 */
export default function Expandable({
  open,
  children,
  className = '',
  innerClassName = '',
  duration = 200,
  outerRef,
  animateOnMount = true,
  ...rest
}) {
  const { shouldRender, isClosing } = useAccordionMount(open, duration);

  // Whether `open` has changed since mount; until it does, a mount-time open can skip animating.
  const initialOpenRef = useRef(open);
  const hasToggledRef = useRef(false);
  if (open !== initialOpenRef.current) hasToggledRef.current = true;

  // Keep showing the last content while collapsing
  const lastChildrenRef = useRef(children);
  if (open) lastChildrenRef.current = children;

  // Mount in the same render that opens it (useAccordionMount catches up one render
  // later), so parent effects such as useAutoScrollOnExpand can measure it.
  if (!open && !shouldRender) return null;
  const closing = !open && isClosing;
  const animationClass = closing
    ? 'animate-accordion-up'
    : animateOnMount || hasToggledRef.current
      ? 'animate-accordion-down'
      : '';

  return (
    <div {...rest} ref={outerRef} className={`${animationClass} ${className}`}>
      <div className={`overflow-hidden min-h-0 ${innerClassName}`}>{open ? children : lastChildrenRef.current}</div>
    </div>
  );
}
