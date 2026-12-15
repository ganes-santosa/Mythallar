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

  it('makes the item a weapon from a Weapon checkbox beside Requires Attunement', () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));

    const checkbox = screen.getByRole('checkbox', { name: 'Weapon' });
    expect(checkbox).not.toBeChecked();
    const attunement = screen.getByRole('checkbox', { name: 'Requires Attunement' });
    expect(checkbox.closest('label').parentElement).toBe(attunement.closest('label').parentElement);
    // No separate weapon section, label or mode buttons
    expect(screen.queryByText('Weapon:')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Customize' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('weapon-fields')).not.toBeInTheDocument();

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(screen.getByLabelText('Damage')).toBeInTheDocument();
    // Weapon stats sit below the description
    const description = screen.getByLabelText('Item Description');
    const fields = screen.getByTestId('weapon-fields');
    expect(description.compareDocumentPosition(fields) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(checkbox);
    expect(screen.queryByTestId('weapon-fields')).not.toBeInTheDocument();
  });

  it('gives each open form its own field ids so labels focus the right field', () => {
    render(
      <>
        <ItemsCard items={[]} onUpdateItems={vi.fn()} />
        <ItemsCard items={[]} onUpdateItems={vi.fn()} />
      </>
    );
    screen.getAllByRole('button', { name: /Add Item/i }).forEach((btn) => fireEvent.click(btn));
    screen.getAllByRole('checkbox', { name: 'Weapon' }).forEach((box) => fireEvent.click(box));

    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    // Labels still point at fields
    expect(screen.getAllByLabelText('Item Name')).toHaveLength(2);
  });

  it('shows a weapon example in the Item Name hint once Weapon is ticked', () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
    const nameInput = screen.getByLabelText('Item Name');
    expect(nameInput).toHaveAttribute('placeholder', 'e.g. Ring of Spell Storing');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));
    expect(nameInput).toHaveAttribute('placeholder', 'e.g. Sword of Answering');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));
    expect(nameInput).toHaveAttribute('placeholder', 'e.g. Ring of Spell Storing');
  });

  it('left-aligns every weapon field label, including Adjustments and Range', () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));
    fireEvent.click(screen.getByRole('button', { name: /Adjustments/ }));
    // Thrown shows the Range and Long fields
    fireEvent.change(screen.getByLabelText('Add Property'), { target: { value: 'thrown' } });

    const labels = within(screen.getByTestId('weapon-fields')).getAllByText(
      /^(Bonus|Ability|Proficient|Save|Misc To-Hit|Misc Damage|Range|Long)$/,
      { selector: 'label' }
    );
    expect(labels).toHaveLength(8);
    labels.forEach((label) => expect(label).not.toHaveClass('text-center'));
  });

  it('keeps the stat fields open and editable after picking a base weapon', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
    fireEvent.change(screen.getByLabelText('Item Name'), { target: { value: 'Grandpa\'s Blade' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));

    fireEvent.change(screen.getByLabelText('Base Weapon'), { target: { value: 'Longs' } });
    fireEvent.mouseDown(await within(await screen.findByRole('listbox')).findByText('Longsword', { selector: 'div' }));

    const damage = screen.getByLabelText('Damage');
    expect(damage).toHaveValue('1d8');
    fireEvent.change(damage, { target: { value: '2d6' } });

    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved.name).toBe('Grandpa\'s Blade');
    expect(saved.weapon).toMatchObject({ baseItem: 'Longsword', kind: 'Longsword', damage: '2d6', versatileDamage: '1d10' });
  });

  it('has no Equipped control and saves new weapons as equipped', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    expect(screen.queryByRole('button', { name: 'Equipped' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    expect(handleUpdate.mock.calls[0][0][0].equipped).toBe(true);
  });

  it('lists only the weapon\'s properties, with an Add Property picker', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    const fields = screen.getByTestId('weapon-fields');
    expect(within(fields).getByText('Finesse')).toBeInTheDocument();
    expect(within(fields).queryByRole('button', { name: /Heavy/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Add Property'), { target: { value: 'light' } });
    expect(within(fields).getByText('Light')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Finesse' }));
    expect(screen.queryByRole('button', { name: 'Remove Finesse' })).not.toBeInTheDocument();
    // A removed property goes back into the picker
    expect(within(screen.getByLabelText('Add Property')).getByRole('option', { name: 'Finesse' })).toBeInTheDocument();
  });

  it('keeps Adjustments collapsed until opened', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    const adjustments = screen.getByRole('button', { name: /Adjustments/ });
    expect(adjustments).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('Attack Ability')).not.toBeInTheDocument();

    fireEvent.click(adjustments);
    expect(screen.getByLabelText('Attack Ability')).toBeInTheDocument();
    expect(screen.getByLabelText('Magic Bonus')).toBeInTheDocument();
    expect(screen.getByLabelText('Misc Damage')).toBeInTheDocument();
  });

  it('hides the Mastery field for characters who cannot master weapons', async () => {
    const { unmount } = render(<ItemsCard items={[]} onUpdateItems={vi.fn()} canMasterWeapons={false} />);
    await openAddFormAndPick('Rapier', 'Rapi');
    expect(screen.queryByLabelText('Mastery')).not.toBeInTheDocument();
    unmount();

    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');
    expect(screen.getByLabelText('Mastery')).toHaveValue('vex');
  });

  it('autofills editable weapon fields from a catalogue weapon picked by name', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    expect(screen.getByRole('checkbox', { name: 'Weapon' })).toBeChecked();
    expect(screen.queryByTestId('weapon-summary')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Base Weapon')).toHaveValue('Rapier');
    expect(screen.getByLabelText('Weapon Category')).toHaveValue('martial');
    expect(screen.getByLabelText('Damage')).toHaveValue('1d8');
    expect(screen.getByLabelText('Damage Type')).toHaveValue('piercing');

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
    expect(screen.getByLabelText('Base Weapon')).toHaveValue('Longsword');
    expect(screen.getByLabelText('Versatile Damage')).toHaveValue('1d10');
    expect(screen.getByRole('button', { name: /Adjustments/ })).toHaveTextContent('+3 Bonus');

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
    expect(screen.queryByText('Sword of Answering', { selector: 'div' })).not.toBeInTheDocument();
  });

  it('shows versatile and range fields only when the weapon needs them', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    expect(screen.getByLabelText('Damage')).toHaveValue('1d8');
    expect(screen.queryByLabelText('Versatile Damage')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Normal Range')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Add Property'), { target: { value: 'versatile' } });
    expect(screen.getByLabelText('Versatile Damage')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Add Property'), { target: { value: 'thrown' } });
    expect(screen.getByLabelText('Normal Range')).toBeInTheDocument();
    expect(screen.getByLabelText('Long Range')).toBeInTheDocument();
  });

  it('requires a base weapon for magic variants and renames to the base weapon', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    const nameInput = await openAddFormAndPick('+1 Weapon', '+1 W');

    expect(screen.getByTestId('weapon-fields')).toBeInTheDocument();
    // Collapsed Adjustments still show the bonus in their hint
    const adjustments = screen.getByRole('button', { name: /Adjustments/ });
    expect(adjustments).toHaveTextContent('+1 Bonus');
    fireEvent.click(adjustments);
    expect(screen.getByLabelText('Magic Bonus')).toHaveValue('1');

    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    expect(handleUpdate).not.toHaveBeenCalled();
    expect(screen.getByText('Base Weapon Required')).toBeInTheDocument();

    const baseInput = screen.getByLabelText('Base Weapon');
    fireEvent.change(baseInput, { target: { value: 'Longs' } });
    const fields = screen.getByTestId('weapon-fields');
    fireEvent.mouseDown(await within(await screen.findByRole('listbox')).findByText('Longsword', { selector: 'div' }));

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
    fireEvent.mouseDown(await within(await screen.findByRole('listbox')).findByText('Rapier', { selector: 'div' }));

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
    fireEvent.click(screen.getByRole('button', { name: 'Update Item' }));

    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved.equipped).toBe(false);
    expect(saved.weapon.miscToHit).toBe(2);
    expect(saved.weapon.baseItem).toBe('Rapier');
  });

  it('removes weapon data when Weapon is unchecked while editing', () => {
    const handleUpdate = vi.fn();
    const item = { id: 'w1', name: 'Torch', category: 'gear', color: 'slate', quantity: 1, note: '', equipped: true, weapon: { kind: 'Torch', category: 'improvised', damage: '1', damageType: 'fire' } };
    render(<ItemsCard items={[item]} onUpdateItems={handleUpdate} />);

    fireEvent.click(screen.getByTestId('item-chip-w1'));
    fireEvent.click(screen.getByLabelText('Edit Torch'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update Item' }));

    const saved = handleUpdate.mock.calls[0][0][0];
    expect(saved).not.toHaveProperty('weapon');
    expect(saved).not.toHaveProperty('equipped');
  });

  it('offers no damage type for a weapon without damage dice', () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));

    const type = screen.getByLabelText('Damage Type');
    expect(type).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Damage'), { target: { value: '1d6' } });
    expect(type).toHaveValue('bludgeoning');
  });

  it('picks a base weapon typed in full without choosing it from the list', async () => {
    const handleUpdate = vi.fn();
    render(<ItemsCard items={[]} onUpdateItems={handleUpdate} />);
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));
    fireEvent.change(screen.getByLabelText('Item Name'), { target: { value: 'Old Blade' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Weapon' }));

    const base = screen.getByLabelText('Base Weapon');
    fireEvent.change(base, { target: { value: 'longsword' } });
    await screen.findByRole('listbox');
    fireEvent.blur(base);

    expect(screen.getByLabelText('Damage')).toHaveValue('1d8');
    expect(base).toHaveValue('Longsword');
    fireEvent.click(screen.getByRole('button', { name: 'Save Item' }));
    expect(handleUpdate.mock.calls[0][0][0].weapon).toMatchObject({ baseItem: 'Longsword', kind: 'Longsword' });
  });

  it('restores the current base weapon when unmatched text is left in the field', async () => {
    render(<ItemsCard items={[]} onUpdateItems={vi.fn()} />);
    await openAddFormAndPick('Rapier', 'Rapi');

    const base = screen.getByLabelText('Base Weapon');
    expect(base).toHaveValue('Rapier');
    fireEvent.change(base, { target: { value: 'Rapierzz' } });
    fireEvent.blur(base);
    expect(base).toHaveValue('Rapier');
  });

  it('keeps adjustments when a catalogue weapon is picked by name while editing', async () => {
    const handleUpdate = vi.fn();
    const item = {
      id: 'w1',
      name: 'Rapier',
      category: 'gear',
      color: 'slate',
      quantity: 1,
      note: '',
      equipped: true,
      weapon: { baseItem: 'Rapier', kind: 'Rapier', category: 'martial', attackType: 'melee', damage: '1d8', damageType: 'piercing', properties: ['finesse'], mastery: 'vex', magicBonus: 0, ability: 'str', proficient: 'auto', miscToHit: 2, miscDamage: 1, save: null },
    };
    render(<ItemsCard items={[item]} onUpdateItems={handleUpdate} />);
    fireEvent.click(screen.getByTestId('item-chip-w1'));
    fireEvent.click(screen.getByLabelText('Edit Rapier'));

    const nameInput = screen.getByLabelText('Item Name');
    fireEvent.change(nameInput, { target: { value: 'Longs' } });
    fireEvent.mouseDown(await within(await screen.findByRole('listbox')).findByText('Longsword', { selector: 'div' }));
    fireEvent.click(screen.getByRole('button', { name: 'Update Item' }));

    const saved = handleUpdate.mock.calls[0][0][0].weapon;
    expect(saved).toMatchObject({ baseItem: 'Longsword', damage: '1d8', versatileDamage: '1d10', ability: 'str', miscToHit: 2, miscDamage: 1 });
  });

});
