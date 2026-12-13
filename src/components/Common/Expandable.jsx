import React, { useRef } from 'react';
import useAccordionMount from '../../hooks/useAccordionMount';

/**
 * Mounts children with the app's accordion expand animation and keeps them
 * mounted while they collapse. `innerClassName` pads the clipped box so rings
 * and shadows inside aren't cut off.
 */
export default function Expandable({ open, children, className = '', innerClassName = '', duration = 200, ...rest }) {
  const { shouldRender, isClosing } = useAccordionMount(open, duration);

  // Keep showing the last content while collapsing
  const lastChildrenRef = useRef(children);
  if (open) lastChildrenRef.current = children;

  if (!shouldRender) return null;

  return (
    <div {...rest} className={`${isClosing ? 'animate-accordion-up' : 'animate-accordion-down'} ${className}`}>
      <div className={`overflow-hidden min-h-0 ${innerClassName}`}>{open ? children : lastChildrenRef.current}</div>
    </div>
  );
}
