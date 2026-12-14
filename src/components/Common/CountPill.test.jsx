import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BookOpen } from 'lucide-react';
import CountPill from './CountPill';

const renderPill = (props = {}) =>
  render(
    <CountPill
      icon={BookOpen}
      label="Prepared"
      count={3}
      max={5}
      countTestId="prepared-count"
      maxLabel="Max Prepared"
      maxRange={[0, 50]}
      onChangeMax={vi.fn()}
      {...props}
    />
  );

describe('CountPill', () => {
  it('is a plain tracker: the pill itself is not a button', () => {
    renderPill();
    const count = screen.getByTestId('prepared-count');
    expect(count).toHaveTextContent('3 /');
    expect(count).toHaveClass('font-bold', 'text-dnd-gold');
    expect(count.parentElement).toHaveClass('text-[11px]');
    expect(count.closest('button')).toBeNull();
    expect(count.closest('[data-testid="count-pill"]')).not.toHaveClass('btn-hover');
    expect(screen.getByTestId('count-pill')).toHaveTextContent('Prepared: 3 / 5');
  });

  it('edits only the max: clicking the max number turns it into an input', () => {
    const onChangeMax = vi.fn();
    renderPill({ onChangeMax });
    const maxButton = screen.getByRole('button', { name: 'Change Max Prepared' });
    expect(maxButton).toHaveTextContent('5');
    // Plain number (no underline), with a tooltip and hover brightening
    expect(maxButton).not.toHaveClass('underline');
    expect(maxButton).toHaveClass('hover:text-white');
    expect(maxButton).toHaveAttribute('title', 'Change max');
    // Written as one line of text, like "3 / 5": the max sits inline on the same baseline as the count
    const line = screen.getByTestId('prepared-count').parentElement;
    expect(line).toContainElement(maxButton);
    expect(maxButton).toHaveClass('inline', 'align-baseline', 'leading-[inherit]');

    fireEvent.click(maxButton);
    const input = screen.getByLabelText('Max Prepared');
    expect(input).toHaveFocus();
    expect(input.closest('button')).toBeNull();
    fireEvent.change(input, { target: { value: '7' } });
    expect(onChangeMax).toHaveBeenLastCalledWith(7);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.queryByLabelText('Max Prepared')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change Max Prepared' })).toBeInTheDocument();
  });

  it('clamps to the range and finishes editing on blur', () => {
    const onChangeMax = vi.fn();
    renderPill({ onChangeMax, maxRange: [1, 20] });
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Prepared' }));
    const input = screen.getByLabelText('Max Prepared');
    fireEvent.change(input, { target: { value: '99' } });
    expect(onChangeMax).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChangeMax).toHaveBeenLastCalledWith(20);
    expect(screen.queryByLabelText('Max Prepared')).not.toBeInTheDocument();
  });

  it('cancels with Escape without changing the max', () => {
    const onChangeMax = vi.fn();
    renderPill({ onChangeMax });
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Prepared' }));
    fireEvent.keyDown(screen.getByLabelText('Max Prepared'), { key: 'Escape' });
    expect(screen.queryByLabelText('Max Prepared')).not.toBeInTheDocument();
    expect(onChangeMax).not.toHaveBeenCalled();
  });

  it('offers Auto while editing a custom max', () => {
    const onResetMax = vi.fn();
    const { rerender } = renderPill({ isCustomMax: false, onResetMax });
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Prepared' }));
    expect(screen.queryByRole('button', { name: 'Reset Max Prepared to Auto' })).not.toBeInTheDocument();

    rerender(
      <CountPill
        icon={BookOpen}
        label="Prepared"
        count={3}
        max={5}
        countTestId="prepared-count"
        maxLabel="Max Prepared"
        maxRange={[0, 50]}
        onChangeMax={vi.fn()}
        isCustomMax
        onResetMax={onResetMax}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reset Max Prepared to Auto' }));
    expect(onResetMax).toHaveBeenCalled();
  });

  it('holds an extra control, like a hint button, inside the pill after the numbers', () => {
    renderPill({ children: <button type="button" aria-label="Hint">?</button> });
    const pill = screen.getByTestId('count-pill');
    const hint = screen.getByRole('button', { name: 'Hint' });
    expect(pill).toContainElement(hint);
    expect(pill.lastElementChild).toContainElement(hint);
  });

  it('shows a fixed max when it cannot be changed', () => {
    renderPill({ onChangeMax: undefined });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByTestId('count-pill')).toHaveTextContent('3 / 5');
  });

  it('flags going over the max in red, count and max alike', () => {
    renderPill({ count: 6 });
    expect(screen.getByTestId('prepared-count')).toHaveClass('text-red-400');
    expect(screen.getByRole('button', { name: 'Change Max Prepared' })).toHaveClass('text-red-400');
  });

  it('can toggle a mode from the pill body, with the max still edited on its own', () => {
    const onToggle = vi.fn();
    const { rerender } = renderPill({ onToggle, toggleLabel: 'Manage Attunement', isActive: false });
    const body = screen.getByRole('button', { name: 'Manage Attunement' });
    expect(body).toBe(screen.getByTestId('count-pill'));
    expect(body).toHaveAttribute('aria-pressed', 'false');
    expect(body).toHaveClass('btn-hover');
    // Changing the max does not toggle the mode
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Prepared' }));
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByLabelText('Max Prepared'), { key: 'Escape' });
    fireEvent.click(body);
    expect(onToggle).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(body, { key: 'Enter' });
    expect(onToggle).toHaveBeenCalledTimes(2);

    rerender(
      <CountPill
        icon={BookOpen}
        label="Prepared"
        count={3}
        max={5}
        countTestId="prepared-count"
        maxLabel="Max Prepared"
        maxRange={[0, 50]}
        onChangeMax={vi.fn()}
        onToggle={onToggle}
        toggleLabel="Manage Attunement"
        isActive
      />
    );
    expect(screen.getByRole('button', { name: 'Manage Attunement' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('count-pill')).toHaveClass('bg-dnd-gold');
  });
});
