import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import useFlipList from './useFlipList';

// jsdom has no layout: each row reports its list index * 30 as offsetTop, and the
// list itself is every row's offsetParent.
function List({ ids }) {
  const { containerRef, register } = useFlipList();
  return (
    <div ref={containerRef} data-testid="list" data-height={ids.length * 30}>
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
    for (const prop of ['offsetTop', 'offsetLeft', 'offsetParent', 'offsetWidth', 'offsetHeight']) {
      originals[prop] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    }
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 200 });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        return Number(this.dataset.height || 0);
      },
    });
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
    for (const prop of ['offsetTop', 'offsetLeft', 'offsetParent', 'offsetWidth', 'offsetHeight']) {
      if (originals[prop]) Object.defineProperty(HTMLElement.prototype, prop, originals[prop]);
    }
  });

  const containerHeightCall = (list) => {
    const index = animate.mock.contexts.indexOf(list);
    return index === -1 ? null : animate.mock.calls[index];
  };

  it('tweens the container height when rows leave, so whatever sits below glides up instead of snapping', async () => {
    let finishHeight;
    animate.mockImplementation(function animateEl(keyframes) {
      const finished = 'height' in keyframes[0] ? new Promise((resolve) => { finishHeight = resolve; }) : Promise.resolve();
      return { cancel: vi.fn(), finished };
    });
    const { rerender, getByTestId } = render(<List ids={['a', 'b', 'c']} />);
    rerender(<List ids={['a']} />);

    const list = getByTestId('list');
    const call = containerHeightCall(list);
    expect(call[0]).toEqual([{ height: '90px' }, { height: '30px' }]);
    expect(call[1].duration).toBe(300);
    // Clipped while it shrinks, so the fading rows fold away inside it
    expect(list.style.overflow).toBe('clip');

    finishHeight();
    await Promise.resolve();
    await Promise.resolve();
    expect(list.style.overflow).toBe('');
  });

  it('tweens the container height when rows appear, too', () => {
    const { rerender, getByTestId } = render(<List ids={['a']} />);
    rerender(<List ids={['a', 'b']} />);
    expect(containerHeightCall(getByTestId('list'))[0]).toEqual([{ height: '30px' }, { height: '60px' }]);
  });

  it('does not tween the container when the list did not change', () => {
    const { rerender, getByTestId } = render(<List ids={['a', 'b']} />);
    rerender(<List ids={['a', 'b']} />);
    expect(containerHeightCall(getByTestId('list'))).toBeNull();
  });

  it('fades out rows that leave, in place, while the rest slide up: the reverse of a row appearing', async () => {
    let finishExit;
    animate.mockImplementation(function animateRow(keyframes) {
      const isExit = keyframes[0].opacity === 1 && keyframes[1].opacity === 0;
      const finished = isExit ? new Promise((resolve) => { finishExit = resolve; }) : Promise.resolve();
      return { cancel: vi.fn(), finished };
    });

    const { rerender, getByTestId, queryByTestId } = render(<List ids={['a', 'b', 'c']} />);
    rerender(<List ids={['a', 'c']} />);

    // b is gone from the list, but a non-interactive ghost of it stays at its old spot to fade out
    expect(queryByTestId('row-b')).not.toBeInTheDocument();
    const ghost = getByTestId('list').querySelector('[data-flip-leaving]');
    expect(ghost).not.toBeNull();
    expect(ghost).toHaveTextContent('b');
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    expect(ghost.style.position).toBe('absolute');
    expect(ghost.style.top).toBe('30px');
    expect(ghost.style.width).toBe('200px');
    expect(ghost.style.pointerEvents).toBe('none');

    const ghostCall = animate.mock.calls[animate.mock.contexts.indexOf(ghost)];
    expect(ghostCall[0]).toEqual([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'scale(0.97)' },
    ]);

    // c slides up from 60 into b's old spot at the same time
    const cCall = animate.mock.calls[animate.mock.contexts.findIndex((el) => el.dataset.testid === 'row-c')];
    expect(cCall[0][0].transform).toBe('translate(0px, 30px)');

    // The ghost is removed once it has faded
    finishExit();
    await Promise.resolve();
    await Promise.resolve();
    expect(getByTestId('list').querySelector('[data-flip-leaving]')).toBeNull();
  });

  it('drops a fading ghost at once if its row comes back', () => {
    animate.mockImplementation(() => ({ cancel: vi.fn(), finished: new Promise(() => {}) }));
    const { rerender, getByTestId } = render(<List ids={['a', 'b']} />);
    rerender(<List ids={['a']} />);
    expect(getByTestId('list').querySelector('[data-flip-leaving]')).not.toBeNull();
    rerender(<List ids={['a', 'b']} />);
    expect(getByTestId('list').querySelector('[data-flip-leaving]')).toBeNull();
    expect(getByTestId('row-b')).toBeInTheDocument();
  });

  it('leaves no ghost when animations are unavailable', () => {
    HTMLElement.prototype.animate = undefined;
    const { rerender, getByTestId } = render(<List ids={['a', 'b']} />);
    rerender(<List ids={['a']} />);
    expect(getByTestId('list').querySelector('[data-flip-leaving]')).toBeNull();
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
