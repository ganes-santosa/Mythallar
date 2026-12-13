import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import useFlipList from './useFlipList';

// jsdom has no layout: each row reports its list index * 30 as offsetTop, and the
// list itself is every row's offsetParent.
function List({ ids }) {
  const { containerRef, register } = useFlipList();
  return (
    <div ref={containerRef} data-testid="list">
      {ids.map((id, index) => (
        <div key={id} ref={register(id)} data-testid={`row-${id}`} data-top={index * 30}>
          {id}
        </div>
      ))}
    </div>
  );
}

describe('useFlipList', () => {
  let animate;
  const originals = {};

  beforeEach(() => {
    animate = vi.fn(() => ({ cancel: vi.fn(), finished: Promise.resolve() }));
    originals.animate = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = animate;
    for (const prop of ['offsetTop', 'offsetLeft', 'offsetParent']) {
      originals[prop] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    }
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get() {
        return Number(this.dataset.top || 0);
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetLeft', { configurable: true, get: () => 0 });
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
      configurable: true,
      get() {
        return this.parentElement;
      },
    });
  });

  afterEach(() => {
    HTMLElement.prototype.animate = originals.animate;
    for (const prop of ['offsetTop', 'offsetLeft', 'offsetParent']) {
      if (originals[prop]) Object.defineProperty(HTMLElement.prototype, prop, originals[prop]);
    }
  });

  it('does not animate the first render', () => {
    render(<List ids={['a', 'b', 'c']} />);
    expect(animate).not.toHaveBeenCalled();
  });

  it('slides rows from their old position to the new one when the order changes', () => {
    const { rerender } = render(<List ids={['a', 'b', 'c']} />);
    rerender(<List ids={['c', 'a', 'b']} />);

    const calls = animate.mock.calls;
    const byRow = new Map(animate.mock.contexts.map((el, i) => [el.dataset.testid, calls[i]]));
    // c moved up from 60 to 0, so it starts 60px lower
    expect(byRow.get('row-c')[0][0].transform).toBe('translate(0px, 60px)');
    expect(byRow.get('row-c')[0][1].transform).toBe('none');
    // a moved down from 0 to 30, so it starts 30px higher
    expect(byRow.get('row-a')[0][0].transform).toBe('translate(0px, -30px)');
  });

  it('fades in rows that appear after the first render', () => {
    const { rerender } = render(<List ids={['a', 'b']} />);
    rerender(<List ids={['a', 'b', 'd']} />);
    const index = animate.mock.contexts.findIndex((el) => el.dataset.testid === 'row-d');
    expect(index).toBeGreaterThanOrEqual(0);
    expect(animate.mock.calls[index][0][0].opacity).toBe(0);
  });

  it('does not animate layout shifts when the list itself did not change', () => {
    // Something above the rows grew (e.g. a form expanding): positions change, order does not.
    function Shifted({ offset }) {
      const { containerRef, register } = useFlipList();
      return (
        <div ref={containerRef}>
          {['a', 'b'].map((id, index) => (
            <div key={id} ref={register(id)} data-top={offset + index * 30}>
              {id}
            </div>
          ))}
        </div>
      );
    }
    const { rerender } = render(<Shifted offset={0} />);
    rerender(<Shifted offset={40} />);
    expect(animate).not.toHaveBeenCalled();
  });

  it('leaves rows that did not move alone', () => {
    const { rerender } = render(<List ids={['a', 'b']} />);
    rerender(<List ids={['a', 'b']} />);
    expect(animate).not.toHaveBeenCalled();
  });
});
