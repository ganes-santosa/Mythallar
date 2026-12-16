import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import AutoGrowTextarea from './AutoGrowTextarea';

// jsdom has no layout, so the tests say how tall the content "is"
let contentHeight = 0;
let original;
beforeEach(() => {
  original = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'scrollHeight');
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', { configurable: true, get: () => contentHeight });
});
afterEach(() => {
  if (original) Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', original);
  else delete HTMLTextAreaElement.prototype.scrollHeight;
  vi.unstubAllGlobals();
});

function Harness({ initial = '' }) {
  const [value, setValue] = useState(initial);
  return <AutoGrowTextarea aria-label="Description" value={value} onChange={(e) => setValue(e.target.value)} />;
}

describe('AutoGrowTextarea', () => {
  it('is four lines tall when there is little or no text', () => {
    contentHeight = 31;
    render(<Harness />);
    const box = screen.getByLabelText('Description');
    expect(box.style.height).toBe('90px'); // 4 lines * 19.5px + 12px padding
    expect(box).toHaveClass('overflow-y-hidden');
  });

  it('grows to the measured height of its text, whatever the width wraps it to', () => {
    contentHeight = 31;
    render(<Harness />);
    const box = screen.getByLabelText('Description');
    contentHeight = 207;
    fireEvent.change(box, { target: { value: 'A long description that wraps onto many lines in a narrow pane.' } });
    expect(box.style.height).toBe('207px');
    expect(box).toHaveClass('overflow-y-hidden');

    contentHeight = 129;
    fireEvent.change(box, { target: { value: 'Shorter.' } });
    expect(box.style.height).toBe('129px');
  });

  it('stops at sixteen lines and scrolls from there', () => {
    contentHeight = 900;
    render(<Harness initial="Very long" />);
    const box = screen.getByLabelText('Description');
    expect(box.style.height).toBe('324px'); // 16 lines * 19.5px + 12px padding
    expect(box).toHaveClass('overflow-y-auto');
  });

  it('animates height changes, and cannot be dragged to a size that hides text', () => {
    contentHeight = 31;
    render(<Harness />);
    const box = screen.getByLabelText('Description');
    expect(box.className).toMatch(/transition-\[height\]/);
    expect(box).toHaveClass('resize-none');
    // The measuring pass leaves no inline transition override behind
    expect(box.style.transition).toBe('');
  });

  it('measures again when its width changes', () => {
    let resize;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb) { resize = cb; }
        observe() {}
        disconnect() {}
      }
    );
    contentHeight = 100;
    render(<Harness initial="Some text" />);
    const box = screen.getByLabelText('Description');
    expect(box.style.height).toBe('100px');

    contentHeight = 160; // narrower pane, more wrapping
    resize([{ contentRect: { width: 300 } }]);
    resize([{ contentRect: { width: 240 } }]);
    expect(box.style.height).toBe('160px');
  });
});
