import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React, { useRef } from 'react';
import FloatingLayer from './FloatingLayer';

function Harness({ open = true, align }) {
  const anchorRef = useRef(null);
  return (
    <div data-testid="clipper" style={{ overflow: 'hidden' }}>
      <button ref={anchorRef} type="button">Anchor</button>
      <FloatingLayer anchorRef={anchorRef} open={open} align={align} role="menu" aria-label="Test Menu" className="py-1">
        <span>Menu Content</span>
      </FloatingLayer>
    </div>
  );
}

describe('FloatingLayer', () => {
  it('renders outside clipping containers with fixed positioning', () => {
    render(<Harness />);
    const layer = screen.getByRole('menu', { name: 'Test Menu' });
    expect(screen.getByTestId('clipper').contains(layer)).toBe(false);
    expect(layer.style.position).toBe('fixed');
    expect(layer).toHaveAttribute('data-floating-layer');
    expect(layer).toHaveClass('py-1', 'z-[60]');
    expect(screen.getByText('Menu Content')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    render(<Harness open={false} />);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('re-places itself when its content changes after the anchor moved', () => {
    let anchorTop = 100;
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      if (this.textContent === 'Anchor') {
        return { top: anchorTop, bottom: anchorTop + 20, left: 10, right: 110, width: 100, height: 20 };
      }
      return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
    });
    function Live({ label }) {
      const anchorRef = useRef(null);
      return (
        <>
          <button ref={anchorRef} type="button">Anchor</button>
          <FloatingLayer anchorRef={anchorRef} open role="listbox" aria-label="Live">
            <span>{label}</span>
          </FloatingLayer>
        </>
      );
    }
    const { rerender } = render(<Live label="a" />);
    expect(screen.getByRole('listbox').style.top).toBe('124px');

    anchorTop = 200;
    rerender(<Live label="ab" />);
    expect(screen.getByRole('listbox').style.top).toBe('224px');
    rectSpy.mockRestore();
  });

  it('caps its height to the room left in the viewport', () => {
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      if (this.textContent === 'Anchor') {
        return { top: 100, bottom: 120, left: 10, right: 110, width: 100, height: 20 };
      }
      return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
    });
    const innerHeight = window.innerHeight;
    // More room below (180) than above (100), so it opens down and is capped
    window.innerHeight = 300;
    function Capped() {
      const anchorRef = useRef(null);
      return (
        <>
          <button ref={anchorRef} type="button">Anchor</button>
          <FloatingLayer anchorRef={anchorRef} open maxHeight={244} role="listbox" aria-label="Capped">
            <span>x</span>
          </FloatingLayer>
        </>
      );
    }
    render(<Capped />);
    // 300 - 120 below, minus the 4px gap and 8px margin
    expect(screen.getByRole('listbox').style.maxHeight).toBe('168px');
    window.innerHeight = innerHeight;
    rectSpy.mockRestore();
  });

  it('anchors right-aligned layers by their right edge', () => {
    render(<Harness align="right" />);
    const layer = screen.getByRole('menu');
    expect(layer.style.right).not.toBe('');
    expect(layer.style.left).toBe('');
  });
});
