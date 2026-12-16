import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import ItemsCard from '../CharacterSheet/ItemsCard';

const weaponBlock = (overrides = {}) => ({
  baseItem: 'Rapier',
  kind: 'Rapier',
  category: 'martial',
  attackType: 'melee',
  damage: '1d8',
  versatileDamage: '',
  damageType: 'piercing',
  range: null,
  properties: ['finesse'],
  mastery: 'vex',
  magicBonus: 0,
  ability: 'auto',
  proficient: 'auto',
  miscToHit: 0,
  miscDamage: 0,
  save: null,
  ...overrides,
});

const ITEMS = [
  { id: 'w1', name: 'Rapier', category: 'gear', color: 'slate', quantity: 1, note: '', equipped: true, weapon: weaponBlock() },
  { id: 'w2', name: 'Staff of Power', category: 'magic', color: 'purple', quantity: 1, note: 'A magic staff.', equipped: false, weapon: weaponBlock({ baseItem: 'Quarterstaff', kind: 'Quarterstaff', category: 'simple', damage: '1d6', damageType: 'bludgeoning', properties: ['versatile'], versatileDamage: '1d8', mastery: 'topple', magicBonus: 2 }) },
  { id: 'i1', name: 'Rope', category: 'gear', color: 'slate', quantity: 1, note: '' },
];

describe('Inventory weapon display', () => {
  it('marks weapon cards with a sword icon showing equipped state and short stats', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);

    const rapier = screen.getByTestId('item-chip-w1');
    expect(within(rapier).getByTestId('weapon-icon')).toHaveAttribute('title', 'Equipped');
    expect(within(rapier).getByTestId('weapon-icon').getAttribute('class')).toContain('text-dnd-gold');
    expect(within(rapier).getByText('1d8 · Vex')).toBeInTheDocument();

    const staff = screen.getByTestId('item-chip-w2');
    expect(within(staff).getByTestId('weapon-icon')).toHaveAttribute('title', 'Not Equipped');
    expect(within(staff).getByTestId('weapon-icon').getAttribute('class')).toContain('text-slate-600');

    const rope = screen.getByTestId('item-chip-i1');
    expect(within(rope).queryByTestId('weapon-icon')).not.toBeInTheDocument();
  });

  it('shows weapon stats and an Equip toggle in the detail card', () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={ITEMS} onUpdateItems={handleUpdate} />);

    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const card = screen.getByTestId('item-viewer-card');
    // Stats are tag chips at the top of the details card, without a divider above them
    const extra = within(within(card).getByTestId('item-viewer-body')).getByTestId('item-viewer-tags');
    expect(extra).not.toHaveClass('border-t');
    expect(within(extra).getAllByTestId('weapon-tag').map((t) => t.textContent)).toEqual([
      'Simple Melee',
      '+2',
      '1d6 / 1d8 Bludgeoning',
      'Versatile',
    ]);
    // No mastery chip; the rules only show, as a section, once the kind is mastered
    expect(within(card).queryByText(/Mastery:/)).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'Equip Staff of Power' }));
    const updated = handleUpdate.mock.calls[0][0];
    expect(updated.find((i) => i.id === 'w2').equipped).toBe(true);
    expect(updated.find((i) => i.id === 'w1').equipped).toBe(true);
  });

  it('shows the mastery rules under the notes instead of a chip for a mastered weapon', () => {
    render(
      <ItemsCard
        items={ITEMS}
        weaponMastery={{ kinds: ['Quarterstaff'], maxOverride: null }}
        onUpdateItems={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const card = screen.getByTestId('item-viewer-card');
    expect(within(card).getAllByTestId('weapon-tag').map((t) => t.textContent)).not.toContain('Mastery: Topple');
    const section = within(card).getByTestId('weapon-mastery-section');
    expect(within(section).getByText('Mastery: Topple')).toBeInTheDocument();
    expect(section).toHaveTextContent(/Prone condition/);
  });

  it('masters a weapon from the Master button in the Items detail card', () => {
    const onUpdateWeaponMastery = vi.fn();
    const { rerender } = render(
      <ItemsCard
        items={ITEMS}
        weaponMastery={{ kinds: ['Dagger'], maxOverride: 2 }}
        onUpdateItems={vi.fn()}
        onUpdateWeaponMastery={onUpdateWeaponMastery}
      />
    );
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const card = screen.getByTestId('item-viewer-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Master Staff of Power' }));
    expect(onUpdateWeaponMastery).toHaveBeenLastCalledWith({ kinds: ['Dagger', 'Quarterstaff'], maxOverride: 2 });

    rerender(
      <ItemsCard
        items={ITEMS}
        weaponMastery={{ kinds: ['Dagger', 'Quarterstaff'], maxOverride: 2 }}
        onUpdateItems={vi.fn()}
        onUpdateWeaponMastery={onUpdateWeaponMastery}
      />
    );
    const mastered = within(screen.getByTestId('item-viewer-card')).getByRole('button', { name: 'Unmaster Staff of Power' });
    expect(mastered).toHaveTextContent('Mastered');
    fireEvent.click(mastered);
    expect(onUpdateWeaponMastery).toHaveBeenLastCalledWith({ kinds: ['Dagger'], maxOverride: 2 });
  });

  it('offers no Master button without a mastery updater or when mastery is off', () => {
    const { unmount } = render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    expect(screen.queryByRole('button', { name: 'Master Staff of Power' })).not.toBeInTheDocument();
    unmount();

    render(<ItemsCard items={ITEMS} canMasterWeapons={false} onUpdateItems={vi.fn()} onUpdateWeaponMastery={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    expect(screen.queryByRole('button', { name: 'Master Staff of Power' })).not.toBeInTheDocument();
  });

  it('uses a bow icon for ranged weapons and a sword for melee weapons', () => {
    const bow = { id: 'w3', name: 'Shortbow', category: 'gear', color: 'slate', quantity: 1, note: '', equipped: true, weapon: weaponBlock({ baseItem: 'Shortbow', kind: 'Shortbow', attackType: 'ranged', range: { normal: 80, long: 320 } }) };
    render(<ItemsCard items={[...ITEMS, bow]} onUpdateItems={vi.fn()} />);

    const bowIcon = within(screen.getByTestId('item-chip-w3')).getByTestId('weapon-icon');
    expect(bowIcon.querySelector('.lucide-bow-arrow')).not.toBeNull();
    expect(bowIcon.querySelector('.lucide-sword')).toBeNull();

    const swordIcon = within(screen.getByTestId('item-chip-w1')).getByTestId('weapon-icon');
    expect(swordIcon.querySelector('.lucide-sword')).not.toBeNull();
  });

  it('shows a single weapon icon in the detail card header instead of the category icon', () => {
    const bow = { id: 'w3', name: 'Shortbow', category: 'gear', color: 'slate', quantity: 1, note: '', equipped: true, weapon: weaponBlock({ baseItem: 'Shortbow', kind: 'Shortbow', attackType: 'ranged', range: { normal: 80, long: 320 } }) };
    const { unmount } = render(<ItemsCard items={[...ITEMS, bow]} onUpdateItems={vi.fn()} />);

    // Rapier is in Gear (bow-arrow category icon); the weapon's sword replaces it
    fireEvent.click(screen.getByTestId('item-chip-w1'));
    let card = screen.getByTestId('item-viewer-card');
    expect(card.querySelectorAll('.lucide-sword')).toHaveLength(1);
    expect(card.querySelectorAll('.lucide-bow-arrow')).toHaveLength(0);
    unmount();

    render(<ItemsCard items={[...ITEMS, bow]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w3'));
    card = screen.getByTestId('item-viewer-card');
    expect(card.querySelectorAll('.lucide-bow-arrow')).toHaveLength(1);
    expect(card.querySelectorAll('.lucide-sword')).toHaveLength(0);
  });

  it('places the divider below the stat chips, above the notes', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const card = screen.getByTestId('item-viewer-card');
    const extra = within(card).getByTestId('item-viewer-tags');
    const notes = within(card).getByTestId('item-viewer-notes');

    expect(extra).not.toHaveClass('border-t');
    // The top card and the description card are separate, with no divider line between them
    const top = within(card).getByTestId('item-viewer-top');
    expect(top.nextElementSibling).toBe(within(card).getByTestId('item-viewer-body'));
    expect(top.className).not.toMatch(/\bborder-b\b/);
    // Chips and description share the details card, so the standard subdivision line separates them
    expect(extra.nextElementSibling).toBe(notes);
    expect(notes).toHaveClass('pt-2', 'mt-2', 'border-t', 'border-white/5');
    // Chips use the in-card control tone, with no outlines
    const tag = within(extra).getAllByTestId('weapon-tag')[0];
    expect(tag).toHaveClass('bg-dnd-panel');
    expect(tag.className).not.toMatch(/\bring-|\bborder\b/);
  });

  it('uses the standard card tone with a colour glow on its top band only, like the item chips', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const card = screen.getByTestId('item-viewer-card');
    const top = within(card).getByTestId('item-viewer-top');
    const body = within(card).getByTestId('item-viewer-body');
    // Two separate cards in the standard tone; only the top one glows
    for (const part of [top, body]) {
      expect(part).toHaveClass('bg-dnd-card', 'rounded-lg');
      expect(part.className).not.toMatch(/bg-(slate|purple|emerald|sky|amber|rose)-\d+/);
    }
    expect(top.style.backgroundImage).toContain('linear-gradient');
    expect(body.style.backgroundImage).toBe('');
    expect(within(body).getByTestId('item-viewer-notes')).toBeInTheDocument();
    // The top card holds the name and the toggles; the tags and description sit in the card below
    expect(within(top).queryByText('Simple Melee')).not.toBeInTheDocument();
    expect(within(body).getByText('Simple Melee')).toBeInTheDocument();
    expect(within(top).queryByTestId('item-viewer-notes')).not.toBeInTheDocument();
  });

  it('lays the toggles out after the name so they wrap below it only when the row is too narrow', () => {
    const items = ITEMS.map((i) => (i.id === 'w2' ? { ...i, requiresAttunement: true, attuned: false } : i));
    render(<ItemsCard items={items} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const top = screen.getByTestId('item-viewer-top');
    const toggles = within(top).getByTestId('item-viewer-toggles');
    expect(within(toggles).getByRole('button', { name: 'Attune Staff of Power' })).toBeInTheDocument();
    expect(within(toggles).getByRole('button', { name: 'Equip Staff of Power' })).toBeInTheDocument();

    // Name and toggles share one wrapping row; the name takes the spare width, which pushes the
    // toggles to the right when they fit and leaves them at the left of a second line when they do not.
    const header = toggles.parentElement;
    expect(header).toHaveClass('flex', 'flex-wrap', 'relative');
    const name = toggles.previousElementSibling;
    expect(name).toHaveTextContent('Staff of Power');
    expect(name).toHaveClass('flex-1', 'min-w-0');
    expect(toggles.className).not.toMatch(/\bborder|\bmt-/);

    // Edit, Delete and Close are pinned to the top right, out of the wrapping flow
    const actions = within(top).getByTestId('item-viewer-actions');
    expect(actions).toHaveClass('absolute', 'top-0', 'right-0');
    expect(within(actions).getByRole('button', { name: 'Edit Staff of Power' })).toBeInTheDocument();
    expect(within(actions).queryByRole('button', { name: /Attune|Equip/ })).not.toBeInTheDocument();
    // The row keeps room for them
    expect(header.style.paddingRight).not.toBe('');
  });

  it('reserves room for the widest labels so turning a toggle on never changes where the row wraps', () => {
    const items = ITEMS.map((i) => (i.id === 'w2' ? { ...i, requiresAttunement: true, attuned: false } : i));
    render(<ItemsCard items={items} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const toggles = screen.getByTestId('item-viewer-toggles');
    // The buttons show their current (off) labels
    expect(within(toggles).getByRole('button', { name: 'Attune Staff of Power' })).toHaveTextContent(/^Attune$/);
    expect(within(toggles).getByRole('button', { name: 'Equip Staff of Power' })).toHaveTextContent(/^Equip$/);
    // A hidden copy with the on labels shares their grid cell and sets the group's width
    const sizer = within(toggles).getByTestId('item-viewer-toggles-sizer');
    expect(toggles).toHaveClass('grid');
    expect(sizer).toHaveClass('invisible', 'pointer-events-none', 'col-start-1', 'row-start-1');
    expect(sizer).toHaveAttribute('aria-hidden', 'true');
    expect(sizer).toHaveTextContent('AttunedEquipped');
    expect(sizer.querySelector('button')).toBeNull();
    expect(sizer.previousElementSibling).toHaveClass('col-start-1', 'row-start-1');
    // Only the real buttons are reachable
    expect(within(toggles).getAllByRole('button')).toHaveLength(2);
  });

  it('sizes the description, not the whole card, so a wrapped toggle row cannot squeeze it', () => {
    const ring = [{ id: 'r1', name: 'Ring of Warmth', category: 'magic', color: 'sky', quantity: 1, note: 'Warm.', requiresAttunement: true, attuned: false }];
    render(<ItemsCard items={ring} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-r1'));
    expect(screen.getByTestId('item-viewer-card').style.height).toBe('');
    expect(screen.getByTestId('item-viewer-notes').style.height).toBe('');
    expect(screen.getByTestId('item-viewer-top')).toHaveClass('shrink-0');
  });

  it('has no toggle row for an item with nothing to toggle', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-i1'));
    expect(screen.queryByTestId('item-viewer-toggles')).not.toBeInTheDocument();
  });

  it('caps a weapon\'s long description so it scrolls instead of growing the card', () => {
    const long = Array.from({ length: 40 }, (_, i) => `Line ${i + 1} of a long description.`).join('\n');
    const items = ITEMS.map((i) => (i.id === 'w2' ? { ...i, note: long } : i));
    render(<ItemsCard items={items} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const notes = screen.getByTestId('item-viewer-notes');
    expect(notes).toHaveClass('overflow-y-auto', 'max-h-[312px]');
  });

  it('styles Attune like the Equip and Master buttons', () => {
    const items = ITEMS.map((i) => (i.id === 'w2' ? { ...i, requiresAttunement: true, attuned: false } : i));
    const { rerender } = render(<ItemsCard items={items} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-w2'));
    const attune = screen.getByRole('button', { name: 'Attune Staff of Power' });
    const equip = screen.getByRole('button', { name: 'Equip Staff of Power' });
    expect(attune.className).toBe(equip.className);
    expect(attune).toHaveTextContent('Attune');
    expect(attune).toHaveAttribute('aria-pressed', 'false');
    // Same icon as the Attune count pill
    expect(attune.querySelector('svg.lucide-waypoints')).toBeInTheDocument();

    const on = items.map((i) => (i.id === 'w2' ? { ...i, attuned: true, equipped: true } : i));
    rerender(<ItemsCard items={on} onUpdateItems={vi.fn()} />);
    const attuned = screen.getByRole('button', { name: 'Unattune Staff of Power' });
    expect(attuned).toHaveTextContent('Attuned');
    expect(attuned.className).toBe(screen.getByRole('button', { name: 'Unequip Staff of Power' }).className);
  });

  it('keeps the category icon for non-weapon items', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-i1'));
    expect(screen.getByTestId('item-viewer-card').querySelectorAll('.lucide-bow-arrow')).toHaveLength(1);
  });

  it('does not show weapon extras for non-weapon items', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByTestId('item-chip-i1'));
    const card = screen.getByTestId('item-viewer-card');
    expect(within(card).queryByTestId('item-viewer-tags')).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /Equip/ })).not.toBeInTheDocument();
  });

  it('filters to weapons across categories with the Weapons pill and resets it', () => {
    render(<ItemsCard items={ITEMS} onUpdateItems={vi.fn()} hideHeaderActions={false} />);
    fireEvent.click(screen.getByLabelText('Toggle Items Filters'));

    fireEvent.click(screen.getByRole('button', { name: 'Filter by Weapons' }));
    expect(screen.getByTestId('item-chip-w1')).toBeInTheDocument();
    expect(screen.getByTestId('item-chip-w2')).toBeInTheDocument();
    expect(screen.queryByTestId('item-chip-i1')).not.toBeInTheDocument();

    // Combines with the category filter
    fireEvent.click(screen.getByRole('button', { name: 'Filter by Magic' }));
    expect(screen.queryByTestId('item-chip-w1')).not.toBeInTheDocument();
    expect(screen.getByTestId('item-chip-w2')).toBeInTheDocument();

    // All clears both
    fireEvent.click(screen.getByRole('button', { name: 'Filter by All categories' }));
    expect(screen.getByTestId('item-chip-i1')).toBeInTheDocument();
  });

  it('offers Reset when the Weapons filter hides everything', () => {
    render(<ItemsCard items={[ITEMS[2]]} onUpdateItems={vi.fn()} hideHeaderActions={false} />);
    fireEvent.click(screen.getByLabelText('Toggle Items Filters'));
    fireEvent.click(screen.getByRole('button', { name: 'Filter by Weapons' }));
    expect(screen.queryByTestId('item-chip-i1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByTestId('item-chip-i1')).toBeInTheDocument();
  });
});
