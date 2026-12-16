import React, { useState, useRef } from 'react';
import { CircleCheck, TriangleAlert, CircleX } from 'lucide-react';

// Every toast shows one of three icons: a green check (it worked), a yellow exclamation (it worked,
// but mind this) or a red x (it did not work). Any other or missing type shows the check.
const TOAST_ICONS = {
  success: { Icon: CircleCheck, color: 'text-emerald-400' },
  warning: { Icon: TriangleAlert, color: 'text-amber-400' },
  error: { Icon: CircleX, color: 'text-red-400' },
};

const SWIPE_THRESHOLD = 60;

export default function ToastBanner({ toast, onDismiss, className = '' }) {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(null);
  const activePointerIdRef = useRef(null);
  const dragOffsetRef = useRef(0);

  if (!toast) return null;

  const handlePointerDown = (e) => {
    if (activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId ?? 0;
    startXRef.current = typeof e.clientX === 'number' ? e.clientX : 0;
    dragOffsetRef.current = 0;
    isDraggingRef.current = true;
    setDragOffset(0);
    setIsDragging(true);

    if (e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in environments where pointer capture is unsupported
      }
    }
  };

  const handlePointerMove = (e) => {
    const pointerId = e.pointerId ?? 0;
    if (!isDraggingRef.current || startXRef.current === null || pointerId !== activePointerIdRef.current) return;
    const currentX = typeof e.clientX === 'number' ? e.clientX : startXRef.current;
    const diff = currentX - startXRef.current;
    dragOffsetRef.current = diff;
    setDragOffset(diff);
  };

  const handlePointerUp = (e) => {
    const pointerId = e.pointerId ?? 0;
    if (pointerId !== activePointerIdRef.current) return;
    const currentX = typeof e.clientX === 'number' ? e.clientX : undefined;
    const finalDiff = (currentX !== undefined && startXRef.current !== null)
      ? (currentX - startXRef.current)
      : dragOffsetRef.current;

    isDraggingRef.current = false;
    setIsDragging(false);
    startXRef.current = null;
    activePointerIdRef.current = null;
    dragOffsetRef.current = 0;

    if (Math.abs(finalDiff) >= SWIPE_THRESHOLD) {
      onDismiss?.();
    } else {
      setDragOffset(0);
    }
  };

  const handlePointerCancel = (e) => {
    const pointerId = e.pointerId ?? 0;
    if (pointerId !== activePointerIdRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    startXRef.current = null;
    activePointerIdRef.current = null;
    dragOffsetRef.current = 0;
    setDragOffset(0);
  };

  const toastKind = TOAST_ICONS[toast.type] ? toast.type : 'success';
  const { Icon: ToastIcon, color: toastIconColor } = TOAST_ICONS[toastKind];

  const offsetValue = Number.isFinite(dragOffset) ? Math.abs(dragOffset) : 0;
  const opacity = Math.max(0.2, 1 - offsetValue / 200);

  return (
    <div
      role="status"
      aria-live="polite"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      style={{
        transform: `translateX(${dragOffset}px)`,
        opacity: isDragging ? opacity : 1,
        touchAction: 'pan-y',
        transition: isDragging ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s ease',
      }}
      className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg shadow-2xl text-xs font-semibold select-none cursor-grab active:cursor-grabbing bg-dnd-card ${className}`}
    >
      <ToastIcon size={16} data-testid={`toast-icon-${toastKind}`} className={`${toastIconColor} shrink-0`} />
      <span className="text-slate-100">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            // Dismiss first so the action can show its own toast
            onDismiss?.();
            toast.action.onClick?.();
          }}
          className="ml-1 px-2 py-1 rounded-md bg-dnd-panel text-dnd-gold font-bold cursor-pointer btn-hover"
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
