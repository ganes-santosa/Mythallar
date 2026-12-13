import React, { useRef } from 'react';
import useAccordionMount from '../../hooks/useAccordionMount';

/**
 * Mounts children with the app's accordion expand animation and keeps them
 * mounted while they collapse. `innerClassName` pads the clipped box so rings
 * and shadows inside aren't cut off.
 */
export default function Expandable({
  open,
  children,
  className = '',
  innerClassName = '',
  duration = 200,
  outerRef,
  ...rest
}) {
  const { shouldRender, isClosing } = useAccordionMount(open, duration);

  // Keep showing the last content while collapsing
  const lastChildrenRef = useRef(children);
  if (open) lastChildrenRef.current = children;

  // Mount in the same render that opens it (useAccordionMount catches up one render
  // later), so parent effects such as useAutoScrollOnExpand can measure it.
  if (!open && !shouldRender) return null;
  const closing = !open && isClosing;

  return (
    <div {...rest} ref={outerRef} className={`${closing ? 'animate-accordion-up' : 'animate-accordion-down'} ${className}`}>
      <div className={`overflow-hidden min-h-0 ${innerClassName}`}>{open ? children : lastChildrenRef.current}</div>
    </div>
  );
}
