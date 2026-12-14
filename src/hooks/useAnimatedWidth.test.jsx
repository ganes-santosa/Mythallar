import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import React from 'react';
import useAnimatedWidth from './useAnimatedWidth';

// jsdom has no layout: the natural width comes from data-natural-width, unless an inline width is set.
let rectSpy;
beforeEach(() => {
  rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
    const inline = parseFloat(this.style.width);
    const width = Number.isFinite(inline) ? inline : Number(this.dataset.naturalWidth || 0);
    return { width, height: 20, top: 0, left: 0, right: width, bottom: 20, x: 0, y: 0 };
  });
});
afterEach(() => {
  rectSpy.mockRestore();
  vi.useRealTimers();
});

function Pill({ on, extra = 0 }) {
  const ref = useAnimatedWidth(on);
  return (
    <button ref={ref} type="button" data-testid="pill" data-natural-width={(on ? 120 : 80) + extra}>
      {on ? 'Show Unequipped' : 'Hide'}
    </button>
  );
}

describe('useAnimatedWidth', () => {
  it('tweens from the old width to the new one when the state changes, then lets go', () => {
    vi.useFakeTimers();
    const { rerender } = render(<Pill on={false} />);
    const pill = screen.getByTestId('pill');
    expect(pill.style.width).toBe('');

    rerender(<Pill on />);
    expect(pill.style.width).toBe('120px');
    expect(pill.style.transition).toContain('width 200ms');
    expect(pill.style.overflow).toBe('hidden');

    // A colour transition ending doesn't stop it (jsdom has no TransitionEvent, so build one)
    const transitionEnd = (propertyName) => {
      const event = new Event('transitionend', { bubbles: true });
      Object.defineProperty(event, 'propertyName', { value: propertyName });
      act(() => {
        pill.dispatchEvent(event);
      });
    };
    transitionEnd('color');
    expect(pill.style.width).toBe('120px');

    // Hands sizing back to layout once the width tween ends
    transitionEnd('width');
    expect(pill.style.width).toBe('');
    expect(pill.style.transition).toBe('');
    expect(pill.style.overflow).toBe('');
  });

  it('falls back to a timer if the transition end never arrives', () => {
    vi.useFakeTimers();
    const { rerender } = render(<Pill on={false} />);
    rerender(<Pill on />);
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByTestId('pill').style.width).toBe('');
  });

  it('does not animate re-renders that keep the same state', () => {
    const { rerender } = render(<Pill on={false} />);
    rerender(<Pill on={false} extra={10} />);
    expect(screen.getByTestId('pill').style.width).toBe('');
  });

  it('skips the tween when the user prefers reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    try {
      const { rerender } = render(<Pill on={false} />);
      rerender(<Pill on />);
      expect(screen.getByTestId('pill').style.width).toBe('');
    } finally {
      window.matchMedia = original;
    }
  });
});
