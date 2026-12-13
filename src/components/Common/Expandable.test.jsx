import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import Expandable from './Expandable';

describe('Expandable', () => {
  it('expands its content with the accordion animation', () => {
    render(
      <Expandable open data-testid="box" innerClassName="p-0.5">
        <span>Content</span>
      </Expandable>
    );
    expect(screen.getByTestId('box')).toHaveClass('animate-accordion-down');
    expect(screen.getByText('Content').parentElement).toHaveClass('overflow-hidden', 'p-0.5');
  });

  it('mounts in the same commit it opens, so a parent effect can measure it', () => {
    const seen = [];
    function Parent({ open }) {
      const ref = React.useRef(null);
      React.useEffect(() => {
        if (open) seen.push(ref.current);
      }, [open]);
      return (
        <Expandable open={open} outerRef={ref}>
          <span>Content</span>
        </Expandable>
      );
    }
    const { rerender } = render(<Parent open={false} />);
    rerender(<Parent open />);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBeInstanceOf(HTMLElement);
    expect(seen[0]).toHaveClass('animate-accordion-down');
  });

  it('renders nothing when closed', () => {
    const { rerender } = render(
      <Expandable open={false} data-testid="box">
        <span>Content</span>
      </Expandable>
    );
    expect(screen.queryByTestId('box')).not.toBeInTheDocument();
    rerender(
      <Expandable open data-testid="box">
        <span>Content</span>
      </Expandable>
    );
    expect(screen.getByText('Content')).toBeInTheDocument();
  });
});
