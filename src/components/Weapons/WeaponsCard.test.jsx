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

const masteryPill = () => screen.getByTestId('mastery-count').closest('[data-testid="count-pill"]');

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

  it('uses uniform row padding and the spell card text sizes', () => {
    renderCard();
    const row = screen.getByTestId('weapon-row-itm_rapier');
    // Left padding leaves room for the bookmark strip; labels share it so columns line up
    expect(row).toHaveClass('pl-5', 'pr-3', 'py-2');
    expect(screen.getByTestId('weapon-row-unarmed')).toHaveClass('pl-5', 'pr-3', 'py-2');
    expect(screen.getByTestId('weapons-column-labels')).toHaveClass('pl-5', 'pr-3');

    // Names and primary values: 14px semibold, like spell names; names wrap instead of truncating
    const name = within(row).getByText('Rapier');
    expect(name).toHaveClass('text-sm', 'font-semibold', 'text-slate-100', 'line-clamp-2');
    expect(name).not.toHaveClass('truncate');
    expect(within(screen.getByTestId('weapon-row-unarmed')).getByText('Unarmed Strike')).toHaveClass('text-sm', 'font-semibold', 'text-slate-100');
    expect(within(row).getByText('1d8+3')).toHaveClass('text-sm', 'font-semibold');
    expect(within(row).getByText('5 ft.')).toHaveClass('text-sm', 'font-semibold');
    // Secondary text: 11px slate, like the spell card's "1 action • 5 feet" line
    ['Melee Weapon', 'Reach', 'Piercing'].forEach((text) => {
      expect(within(row).getByText(text)).toHaveClass('text-[11px]', 'text-slate-400');
    });
    expect(within(row).getByText('Martial, Finesse')).toHaveClass('text-[11px]', 'text-slate-400');
    // Column labels stay small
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

  it('explains the hit and damage numbers on hover', () => {
    renderCard();
    const row = screen.getByTestId('weapon-row-itm_rapier');
    expect(within(row).getByTestId('weapon-col-hit')).toHaveAttribute(
      'title',
      '+3 DEX + 2 Proficiency\nProficient (Martial Weapons)'
    );
    expect(within(row).getByTestId('weapon-col-damage')).toHaveAttribute('title', '1d8 + 3 DEX');
    // Versatile weapons list both ways of holding them
    const sword = within(screen.getByTestId('weapon-row-itm_longsword')).getByTestId('weapon-col-damage');
    expect(sword).toHaveAttribute('title', '1d8 + 0 STR\nTwo-Handed: 1d10 + 0 STR');
  });

  it('counts fighting style feats in the table', () => {
    const handaxe = {
      ...rapier,
      id: 'itm_handaxe',
      name: 'Handaxe',
      weapon: { ...rapier.weapon, kind: 'Handaxe', baseItem: 'Handaxe', damage: '1d6', damageType: 'slashing', properties: ['light', 'thrown'], range: { normal: 20, long: 60 } },
    };
    const { unmount } = renderCard({ items: [rapier, shortbow, handaxe], sheet: { feats: [{ name: 'Dueling' }, { name: 'Archery' }, { name: 'Thrown Weapon Fighting' }] } });
    const rapierDamage = within(screen.getByTestId('weapon-row-itm_rapier')).getByTestId('weapon-col-damage');
    expect(within(rapierDamage).getByText('1d8+5')).toBeInTheDocument();
    expect(rapierDamage).toHaveAttribute('title', expect.stringContaining('2 Dueling'));

    const bowHit = within(screen.getByTestId('weapon-row-itm_shortbow')).getByTestId('weapon-col-hit');
    expect(within(bowHit).getByText('+7')).toBeInTheDocument();
    expect(bowHit).toHaveAttribute('title', expect.stringContaining('+ 2 Archery'));

    // A thrown melee weapon keeps Dueling and adds Thrown Weapon Fighting
    const axe = within(screen.getByTestId('weapon-row-itm_handaxe')).getByTestId('weapon-col-damage');
    expect(within(axe).getByText('1d6+2')).toBeInTheDocument();
    expect(within(axe).getByText('1d6+4 Thrown')).toBeInTheDocument();
    unmount();

    // With only Thrown Weapon Fighting, throwing it hits harder: its own line
    renderCard({ items: [handaxe], sheet: { feats: [{ name: 'Thrown Weapon Fighting' }] } });
    const thrownAxe = within(screen.getByTestId('weapon-row-itm_handaxe')).getByTestId('weapon-col-damage');
    expect(within(thrownAxe).getByText('1d6')).toBeInTheDocument();
    expect(within(thrownAxe).getByText('1d6+2 Thrown')).toBeInTheDocument();
    expect(thrownAxe).toHaveAttribute('title', '1d6 + 0 STR\nThrown: 1d6 + 0 STR + 2 Thrown Weapon Fighting');
  });

  it('shows what adds up to Hit and Damage in the detail card', () => {
    renderCard();
    fireEvent.click(screen.getByTestId('weapon-row-itm_rapier'));
    const breakdown = screen.getByTestId('attack-breakdown');
    expect(breakdown).not.toHaveClass('border-t');
    // It sits under the stat chips in the details card, spaced from them without a line
    expect(breakdown.parentElement).toHaveClass('mt-2');
    expect(breakdown.parentElement).not.toHaveClass('border-t');
    expect(breakdown.parentElement.previousElementSibling).toBe(screen.getByTestId('item-viewer-tags'));
    // It adds no padding of its own
    expect(breakdown.className).not.toMatch(/\bp[ty]?-/);
    expect(within(breakdown).getByText('+3 DEX + 2 Proficiency')).toBeInTheDocument();
    expect(within(breakdown).getByText('1d8 + 3 DEX')).toBeInTheDocument();
  });

  it('gives Monks DEX and the Martial Arts die with Monk weapons', () => {
    const dagger = {
      ...rapier,
      id: 'itm_club',
      name: 'Club',
      weapon: { ...rapier.weapon, kind: 'Club', baseItem: 'Club', category: 'simple', damage: '1d4', damageType: 'bludgeoning', properties: ['light'] },
    };
    renderCard({ className: 'Monk', items: [dagger] });
    const row = screen.getByTestId('weapon-row-itm_club');
    expect(within(within(row).getByTestId('weapon-col-hit')).getByText('+5')).toBeInTheDocument();
    expect(within(within(row).getByTestId('weapon-col-damage')).getByText('1d6+3')).toBeInTheDocument();
  });

  it('says so when mastering goes over the count', () => {
    const onShowToast = vi.fn();
    render(<WeaponsCard character={makeCharacter({ className: 'Wizard' })} onUpdateCharacter={vi.fn()} onShowToast={onShowToast} />);
    fireEvent.click(screen.getByTestId('weapon-row-itm_rapier'));
    fireEvent.click(screen.getByRole('button', { name: /^Master /i }));
    expect(onShowToast).toHaveBeenCalledWith('Over your Weapon Mastery count: 1 of 0', 'warning');
  });

  it('says so when a weapon is outside what the class can master, and still masters it', () => {
    const onShowToast = vi.fn();
    const onUpdateCharacter = vi.fn();
    const longbow = {
      ...rapier,
      id: 'itm_longbow',
      name: 'Longbow',
      weapon: { ...rapier.weapon, kind: 'Longbow', baseItem: 'Longbow', attackType: 'ranged', properties: ['ammunition', 'heavy', 'two-handed'], mastery: 'slow' },
    };
    render(
      <WeaponsCard
        character={makeCharacter({ className: 'Barbarian', items: [longbow] })}
        onUpdateCharacter={onUpdateCharacter}
        onShowToast={onShowToast}
      />
    );
    fireEvent.click(screen.getByTestId('weapon-row-itm_longbow'));
    fireEvent.click(screen.getByRole('button', { name: /^Master /i }));
    expect(onShowToast).toHaveBeenCalledWith('Longbow: Barbarians master Simple or Martial Melee weapons', 'warning');
    expect(onUpdateCharacter).toHaveBeenCalled();
  });

  it('gives Monks their Martial Arts die on Unarmed Strike', () => {
    renderCard({ className: 'Monk' });
    const damage = within(screen.getByTestId('weapon-row-unarmed')).getByTestId('weapon-col-damage');
    expect(within(damage).getByText('1d6+3')).toBeInTheDocument();
    expect(damage).toHaveAttribute('title', '1d6 Martial Arts + 3 DEX');
  });

  it('flags weapons the character is not proficient with', () => {
    renderCard({ sheet: { proficiencies: { weapons: ['Simple Weapons'] } } });
    const hit = within(screen.getByTestId('weapon-row-itm_rapier')).getByTestId('weapon-col-hit');
    expect(within(hit).getByText('+3')).toBeInTheDocument();
    expect(within(hit).getByText('Not Proficient')).toHaveClass('text-[11px]', 'text-slate-400');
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

  it('draws Unarmed Strike as always equipped, with a fist icon', () => {
    renderCard();
    const unarmed = screen.getByTestId('weapon-row-unarmed');
    // Same look as an equipped weapon row: lit bookmark strip, ring and glow
    expect(unarmed).toHaveClass('ring-1', 'ring-white/30', 'shadow-[0_0_14px_rgba(255,255,255,0.09)]');
    expect(within(unarmed).getByTestId('prepared-bookmark-strip')).toHaveClass('bg-[#EFE9E0]');
    // The fist sits where weapon rows have their equip toggle, in the equipped gold
    const fist = unarmed.querySelector('.lucide-hand-fist');
    expect(fist).not.toBeNull();
    expect(fist.getAttribute('class')).toContain('text-dnd-gold');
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
    expect(screen.queryByTestId('item-viewer-card')).not.toBeInTheDocument();
  });

  it('shows equipped like a prepared spell: glowing bookmark strip and ring; unequipped is plain, not dimmed', () => {
    renderCard();
    // Rapier starts equipped, Longsword unequipped
    const equipped = screen.getByTestId('weapon-row-itm_rapier');
    const unequipped = screen.getByTestId('weapon-row-itm_longsword');

    expect(within(equipped).getByTestId('prepared-bookmark-strip')).toHaveClass('bg-[#EFE9E0]');
    expect(equipped).toHaveClass('ring-1', 'ring-white/30');

    expect(within(unequipped).getByTestId('prepared-bookmark-strip')).toHaveClass('bg-white/10');
    expect(unequipped).not.toHaveClass('ring-1');
    expect(unequipped.className).not.toContain('opacity-60');

    fireEvent.click(screen.getByRole('button', { name: 'Unequip Rapier' }));
    const row = screen.getByTestId('weapon-row-itm_rapier');
    expect(within(row).getByTestId('prepared-bookmark-strip')).toHaveClass('bg-white/10');
    expect(row).not.toHaveClass('ring-1');
  });

  it('gives an open row the stronger expanded-card glow', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Longsword' }));
    const row = screen.getByTestId('weapon-row-itm_longsword');
    expect(row).toHaveClass('ring-1', 'ring-white/30', 'shadow-[0_0_18px_rgba(255,255,255,0.12)]');
  });

  it('styles the detail card Equip button like the spell Prepare button', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    const card = screen.getByTestId('item-viewer-card');
    const on = within(card).getByRole('button', { name: 'Unequip Rapier' });
    expect(on).toHaveTextContent('Equipped');
    expect(on).toHaveClass('bg-white/10', 'text-white', 'ring-1', 'ring-white/20');
    // Same size as Prepare and Cast, so it reads as a button rather than a tag chip
    expect(on).toHaveClass('px-2', 'py-1', 'text-xs', 'font-semibold');
    expect(on).not.toHaveClass('text-[10px]', 'py-0.5');
    expect(on.querySelector('svg')).toHaveAttribute('width', '12');

    fireEvent.click(on);
    const off = within(screen.getByTestId('item-viewer-card')).getByRole('button', { name: 'Equip Rapier' });
    expect(off).toHaveTextContent('Equip');
    expect(off).toHaveClass('bg-dnd-panel', 'text-slate-300');
    expect(off).not.toHaveClass('ring-1');
  });

  it('gives the header buttons the shared hover; the Mastery pill is a tracker with only its max clickable', () => {
    renderCard();
    expect(screen.getByRole('button', { name: 'Add Weapon' })).toHaveClass('btn-hover');
    expect(screen.getByRole('button', { name: 'Hide Unequipped Weapons' })).toHaveClass('btn-hover');
    expect(screen.queryByRole('button', { name: 'Manage Weapon Mastery' })).not.toBeInTheDocument();
    const masteryPill = screen.getByTestId('mastery-count').closest('[data-testid="count-pill"]');
    expect(masteryPill).not.toHaveClass('btn-hover');
    expect(within(masteryPill).getByRole('button', { name: 'Change Max Weapon Mastery' })).toHaveTextContent('3');
  });

  it('animates the width of the Hide/Show and Mastery pills when they change state', () => {
    // jsdom has no layout: width follows the text unless an inline width is set
    // ("Show" is drawn a little wider than "Hide", as in the real font)
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
      const inline = parseFloat(this.style.width);
      const text = this.textContent;
      const width = Number.isFinite(inline) ? inline : text.length * 6 + (text.includes('Show') ? 4 : 0);
      return { width, height: 20, top: 0, left: 0, right: width, bottom: 20, x: 0, y: 0 };
    });
    try {
      renderCard();
      fireEvent.click(screen.getByRole('button', { name: 'Hide Unequipped Weapons' }));
      const show = screen.getByRole('button', { name: 'Show Unequipped Weapons' });
      expect(show.style.transition).toContain('width');
      expect(show.style.width).not.toBe('');

      const masteryPill = screen.getByTestId('mastery-count').closest('[data-testid="count-pill"]');
      fireEvent.click(screen.getByRole('button', { name: 'Change Max Weapon Mastery' }));
      expect(masteryPill.style.transition).toContain('width');
    } finally {
      rectSpy.mockRestore();
    }
  });

  it('hides unequipped weapons and persists the toggle', () => {
    const { lastCharacter } = renderCard();
    const hide = screen.getByRole('button', { name: 'Hide Unequipped Weapons' });
    expect(hide).toHaveTextContent('Hide Unequipped');
    expect(hide.querySelector('.lucide-eye-off')).not.toBeNull();
    const idleClass = hide.className;
    fireEvent.click(hide);
    expect(lastCharacter().sheet.weaponsPanel.hideUnequipped).toBe(true);
    expect(screen.queryByTestId('weapon-row-itm_longsword')).not.toBeInTheDocument();
    expect(screen.getByTestId('weapon-row-itm_rapier')).toBeInTheDocument();

    // The button now offers the opposite action, with the same look (no highlighted state)
    const show = screen.getByRole('button', { name: 'Show Unequipped Weapons' });
    expect(show).toHaveTextContent('Show Unequipped');
    expect(show.querySelector('.lucide-eye')).not.toBeNull();
    expect(show.querySelector('.lucide-eye-off')).toBeNull();
    expect(show.className).toBe(idleClass);
    fireEvent.click(show);
    expect(lastCharacter().sheet.weaponsPanel.hideUnequipped).toBe(false);
    expect(screen.getByTestId('weapon-row-itm_longsword')).toBeInTheDocument();
  });

  it('offers a Show link when every weapon is hidden', () => {
    const items = [{ ...rapier, equipped: false }];
    const { lastCharacter } = renderCard({ items, sheet: { weaponsPanel: { hideUnequipped: true } } });
    expect(screen.getByText('All weapons are unequipped')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(lastCharacter().sheet.weaponsPanel.hideUnequipped).toBe(false);
    expect(screen.getByTestId('weapon-row-itm_rapier')).toBeInTheDocument();
  });

  it('offers Weapon Mastery to 2014 characters as a house rule, starting at 0 / 0', () => {
    // The ruleset lives on the character, not the sheet
    const character = { ...makeCharacter(), ruleset: '2014' };
    render(<Harness initial={character} />);
    expect(masteryPill()).toHaveTextContent('0 / 0');
  });

  it('shows the mastery counter for every 2024 class, at 0 for classes without the feature', () => {
    const { unmount } = renderCard();
    expect(masteryPill()).toHaveTextContent('Mastery: 0 / 3');
    unmount();

    renderCard({ className: 'Wizard' });
    expect(masteryPill()).toHaveTextContent('0 / 0');
  });

  it('masters a weapon from the Master button in its detail card and flags going over the max', () => {
    const { lastCharacter } = renderCard({
      sheet: { weaponMastery: { kinds: ['Dagger', 'Club', 'Spear'], maxOverride: null } },
    });
    const badge = screen.getByTestId('mastery-badge-itm_rapier');
    expect(badge).toHaveAttribute('data-mastered', 'false');
    expect(badge).toHaveAttribute('title', expect.stringContaining('Vex: If you hit'));

    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    const card = screen.getByTestId('item-viewer-card');
    const master = within(card).getByRole('button', { name: 'Master Rapier' });
    // Styled like Equip and Prepare: same size, the idle look while off
    expect(master).toHaveTextContent('Master');
    expect(master).toHaveAttribute('aria-pressed', 'false');
    expect(master).toHaveClass('px-2', 'py-1', 'text-xs', 'font-semibold', 'bg-dnd-panel', 'text-slate-300');
    // It sits next to the Equip button
    expect(master.parentElement).toContainElement(within(card).getByRole('button', { name: 'Unequip Rapier' }));

    fireEvent.click(master);
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Dagger', 'Club', 'Spear', 'Rapier']);
    expect(screen.getByTestId('mastery-badge-itm_rapier')).toHaveAttribute('data-mastered', 'true');
    expect(screen.getByTestId('mastery-count')).toHaveClass('text-red-400');
    const mastered = within(screen.getByTestId('item-viewer-card')).getByRole('button', { name: 'Unmaster Rapier' });
    expect(mastered).toHaveTextContent('Mastered');
    expect(mastered).toHaveAttribute('aria-pressed', 'true');
    expect(mastered).toHaveClass('bg-white/10', 'text-white', 'ring-1', 'ring-white/20');

    fireEvent.click(mastered);
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Dagger', 'Club', 'Spear']);
    expect(screen.getByTestId('item-viewer-card')).toHaveTextContent('Rapier');
  });

  it('offers no Master button for a weapon without a mastery property', () => {
    renderCard({ items: [rapier, { ...longsword, weapon: { ...longsword.weapon, mastery: null } }] });
    fireEvent.click(screen.getByRole('button', { name: 'View Longsword' }));
    expect(screen.getByTestId('item-viewer-card')).toHaveTextContent('Longsword');
    expect(screen.queryByRole('button', { name: 'Master Longsword' })).not.toBeInTheDocument();
  });

  it('lists mastered kinds with no weapon so they can be removed', () => {
    const { lastCharacter } = renderCard({
      sheet: { weaponMastery: { kinds: ['Battleaxe', 'Rapier'], maxOverride: null } },
    });
    // Shown without opening anything; Rapier has a row, so only Battleaxe is listed
    expect(screen.getByText('Also Mastered:')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unmaster Rapier' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unmaster Battleaxe' }));
    expect(lastCharacter().sheet.weaponMastery.kinds).toEqual(['Rapier']);
    expect(screen.queryByRole('button', { name: 'Unmaster Battleaxe' })).not.toBeInTheDocument();
  });

  it('changes the mastery max by clicking the max number, and resets it to Auto', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Weapon Mastery' }));
    const input = screen.getByLabelText('Max Weapon Mastery');
    expect(input.closest('button')).toBeNull();
    fireEvent.change(input, { target: { value: '5' } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(5);

    fireEvent.click(screen.getByRole('button', { name: 'Reset Max Weapon Mastery to Auto' }));
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(null);
    expect(screen.queryByRole('button', { name: 'Reset Max Weapon Mastery to Auto' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Max Weapon Mastery')).not.toBeInTheDocument();
  });

  it('stores no override when the auto mastery max is typed back in', () => {
    const { lastCharacter } = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Change Max Weapon Mastery' }));
    const input = screen.getByLabelText('Max Weapon Mastery');
    const auto = input.value;
    fireEvent.change(input, { target: { value: '7' } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(7);
    fireEvent.change(input, { target: { value: auto } });
    expect(lastCharacter().sheet.weaponMastery.maxOverride).toBe(null);
  });

  it('expands a detail card with stats and notes, and no mastery chip, when the kind is not mastered', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    const card = screen.getByTestId('item-viewer-card');
    expect(within(card).getAllByTestId('weapon-tag').map((t) => t.textContent)).toEqual(['Martial Melee', '1d8 Piercing', 'Finesse']);
    // Unmastered: neither a mastery chip nor a rules section
    expect(within(card).queryByText(/Mastery:/)).not.toBeInTheDocument();
    expect(within(card).queryByTestId('weapon-mastery-section')).not.toBeInTheDocument();
    expect(within(card).getByText('A slender blade.')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Unequip Rapier' })).toBeInTheDocument();
  });

  it('replaces the mastery chip with a rules section under the notes when the kind is mastered', () => {
    renderCard({ sheet: { weaponMastery: { kinds: ['Rapier'], maxOverride: null } } });
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    const card = screen.getByTestId('item-viewer-card');
    expect(within(card).getAllByTestId('weapon-tag').map((t) => t.textContent)).toEqual(['Martial Melee', '1d8 Piercing', 'Finesse']);

    const section = within(card).getByTestId('weapon-mastery-section');
    expect(within(section).getByText('Mastery: Vex')).toBeInTheDocument();
    expect(section).toHaveTextContent(/you have Advantage on your next attack roll/);
    // Sits below the notes, split by the standard subdivision line
    expect(within(card).getByTestId('item-viewer-notes').nextElementSibling).toContainElement(section);
    expect(section).toHaveClass('border-t', 'border-white/5');
  });

  it('reveals the rules in the open card when the Master button is pressed', () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    expect(screen.queryByTestId('weapon-mastery-section')).not.toBeInTheDocument();

    // Mastering expands the rules into the open card with the plain accordion animation, no text effects
    fireEvent.click(screen.getByRole('button', { name: 'Master Rapier' }));
    const section = within(screen.getByTestId('item-viewer-card')).getByTestId('weapon-mastery-section');
    expect(section.closest('.animate-accordion-down')).not.toBeNull();
    expect(within(section).getByText('Mastery: Vex')).toBeInTheDocument();

    // Unmastering folds it away (the accordion collapse; jsdom unmounts at once) and the card stays open
    fireEvent.click(screen.getByRole('button', { name: 'Unmaster Rapier' }));
    expect(screen.queryByTestId('weapon-mastery-section')).not.toBeInTheDocument();
    expect(screen.getByTestId('item-viewer-card')).toHaveTextContent('Rapier');
  });

  it('swaps the mastery section in place when switching weapons, so the card resizes once', () => {
    // True when anything between the section and the detail card runs its own expand animation
    const sectionAnimates = () => {
      const card = screen.getByTestId('item-viewer-card');
      let el = within(card).getByTestId('weapon-mastery-section');
      while (el && el !== card) {
        if (el.classList.contains('animate-accordion-down')) return true;
        el = el.parentElement;
      }
      return false;
    };

    renderCard({ sheet: { weaponMastery: { kinds: ['Rapier', 'Shortbow'], maxOverride: null } } });
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    expect(sectionAnimates()).toBe(false);

    // Switching to another mastered weapon: no separate expand animation on the section
    fireEvent.click(screen.getByRole('button', { name: 'View Shortbow' }));
    expect(sectionAnimates()).toBe(false);

    // From an unmastered weapon to a mastered one: the section is there at full size at once
    fireEvent.click(screen.getByRole('button', { name: 'View Longsword' }));
    expect(screen.queryByTestId('weapon-mastery-section')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View Rapier' }));
    expect(sectionAnimates()).toBe(false);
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
    expect(screen.queryByRole('button', { name: '+ Add Weapon' })).not.toBeInTheDocument();
    expect(screen.queryByText('+ Add Weapon')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Weapon' }));
    expect(screen.getByTestId('weapon-fields')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Weapon' })).toBeChecked();
  });

  it('shows the Mastery field in the form for 2014 characters too', () => {
    const character = makeCharacter({ items: [] });
    render(<Harness initial={{ ...character, ruleset: '2014' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Weapon' }));
    expect(screen.getByLabelText('Mastery')).toBeInTheDocument();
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
