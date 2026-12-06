import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import SpellbookCard, { PreparedBookmarkStrip } from './SpellbookCard';

const spell = { id: 'fireball', name: 'Fireball', level: 3, time: '1 action', range: '150 feet' };

describe('PreparedBookmarkStrip', () => {
  it('glows ivory when prepared', () => {
    render(<PreparedBookmarkStrip isPrepared />);
    expect(screen.getByTestId('prepared-bookmark-strip')).toHaveClass('bg-[#EFE9E0]');
  });

  it('stays faint when unprepared', () => {
    render(<PreparedBookmarkStrip isPrepared={false} />);
    expect(screen.getByTestId('prepared-bookmark-strip')).toHaveClass('bg-white/10');
  });

  it('is used by the full spell card', () => {
    render(<SpellbookCard spell={spell} isPrepared onTogglePrepare={vi.fn()} onCast={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByTestId('prepared-bookmark-strip')).toHaveClass('bg-[#EFE9E0]');
  });

  it('greys out spell and removes Cast and Prepare buttons when isUnderlevel is true', () => {
    render(
      <SpellbookCard
        spell={spell}
        isPrepared={false}
        isUnderlevel={true}
        onTogglePrepare={vi.fn()}
        onCast={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    const title = screen.getByText('Fireball');
    expect(title).toHaveClass('text-slate-500');
    expect(screen.queryByLabelText(/Quick-Cast Fireball/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Toggle Prepared for Fireball/i)).not.toBeInTheDocument();
  });

  it('keeps compact single-row actions with icon-only labels on mobile and moves Remove to expanded state', () => {
    const hasteSpell = {
      id: 'haste',
      name: 'Haste',
      level: 3,
      time: '1 action',
      range: '30 feet',
      concentration: true,
    };
    const onRemove = vi.fn();
    render(
      <SpellbookCard
        spell={hasteSpell}
        isPrepared={false}
        onTogglePrepare={vi.fn()}
        onCast={vi.fn()}
        onRemove={onRemove}
      />
    );

    const actionsBar = screen.getByTestId('spellbook-card-actions-haste');
    expect(actionsBar).toHaveClass('flex', 'items-center', 'flex-shrink-0');
    expect(actionsBar).not.toHaveClass('col-span-2');

    // Prepare & Cast text labels collapse on < sm
    expect(screen.getByText('Prepare')).toHaveClass('hidden', 'sm:inline');
    expect(screen.getByText('Cast')).toHaveClass('hidden', 'sm:inline');

    // Remove button is hidden while collapsed
    expect(screen.queryByLabelText(/Remove Haste from spellbook/i)).not.toBeInTheDocument();

    // Expanding reveals Remove button with two-click confirm
    fireEvent.click(screen.getByText('Haste'));
    const removeBtn = screen.getByLabelText(/Remove Haste from spellbook/i);
    expect(removeBtn).toBeInTheDocument();
    fireEvent.click(removeBtn);
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(/Click again to remove Haste/i));
    expect(onRemove).toHaveBeenCalledWith('haste');
  });

  it('culls secondary tags on mobile when collapsed while keeping primary tag visible, and shows all when expanded', () => {
    const dualTagSpell = {
      id: 'booming-blade',
      name: 'Booming Blade',
      level: 0,
      time: '1 action',
      range: 'Self',
      variantEra: 'Legacy',
      variantSource: 'TCE',
    };
    render(
      <SpellbookCard
        spell={dualTagSpell}
        isPrepared={false}
        onTogglePrepare={vi.fn()}
        onCast={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    const eraTag = screen.getByText('Legacy');
    const sourceTag = screen.getByText('TCE');
    expect(eraTag).toHaveClass('flex');
    expect(eraTag).not.toHaveClass('hidden');
    expect(sourceTag).toHaveClass('hidden', 'sm:flex');

    // Expanding shows both tags even on mobile
    fireEvent.click(screen.getByText('Booming Blade'));
    expect(screen.getByText('TCE')).toHaveClass('flex');
    expect(screen.getByText('TCE')).not.toHaveClass('hidden');
  });
});
