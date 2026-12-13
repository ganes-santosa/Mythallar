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
