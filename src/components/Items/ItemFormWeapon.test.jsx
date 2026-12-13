import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import ItemsCard from '../CharacterSheet/ItemsCard';
import { resetItemsCatalogueCache } from '../../utils/itemsCatalogue';

const CATALOGUE = [
  {
    name: 'Rapier',
    source: 'XPHB',
    typeLine: 'Melee Weapon',
    category: 'gear',
    color: 'none',
    requiresAttunement: false,
    description: 'Melee Weapon',
    weapon: { kind: 'Rapier', category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: null, damageType: 'piercing', range: null, properties: ['finesse'], mastery: 'vex' },
  },
  {
    name: 'Longsword',
    source: 'XPHB',
    typeLine: 'Melee Weapon',
    category: 'gear',
    color: 'none',
    requiresAttunement: false,
    description: 'Melee Weapon',
    weapon: { kind: 'Longsword', category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: '1d10', damageType: 'slashing', range: null, properties: ['versatile'], mastery: 'sap' },
  },
  {
    name: 'Sword of Answering',
    source: 'XDMG',
    typeLine: 'Melee Weapon, Legendary (Requires Attunement)',
    category: 'magic',
    rarity: 'legendary',
    color: 'amber',
    requiresAttunement: true,
    description: 'Melee Weapon, Legendary (Requires Attunement)',
    weapon: { kind: 'Longsword', baseItem: 'Longsword', magicBonus: 3, category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: '1d10', damageType: 'slashing', range: null, properties: ['versatile'], mastery: 'sap' },
  },
  {
    name: '+1 Weapon',
    source: 'XDMG',
    typeLine: 'Weapon, Uncommon',
    category: 'magic',
    rarity: 'uncommon',
    color: 'emerald',
    requiresAttunement: false,
    description: 'Weapon, Uncommon\n\nYou have a bonus to attack and damage rolls made with this magic weapon.',
    weaponVariant: { magicBonus: 1 },
  },
];

async function openAddFormAndPick(name, query = name.slice(0, 4)) {
  fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
  const nameInput = screen.getByLabelText('Item Name');
  fireEvent.change(nameInput, { target: { value: query } });
  const option = await screen.findByText(name, { selector: 'div' });
  fireEvent.mouseDown(option);
  return nameInput;
}

describe('Item form weapon section', () => {
  beforeEach(() => {
    resetItemsCatalogueCache();
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => CATALOGUE });
  });

  it('shows and hides the Weapon section with Use as Weapon', () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));

    expect(screen.queryByTestId('weapon-fields')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Use as Weapon'));
    expect(screen.getByTestId('weapon-fields')).toBeInTheDocument();
    expect(screen.getByText('Weapon:')).toBeInTheDocument();
    // No catalogue base yet, so the full fields show
    expect(screen.getByLabelText('Damage')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Use as Weapon'));
    expect(screen.queryByTestId('weapon-fields')).not.toBeInTheDocument();
  });

  it('autofills weapon stats from a catalogue weapon and shows the summary line', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    expect(screen.getByLabelText('Use as Weapon')).toBeChecked();
    expect(screen.getByTestId('weapon-summary')).toHaveTextContent('Martial Melee · 1d8 Piercing · Finesse · Mastery: Vex');
    expect(screen.queryByLabelText('Damage')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Equipped' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved).toMatchObject({ name: 'Rapier', equipped: true });
    expect(saved.weapon).toMatchObject({ baseItem: 'Rapier', kind: 'Rapier', damage: '1d8', mastery: 'vex', properties: ['finesse'] });
  });

  it('autofills a named magic weapon with its base weapon and bonus', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    const nameInput = await openAddFormAndPick('Sword of Answering', 'Swor');

    expect(nameInput).toHaveValue('Sword of Answering');
    expect(screen.getByTestId('weapon-summary')).toHaveTextContent('Martial Melee · +3 · 1d8 / 1d10 Slashing');

    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved.name).toBe('Sword of Answering');
    expect(saved.weapon).toMatchObject({ baseItem: 'Longsword', kind: 'Longsword', magicBonus: 3, mastery: 'sap' });
  });

  it('offers only plain weapons as base weapons', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('+1 Weapon', '+1 W');
    fireEvent.change(screen.getByLabelText('Base Weapon'), { target: { value: 'Swor' } });
    const fields = screen.getByTestId('weapon-fields');
    expect(within(fields).queryByText('Sword of Answering', { selector: 'div' })).not.toBeInTheDocument();
  });

  it('reveals the full fields with Customize and shows conditional fields', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    expect(screen.getByLabelText('Damage')).toHaveValue('1d8');
    expect(screen.queryByLabelText('Versatile Damage')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Normal Range')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Versatile' }));
    expect(screen.getByLabelText('Versatile Damage')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Thrown' }));
    expect(screen.getByLabelText('Normal Range')).toBeInTheDocument();
    expect(screen.getByLabelText('Long Range')).toBeInTheDocument();
  });

  it('requires a base weapon for magic variants and renames to the base weapon', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    const nameInput = await openAddFormAndPick('+1 Weapon', '+1 W');

    expect(screen.getByTestId('weapon-fields')).toBeInTheDocument();
    expect(screen.getByLabelText('Magic Bonus')).toHaveValue('1');

    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    expect(handleUpdate).not.toHaveBeenCalled();
    expect(screen.getByText('Base Weapon Required')).toBeInTheDocument();

    const baseInput = screen.getByLabelText('Base Weapon');
    fireEvent.change(baseInput, { target: { value: 'Longs' } });
    const fields = screen.getByTestId('weapon-fields');
    fireEvent.mouseDown(await within(fields).findByText('Longsword', { selector: 'div' }));

    expect(nameInput).toHaveValue('Longsword, +1');
    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved.name).toBe('Longsword, +1');
    expect(saved.category).toBe('magic');
    expect(saved.weapon).toMatchObject({ baseItem: 'Longsword', kind: 'Longsword', magicBonus: 1, damage: '1d8', versatileDamage: '1d10' });
  });

  it('does not overwrite a name the user edited before picking the base weapon', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    const nameInput = await openAddFormAndPick('+1 Weapon', '+1 W');
    fireEvent.change(nameInput, { target: { value: 'Dawnbringer' } });

    fireEvent.change(screen.getByLabelText('Base Weapon'), { target: { value: 'Rapi' } });
    const fields = screen.getByTestId('weapon-fields');
    fireEvent.mouseDown(await within(fields).findByText('Rapier', { selector: 'div' }));

    expect(nameInput).toHaveValue('Dawnbringer');
  });

  it('keeps weapon overrides through an edit and save', () => {
    const handleUpdate = vi.fn();
    const item = {
      id: 'w1',
      name: 'Rapier',
      category: 'gear',
      color: 'slate',
      quantity: 1,
      note: '',
      equipped: false,
      weapon: { baseItem: 'Rapier', kind: 'Rapier', category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: '', damageType: 'piercing', range: null, properties: ['finesse'], mastery: 'vex', magicBonus: 0, ability: 'auto', proficient: 'auto', miscToHit: 2, miscDamage: 0, save: null },
    };
    render(<ItemsCard items={[item]} onUpdateItems={handleUpdate} />);

    fireEvent.click(screen.getByTestId('item-chip-w1'));
    fireEvent.click(screen.getByLabelText('Edit Rapier'));
    expect(screen.getByRole('button', { name: 'Equipped' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Update Item' }));

    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved.equipped).toBe(false);
    expect(saved.weapon.miscToHit).toBe(2);
    expect(saved.weapon.baseItem).toBe('Rapier');
  });

  it('removes weapon data when Use as Weapon is turned off while editing', () => {
    const handleUpdate = vi.fn();
    const item = { id: 'w1', name: 'Torch', category: 'gear', color: 'slate', quantity: 1, note: '', equipped: true, weapon: { kind: 'Torch', category: 'improvised', damage: '1', damageType: 'fire' } };
    render(<ItemsCard items={[item]} onUpdateItems={handleUpdate} />);

    fireEvent.click(screen.getByTestId('item-chip-w1'));
    fireEvent.click(screen.getByLabelText('Edit Torch'));
    fireEvent.click(screen.getByLabelText('Use as Weapon'));
    fireEvent.click(screen.getByRole('button', { name: 'Update Item' }));

    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved).not.toHaveProperty('weapon');
    expect(saved).not.toHaveProperty('equipped');
  });

  it('saves the equipped toggle', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    fireEvent.click(screen.getByRole('button', { name: 'Equipped' }));
    expect(screen.getByRole('button', { name: 'Equipped' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    expect(handleUpdate.mock.calls[0][0][0].equipped).toBe(false);
  });
});
