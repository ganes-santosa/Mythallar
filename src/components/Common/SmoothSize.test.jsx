import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import React from 'react';
import SmoothSize from './SmoothSize';

describe('SmoothSize', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders children with natural styles on initial mount without inline height override', () => {
    const { container } = render(
      <SmoothSize watchKey="step-1" className="test-card">
        <div>Initial Content</div>
      </SmoothSize>
    );

    const el = container.firstElementChild;
    expect(el).toHaveClass('test-card');
    expect(screen.getByText('Initial Content')).toBeInTheDocument();
    // Initially no fixed height style applied
    expect(el.style.height).toBe('');
  });

  it('animates height when watchKey changes and offsetHeight changes', () => {
    let mockHeight = 340;
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    );
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get: () => mockHeight,
    });

    try {
      const { container, rerender } = render(
        <SmoothSize watchKey="simic-hybrid" duration={300}>
          <div>Simic Hybrid Long Content</div>
        </SmoothSize>
      );

      const el = container.firstElementChild;

      // Re-render with new species and shorter height
      mockHeight = 180;
      rerender(
        <SmoothSize watchKey="siren" duration={300}>
          <div>Siren Short Content</div>
        </SmoothSize>
      );

      // Should have started transition to 180px
      expect(el.style.overflow).toBe('hidden');
      expect(el.style.height).toBe('180px');
      expect(el.style.transition).toContain('height 300ms');

      // After animation duration completes, inline styles reset to clean auto
      act(() => {
        vi.advanceTimersByTime(360);
      });

      expect(el.style.height).toBe('');
      expect(el.style.overflow).toBe('');
    } finally {
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight);
      } else {
        delete HTMLElement.prototype.offsetHeight;
      }
    }
  });

  it('handles array watchKey serialization cleanly', () => {
    let mockHeight = 200;
    const originalOffsetHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'offsetHeight'
    );
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get: () => mockHeight,
    });

    try {
      const { container, rerender } = render(
        <SmoothSize watchKey={['wizard', false, 2]} duration={250}>
          <div>Wizard Content</div>
        </SmoothSize>
      );

      const el = container.firstElementChild;

      // Toggle starting features: watchKey changes
      mockHeight = 350;
      rerender(
        <SmoothSize watchKey={['wizard', true, 2]} duration={250}>
          <div>Wizard Expanded Content</div>
        </SmoothSize>
      );

      expect(el.style.height).toBe('350px');
      expect(el.style.transition).toContain('height 250ms');
    } finally {
      if (originalOffsetHeight) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight);
      } else {
        delete HTMLElement.prototype.offsetHeight;
      }
    }
  });

  it('passes extra attributes such as data-testid to its container', () => {
    const { getByTestId } = render(
      <SmoothSize data-testid="sizer" className="p-1">
        <span>Child</span>
      </SmoothSize>
    );
    expect(getByTestId('sizer')).toHaveClass('p-1');
    expect(getByTestId('sizer')).toHaveTextContent('Child');
  });

  describe('without a watchKey (follows its content)', () => {
    let observers;
    beforeEach(() => {
      observers = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback) {
            this.callback = callback;
            this.targets = [];
            observers.push(this);
          }
          observe(el) { this.targets.push(el); }
          disconnect() { this.targets = []; }
        }
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    const resizeTo = (observer, height) =>
      act(() => observer.callback([{ borderBoxSize: [{ blockSize: height }], contentRect: { height } }]));

    it('watches an inner wrapper, not the box it animates, so its own animation cannot re-trigger it', () => {
      const { getByTestId } = render(
        <SmoothSize data-testid="sizer" duration={160}>
          <p>Content</p>
        </SmoothSize>
      );
      const container = getByTestId('sizer');
      const [observer] = observers;
      expect(observer.targets).toHaveLength(1);
      expect(observer.targets[0]).not.toBe(container);
      expect(observer.targets[0].parentElement).toBe(container);
      expect(observer.targets[0]).toHaveTextContent('Content');
    });

    it('eases from the old height to the new one, then lets go', () => {
      vi.useFakeTimers();
      try {
        const { getByTestId } = render(
          <SmoothSize data-testid="sizer" duration={160}>
            <p>Content</p>
          </SmoothSize>
        );
        const container = getByTestId('sizer');
        const [observer] = observers;

        resizeTo(observer, 140); // first report: just remember it
        expect(container.style.height).toBe('');

        resizeTo(observer, 160);
        expect(container.style.height).toBe('160px');
        expect(container.style.transition).toContain('height 160ms');
        expect(container.style.overflow).toBe('hidden');

        // Nothing is left behind once the animation is over, even if transitionend never fires
        act(() => vi.advanceTimersByTime(300));
        expect(container.style.height).toBe('');
        expect(container.style.overflow).toBe('');
        expect(container.style.transition).toBe('');

        // A change too small to see is not animated
        resizeTo(observer, 161);
        expect(container.style.height).toBe('');
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
