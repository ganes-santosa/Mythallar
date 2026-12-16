import { useLayoutEffect, useRef } from 'react';

// Full-screen modals that are open right now and use this hook
let openModals = 0;

/**
 * Entrance classes for a full-screen modal: `{ backdrop, panel }`.
 *
 * Opened over the page, the backdrop fades in. Taking the place of another modal (Characters >
 * New Character > Character Builder), the backdrop appears at once, because the old one is removed
 * in the same frame and fading in from nothing lets the page flash through; the panel alone gets
 * the same fade.
 */
export default function useModalEnter(isOpen) {
  const wasOpen = useRef(false);
  const enter = useRef({ backdrop: 'animate-in fade-in', panel: '' });
  if (isOpen && !wasOpen.current) {
    enter.current =
      openModals === 0 ? { backdrop: 'animate-in fade-in', panel: '' } : { backdrop: '', panel: 'animate-in fade-in' };
  }
  wasOpen.current = Boolean(isOpen);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    openModals += 1;
    return () => {
      openModals -= 1;
    };
  }, [isOpen]);

  return enter.current;
}
