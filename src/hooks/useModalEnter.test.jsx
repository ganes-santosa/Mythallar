import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import useModalEnter from './useModalEnter';

function Modal({ isOpen, id }) {
  const enter = useModalEnter(isOpen);
  if (!isOpen) return null;
  return (
    <div data-testid={id} className={enter.backdrop}>
      <div data-testid={`${id}-panel`} className={enter.panel} />
    </div>
  );
}
const App = ({ open }) => (
  <>
    <Modal id="a" isOpen={open === 'a'} />
    {open === 'b' && <Modal id="b" isOpen />}
  </>
);

describe('useModalEnter', () => {
  it('fades a modal in when it opens over the page', () => {
    render(<App open="a" />);
    expect(screen.getByTestId('a')).toHaveClass('animate-in', 'fade-in');
    expect(screen.getByTestId('a-panel').className).toBe('');
  });

  it('keeps the backdrop and fades only the panel when a modal takes the place of another', () => {
    const { rerender } = render(<App open="a" />);
    rerender(<App open="b" />);
    expect(screen.getByTestId('b')).not.toHaveClass('animate-in');
    expect(screen.getByTestId('b-panel')).toHaveClass('animate-in', 'fade-in');
    // Going back does the same
    rerender(<App open="a" />);
    expect(screen.getByTestId('a')).not.toHaveClass('animate-in');
    expect(screen.getByTestId('a-panel')).toHaveClass('animate-in', 'fade-in');
  });

  it('fades in again after every modal was closed', () => {
    const { rerender } = render(<App open="a" />);
    rerender(<App open="b" />);
    rerender(<App open={null} />);
    rerender(<App open="b" />);
    expect(screen.getByTestId('b')).toHaveClass('animate-in', 'fade-in');
    expect(screen.getByTestId('b-panel').className).toBe('');
  });
});
