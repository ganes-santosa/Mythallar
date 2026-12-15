import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import React from 'react';
import SpellList from './SpellList';

describe('SpellList', () => {
  it('fills remaining pane height instead of 100% so the scroll track is not clipped', () => {
    const { container } = render(<SpellList spells={[]} />);
    const root = container.firstChild;
    expect(root).toHaveClass('flex-1', 'min-h-0');
    expect(root).not.toHaveClass('h-full');
  });

  it('allows collapsing and expanding individual level accordions independently', () => {
    const spells = [
      { id: 'fire-bolt', name: 'Fire Bolt', level: 0 },
      { id: 'shield', name: 'Shield', level: 1 },
      { id: 'misty-step', name: 'Misty Step', level: 2 },
    ];

    const { getByRole, getByTestId, queryByText } = render(<SpellList spells={spells} />);

    // Initially all levels open
    expect(queryByText('Fire Bolt')).toBeInTheDocument();
    expect(queryByText('Shield')).toBeInTheDocument();
    expect(queryByText('Misty Step')).toBeInTheDocument();

    // Toggle Cantrips closed
    const cantripsBtn = getByRole('button', { name: /Cantrips/i });
    expect(cantripsBtn).toHaveAttribute('aria-expanded', 'true');
    expect(getByTestId('level-content-0')).toHaveClass('grid-rows-[1fr]');

    fireEvent.click(cantripsBtn);

    // Cantrip collapsed with animation classes, but 1st and 2nd level spells remain open
    expect(cantripsBtn).toHaveAttribute('aria-expanded', 'false');
    expect(getByTestId('level-content-0')).toHaveClass('grid-rows-[0fr]');
    expect(getByTestId('level-content-1')).toHaveClass('grid-rows-[1fr]');
    expect(getByTestId('level-content-2')).toHaveClass('grid-rows-[1fr]');

    // Toggle 1st Level closed
    const lvl1Btn = getByRole('button', { name: /1st Level Spells/i });
    expect(lvl1Btn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(lvl1Btn);

    expect(cantripsBtn).toHaveAttribute('aria-expanded', 'false');
    expect(lvl1Btn).toHaveAttribute('aria-expanded', 'false');
    expect(getByTestId('level-content-0')).toHaveClass('grid-rows-[0fr]');
    expect(getByTestId('level-content-1')).toHaveClass('grid-rows-[0fr]');
    expect(getByTestId('level-content-2')).toHaveClass('grid-rows-[1fr]');

    // Toggle Cantrips back open
    fireEvent.click(cantripsBtn);
    expect(cantripsBtn).toHaveAttribute('aria-expanded', 'true');
    expect(lvl1Btn).toHaveAttribute('aria-expanded', 'false');
    expect(getByTestId('level-content-0')).toHaveClass('grid-rows-[1fr]');
    expect(getByTestId('level-content-1')).toHaveClass('grid-rows-[0fr]');
    expect(getByTestId('level-content-2')).toHaveClass('grid-rows-[1fr]');
  });

  describe('windowing (browsers with IntersectionObserver)', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({
      id: `spell-${i}`,
      name: `Spell ${String(i).padStart(3, '0')}`,
      level: 1,
    }));
    let observers;
    const stubWidth = (isPhone) =>
      vi.stubGlobal(
        'matchMedia',
        vi.fn().mockImplementation((query) => ({
          matches: isPhone && query === '(max-width: 767px)',
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
        }))
      );
    const installObserver = ({ isPhone = true } = {}) => {
      stubWidth(isPhone);
      observers = [];
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback, options) {
            this.callback = callback;
            this.options = options;
            this.targets = new Set();
            observers.push(this);
          }
          observe(el) { this.targets.add(el); }
          unobserve(el) { this.targets.delete(el); }
          disconnect() { this.targets.clear(); }
        }
      );
    };
    const report = (container, changes) => {
      const observer = observers[observers.length - 1];
      act(() => {
        observer.callback(
          changes.map(([key, isIntersecting, height]) => ({
            target: container.querySelector(`[data-chunk="${key}"]`),
            isIntersecting,
            boundingClientRect: { height },
          }))
        );
      });
    };
    afterEach(() => vi.unstubAllGlobals());

    it('renders every card when the browser cannot observe the list', () => {
      const { container, queryByText } = render(<SpellList spells={many} />);
      expect(queryByText('Spell 000')).toBeInTheDocument();
      expect(queryByText('Spell 099')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="spell-chunk-placeholder"]')).toBeNull();
    });

    it('renders every card at desktop width, where the scrollbar and find-in-page are used', () => {
      installObserver({ isPhone: false });
      const { container, queryByText } = render(<SpellList spells={many} />);
      expect(queryByText('Spell 000')).toBeInTheDocument();
      expect(queryByText('Spell 099')).toBeInTheDocument();
      expect(container.querySelector('[data-testid="spell-chunk-placeholder"]')).toBeNull();
      expect(observers).toHaveLength(0);
    });

    it('starts with the first cards only and keeps the height of the rest', () => {
      installObserver();
      const { container, queryByText } = render(<SpellList spells={many} />);
      expect(queryByText('Spell 000')).toBeInTheDocument();
      expect(queryByText('Spell 039')).toBeInTheDocument();
      expect(queryByText('Spell 040')).not.toBeInTheDocument();
      expect(queryByText('Spell 099')).not.toBeInTheDocument();
      // The group header still counts every spell.
      expect(queryByText('100 spells')).toBeInTheDocument();

      const placeholders = container.querySelectorAll('[data-testid="spell-chunk-placeholder"]');
      expect(placeholders).toHaveLength(3);
      // 20 cards of 54px with 4px gaps
      placeholders.forEach((el) => expect(el.style.height).toBe('1156px'));
      // Only the strip next to rendered cards animates its dots.
      expect([...placeholders].map((el) => el.dataset.loading)).toEqual(['true', 'false', 'false']);

      const observer = observers[observers.length - 1];
      expect(observer.options.root).toBe(container.querySelector('[data-testid="spell-list-scroll"]'));
      expect(observer.targets.size).toBe(5);
    });

    it('renders a strip when it nears the viewport and drops one that leaves, keeping its measured height', () => {
      installObserver();
      const { container, queryByText } = render(<SpellList spells={many} />);

      report(container, [
        ['1:0', false, 1300],
        ['1:1', true, 1156],
        ['1:2', true, 1156],
      ]);

      expect(queryByText('Spell 000')).not.toBeInTheDocument();
      expect(queryByText('Spell 020')).toBeInTheDocument();
      expect(queryByText('Spell 040')).toBeInTheDocument();
      expect(queryByText('Spell 060')).not.toBeInTheDocument();
      expect(container.querySelector('[data-chunk="1:0"]').style.height).toBe('1300px');
      expect(container.querySelector('[data-chunk="1:0"]').dataset.loading).toBe('true');
      expect(container.querySelector('[data-chunk="1:3"]').dataset.loading).toBe('true');
      expect(container.querySelector('[data-chunk="1:4"]').dataset.loading).toBe('false');
    });

    it('keeps the strip that holds the expanded spell even when it leaves the viewport', () => {
      installObserver();
      const { container, getByText, queryByText } = render(<SpellList spells={many} />);
      fireEvent.click(getByText('Spell 005'));
      report(container, [['1:0', false, 1500]]);
      expect(queryByText('Spell 005')).toBeInTheDocument();
      expect(container.querySelector('[data-chunk="1:0"]').style.height).toBe('');
    });
  });
});
