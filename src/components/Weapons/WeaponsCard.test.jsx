import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import WeaponsCard from './WeaponsCard';

vi.mock('../../utils/itemsCatalogue', () => ({
  loadItemsCatalogue: () => Promise.resolve([]),
  matchItemSuggestions: () => [],
}));

const rapier = {
  id: 'itm_rapier',
  name: 'Rapier',
  category: 'gear',
  color: 'slate',
  quantity: 1,
  note: 'A slender blade.',
  equipped: true,
  weapon: {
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
  },
};

const shortbow = {
  id: 'itm_shortbow',
  name: 'Shortbow',
  category: 'gear',
  color: 'slate',
  quantity: 1,
  note: '',
  equipped: true,
  weapon: {
    ...rapier.weapon,
    baseItem: 'Shortbow',
    kind: 'Shortbow',
    category: 'simple',
    attackType: 'ranged',
    damage: '1d6',
    range: { normal: 80, long: 320 },
    properties: ['ammunition', 'two-handed'],
    mastery: 'vex',
  },
};

const longsword = {
  id: 'itm_longsword',
  name: 'Longsword',
  category: 'gear',
  color: 'slate',
  quantity: 1,
  note: '',
  equipped: false,
  weapon: {
    ...rapier.weapon,
    baseItem: 'Longsword',
    kind: 'Longsword',
    damage: '1d8',
    versatileDamage: '1d10',
    damageType: 'slashing',
    properties: ['versatile'],
    mastery: 'sap',
  },
};

const net = {
  id: 'itm_net',
  name: 'Net',
  category: 'gear',
  color: 'slate',
  quantity: 1,
  note: '',
  equipped: true,
  weapon: {
    ...rapier.weapon,
    baseItem: 'Net',
    kind: 'Net',
    attackType: 'ranged',
    damage: '',
    range: { normal: 15, long: 0 },
    properties: ['thrown', 'special'],
    mastery: null,
    save: { ability: 'dex' },
  },
};

const rope = { id: 'itm_rope', name: 'Rope', category: 'gear', color: 'slate', quantity: 1, note: '' };

function makeCharacter({ className = 'Fighter', level = 1, items = [rapier, shortbow, longsword, net, rope], sheet = {} } = {}) {
  return {
    id: 'char_1',
    name: 'Vex',
    className,
    level,
    classes: [{ className, level }],
    sheet: {
      abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 },
      feats: [],
      proficiencies: { armor: [], weapons: ['Simple Weapons', 'Martial Weapons'], tools: [] },
      items,
      weaponMastery: { kinds: [], maxOverride: null },
      weaponsPanel: { hideUnequipped: false },
      ...sheet,
    },
  };
}

function Harness({ initial, onChange }) {
  const [character, setCharacter] = useState(initial);
  return (
    <WeaponsCard
      character={character}
      onUpdateCharacter={(next) => {
        setCharacter(next);
        onChange?.(next);
      }}
    />
  );
}

const renderCard = (characterOptions) => {
  const onChange = vi.fn();
  const utils = render(<Harness initial={makeCharacter(characterOptions)} onChange={onChange} />);
  const lastCharacter = () => onChange.mock.calls[onChange.mock.calls.length - 1][0];
  return { ...utils, onChange, lastCharacter };
};

describe('WeaponsCard', () => {
  it('renders a Weapons accordion with column labels', () => {
    renderCard();
    expect(screen.getByRole('button', { name: 'Collapse Weapons' })).toBeInTheDocument();
    const labels = screen.getByTestId('weapons-column-labels');
    ['Attack', 'Range', 'Hit / DC', 'Damage', 'Notes'].forEach((label) => {
      expect(within(labels).getByText(label)).toBeInTheDocument();
    });
  });

  it('separates columns with subtle dividers that line up with the labels', () => {
    renderCard();
    const cols = ['attack', 'range', 'hit', 'damage', 'notes'];
    const check = (container) => {
      const cells = within(container).getAllByTestId(/^weapon-col-/);
      expect(cells.map((c) => c.getAttribute('data-testid'))).toEqual(cols.map((c) => `weapon-col-${c}`));
      expect(cells[0]).not.toHaveClass('border-l');
      cells.slice(1).forEach((cell) => expect(cell).toHaveClass('border-l', 'px-2.5'));
      return cells;
    };
    const rowCells = check(screen.getByTestId('weapon-row-itm_rapier'));
    rowCells.slice(1).forEach((cell) => expect(cell).toHaveClass('border-white/5'));
    check(screen.getByTestId('weapon-row-unarmed'));
    // Labels keep the same spacing with an invisible divider, so columns align
    const labelCells = check(screen.getByTestId('weapons-column-labels'));
    labelCells.slice(1).forEach((cell) => expect(cell).toHaveClass('border-transparent'));
  });

  it('uses uniform row padding and the app text hierarchy', () => {
    renderCard();
    const row = screen.getByTestId('weapon-row-itm_rapier');
    expect(row).toHaveClass('px-3', 'py-2', 'text-xs');
    expect(screen.getByTestId('weapon-row-unarmed')).toHaveClass('px-3', 'py-2', 'text-xs');
    expect(screen.getByTestId('weapons-column-labels')).toHaveClass('px-3');

    // Primary values: 12px semibold; names wrap instead of truncating
    const name = within(row).getByText('Rapier');
    expect(name).toHaveClass('font-semibold', 'line-clamp-2');
    expect(name).not.toHaveClass('truncate');
    expect(within(row).getByText('1d8+3')).toHaveClass('font-semibold');
    expect(within(row).getByText('5 ft.')).toHaveClass('font-semibold');
    // Sub-labels: 10px medium slate, like Spell Attack / Spell DC
    ['Melee Weapon', 'Reach', 'Piercing'].forEach((text) => {
      expect(within(row).getByText(text)).toHaveClass('text-[10px]', 'text-slate-400', 'font-medium');
    });
    // Notes read as body text, column labels as sub-labels
    expect(within(row).getByText('Martial, Finesse')).toHaveClass('text-[11px]', 'text-slate-400');
    expect(within(screen.getByTestId('weapons-column-labels')).getByText('Attack')).toHaveClass('text-[10px]', 'text-slate-400', 'font-medium');
  });

  it('computes a finesse melee row', () => {
    renderCard();
    const row = screen.getByTestId('weapon-row-itm_rapier');
    expect(within(row).getByText('Rapier')).toBeInTheDocument();
    expect(within(row).getByText('Melee Weapon')).toBeInTheDocument();
    expect(within(row).getByText('5 ft.')).toBeInTheDocument();
    expect(within(row).getByText('Reach')).toBeInTheDocument();
    expect(within(row).getByText('+5')).toBeInTheDocument();
    expect(within(row).getByText('1d8+3')).toBeInTheDocument();
    expect(within(row).getByText('Piercing')).toBeInTheDocument();
    expect(within(row).getByText('Martial, Finesse')).toBeInTheDocument();
  });

  it('explains where the to-hit proficiency comes from', () => {
    renderCard();
    const hit = within(screen.getByTestId('weapon-row-itm_rapier')).getByTestId('weapon-col-hit');
    expect(hit).toHaveAttribute('title', expect.stringContaining('Proficient (Martial Weapons)'));
    expect(within(hit).queryByText('Not Proficient')).not.toBeInTheDocument();
  });

  it('flags weapons the character is not proficient with', () => {
    renderCard({ sheet: { proficiencies: { weapons: ['Simple Weapons'] } } });
    const hit = within(screen.getByTestId('weapon-row-itm_rapier')).getByTestId('weapon-col-hit');
    expect(within(hit).getByText('+3')).toBeInTheDocument();
    expect(within(hit).getByText('Not Proficient')).toHaveClass('text-[10px]', 'font-medium');
    expect(hit).toHaveAttribute('title', expect.stringContaining('Not Proficient'));
  });

  it('applies the 2024 Rogue conditional proficiency to finesse weapons', () => {
    renderCard({
      className: 'Rogue',
      sheet: { proficiencies: { weapons: ['Simple Weapons', 'Martial Weapons That Have the Finesse or Light Property'] } },
    });
    const rapierHit = within(screen.getByTestId('weapon-row-itm_rapier')).getByTestId('weapon-col-hit');
    expect(within(rapierHit).getByText('+5')).toBeInTheDocument();
    const longswordHit = within(screen.getByTestId('weapon-row-itm_longsword')).getByTestId('weapon-col-hit');
    expect(within(longswordHit).getByText('Not Proficient')).toBeInTheDocument();
  });

  it('shows ranged distances and a versatile damage line', () => {
    renderCard();
    const bow = screen.getByTestId('weapon-row-itm_shortbow');
    expect(within(bow).getByText('80')).toBeInTheDocument();
    expect(within(bow).getByText('(320)')).toBeInTheDocument();
    expect(within(bow).getByText('Ranged Weapon')).toBeInTheDocument();

    const sword = screen.getByTestId('weapon-row-itm_longsword');
    expect(within(sword).getByText('1d8')).toBeInTheDocument();
    expect(within(sword).getByText('1d10 Two-Handed')).toBeInTheDocument();
  });

  it('shows a save DC for save-based weapons and thrown range in notes', () => {
    renderCard();
    const row = screen.getByTestId('weapon-row-itm_net');
    expect(within(row).getByText('DC 13')).toBeInTheDocument();
    expect(within(row).getByText('DEX')).toBeInTheDocument();
    expect(within(row).getByText('Martial, Thrown (15), Special')).toBeInTheDocument();
  });

  it('lists equipped weapons first, non-weapons never, and Unarmed Strike last', () => {
    renderCard();
    const rows = screen.getAllByTestId(/^weapon-row-/).map((el) => el.getAttribute('data-testid'));
    expect(rows).toEqual([
      'weapon-row-itm_net',
      'weapon-row-itm_rapier',
      'weapon-row-itm_shortbow',
      'weapon-row-itm_longsword',
      'weapon-row-unarmed',
    ]);
    const unarmed = screen.getByTestId('weapon-row-unarmed');
    expect(within(unarmed).getByText('Unarmed Strike')).toBeInTheDocument();
    expect(within(unarmed).getByText('+2')).toBeInTheDocument();
    expect(within(unarmed).queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses a bow icon for ranged rows and a sword for melee rows', () => {
    renderCard();
    const bowButton = screen.getByRole('button', { name: 'Unequip Shortbow' });
    expect(bowButton.querySelector('.lucide-bow-arrow')).not.toBeNull();
    expect(bowButton.querySelector('.lucide-sword')).toBeNull();
    expect(screen.getByRole('button', { name: 'Unequip Rapier' }).querySelector('.lucide-sword')).not.toBeNull();
  });

  it('toggles equipped state from the row and persists it', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Unequip Rapier' }));
    expect(lastCharacter().sheet.items.find((i) => i.id === 'itm_rapier').equipped).toBe(false);
    expect(screen.getByTestId('weapon-row-itm_rapier').className).toContain('opacity-60');
    expect(screen.queryByTestId('item-viewer-card')).not.toBeInTheDocument();
  });

  it('hides unequipped weapons and persists the toggle', () => {
    const { lastCharacter } = renderCard();
    const toggle = screen.getByRole('button', { name: 'Hide Unequipped Weapons' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggle);
    expect(lastCharacter().sheet.weaponsPanel.hideUnequipped).toBe(true);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('weapon-row-itm_longsword')).not.toBeInTheDocument();
    expect(screen.getByTestId('weapon-row-itm_rapier')).toBeInTheDocument();
  });

  it('offers a Show link when every weapon is hidden', () => {
    const items = [{ ...rapier, equipped: false }];
    const { lastCharacter } = renderCard({ items, sheet: { weaponsPanel: { hideUnequipped: true } } });
    expect(screen.getByText('All weapons are unequipped')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(lastCharacter().sheet.weaponsPanel.hideUnequipped).toBe(false);
    expect(screen.getByTestId('weapon-row-itm_rapier')).toBeInTheDocument();
  });

  it('hides Weapon Mastery for 2014 characters, whose ruleset lives on the character', () => {
    const character = { ...makeCharacter(), ruleset: '2014' };
    render(<Harness initial={character} />);
    expect(screen.queryByRole('button', { name: 'Manage Weapon Mastery' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('mastery-badge-itm_rapier')).not.toBeInTheDocument();
  });

  it('shows the mastery counter for Fighters and hides it for Wizards', () => {
    const { unmount } = renderCard();
    const counter = screen.getByRole('button', { name: 'Manage Weapon Mastery' });
    expect(counter).toHaveTextContent('Mastery:');
    expect(counter).toHaveTextContent('0 / 3');
    unmount();

    renderCard({ className: 'Wizard' });
    expect(screen.queryByRole('button', { name: 'Manage Weapon Mastery' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('mastery-badge-itm_rapier')).not.toBeInTheDocument();
  });

  it('toggles mastered kinds in mastery mode and flags going over the max', () => {
    const { lastCharacter } = renderCard({
      sheet: { weaponMastery: { kinds: ['Dagger', 'Club', 'Spear'], maxOverride: null } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    expect(screen.getByText('Click any weapon below to master or unmaster its kind.')).toBeInTheDocument();

    const badge = screen.getByTestId('mastery-badge-itm_rapier');
    expect(badge).toHaveAttribute('data-mastered', 'false');
    expect(badge).toHaveAttribute('title', expect.stringContaining('Vex: If you hit'));

    fireEvent.click(screen.getByRole('button', { name: 'Toggle Mastery for Rapier' }));
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Dagger', 'Club', 'Spear', 'Rapier']);
    expect(screen.getByTestId('mastery-badge-itm_rapier')).toHaveAttribute('data-mastered', 'true');
    expect(screen.getByTestId('mastery-count')).toHaveClass('text-red-400');
    expect(screen.queryByTestId('item-viewer-card')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle Mastery for Rapier' }));
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Dagger', 'Club', 'Spear']);
  });

  it('lists mastered kinds with no weapon in mastery mode so they can be removed', () => {
    const { lastCharacter } = renderCard({
      sheet: { weaponMastery: { kinds: ['Battleaxe', 'Rapier'], maxOverride: null } },
    });
    expect(screen.queryByRole('button', { name: 'Unmaster Battleaxe' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    // Rapier has a row, so only Battleaxe is listed
    expect(screen.queryByRole('button', { name: 'Unmaster Rapier' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unmaster Battleaxe' }));
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Rapier']);
    expect(screen.queryByRole('button', { name: 'Unmaster Battleaxe' })).not.toBeInTheDocument();
  });

  it('overrides the mastery max and resets it to Auto', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    const input = screen.getByLabelText('Max Weapon Mastery');
    fireEvent.change(input, { target: { value: '5' } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(5);

    fireEvent.click(screen.getByRole('button', { name: 'Reset Mastery Max to Auto' }));
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(null);
    expect(screen.queryByRole('button', { name: 'Reset Mastery Max to Auto' })).not.toBeInTheDocument();
  });

  it('keeps the Max Weapon Mastery input outside the toggle button', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    const input = screen.getByLabelText('Max Weapon Mastery');
    expect(input.closest('button')).toBeNull();
    // The toggle still closes mastery mode
    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    expect(screen.queryByLabelText('Max Weapon Mastery')).not.toBeInTheDocument();
  });

  it('stores no override when the auto mastery max is typed back in', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Manage Weapon Mastery' }));
    const input = screen.getByLabelText('Max Weapon Mastery');
    const auto = input.value;
    fireEvent.change(input, { target: { value: '7' } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(7);
    fireEvent.change(input, { target: { value: auto } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(null);
  });

  it('expands a detail card with mastery rules and notes', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    const card = screen.getByTestId('item-viewer-card');
    expect(within(card).getByText('Martial Melee')).toBeInTheDocument();
    expect(within(card).getByText('1d8 Piercing')).toBeInTheDocument();
    // Mastery rules live in the mastery chip's tooltip
    expect(within(card).getByText('Mastery: Vex')).toHaveAttribute('title', expect.stringContaining('Advantage'));
    expect(within(card).getByText('A slender blade.')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Unequip Rapier' })).toBeInTheDocument();
  });

  it('edits a weapon in place and saves to the inventory', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Rapier' }));
    const nameInput = screen.getByLabelText('Item Name');
    fireEvent.change(nameInput, { target: { value: 'Rapier of Wit' } });
    fireEvent.submit(nameInput.closest('form'));
    const saved = lastCharacter().sheet.items.find((i) => i.id === 'itm_rapier');
    expect(saved.name).toBe('Rapier of Wit');
    expect(saved.weapon.damage).toBe('1d8');
    expect(lastCharacter().sheet.items).toHaveLength(5);
  });

  describe('delete', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('requires two clicks and keeps mastered kinds', () => {
      const { lastCharacter, onChange } = renderCard({
        sheet: { weaponMastery: { kinds: ['Rapier'], maxOverride: null } },
      });
      fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete Rapier' }));
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Click again to delete Rapier' }));
      expect(lastCharacter().sheet.items.some((i) => i.id === 'itm_rapier')).toBe(false);
      expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Rapier']);
      act(() => vi.advanceTimersByTime(300));
      expect(screen.queryByTestId('weapon-row-itm_rapier')).not.toBeInTheDocument();
    });
  });

  it('shows an empty state that opens the add form with Weapon checked', () => {
    renderCard({ items: [rope] });
    expect(screen.getByText('No weapons in inventory')).toBeInTheDocument();
    expect(screen.getByTestId('weapon-row-unarmed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Add Weapon' }));
    expect(screen.getByTestId('weapon-fields')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Weapon' })).toBeChecked();
  });

  it('hides the Mastery field in the form for characters without mastery', () => {
    renderCard({ className: 'Wizard', items: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Add Weapon' }));
    expect(screen.getByLabelText('Damage')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mastery')).not.toBeInTheDocument();
  });

  it('adds a weapon from the header Add button', () => {
    const { lastCharacter } = renderCard({ items: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Add Weapon' }));
    const form = screen.getByTestId('weapon-fields').closest('form');
    fireEvent.change(within(form).getByLabelText('Item Name'), { target: { value: 'Old Club' } });
    fireEvent.submit(form);
    const added = lastCharacter().sheet.items[0];
    expect(added.name).toBe('Old Club');
    expect(added.weapon.kind).toBe('Old Club');
    expect(added.equipped).toBe(true);
    expect(screen.getByTestId(`weapon-row-${added.id}`)).toBeInTheDocument();
  });
});
