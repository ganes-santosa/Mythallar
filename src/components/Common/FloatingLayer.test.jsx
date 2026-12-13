import { describe, it, expect } from 'vitest';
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

  it('anchors right-aligned layers by their right edge', () => {
    render(<Harness align="right" />);
    const layer = screen.getByRole('menu');
    expect(layer.style.right).not.toBe('');
    expect(layer.style.left).toBe('');
  });
});
