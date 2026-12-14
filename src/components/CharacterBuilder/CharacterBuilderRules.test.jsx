import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import CharacterBuilderModal from './CharacterBuilderModal';

const classes = [
  {
    id: 'cleric-2024', name: 'Cleric', edition: '2024', hitDie: 8, hitDieString: 'd8', savingThrows: ['wis', 'cha'],
    description: 'Divine caster', armorProficiencies: ['light', 'medium', 'shield'], weaponProficiencies: ['simple'],
    skillChoices: { count: 2, from: ['history', 'insight'] },
    level1Features: [
      { name: 'Divine Order', description: 'Choose a sacred role.' },
      { name: 'Protector', description: 'Martial weapons and Heavy armor.' },
      { name: 'Thaumaturge', description: 'One extra cantrip.' },
    ],
  },
  {
    id: 'cleric-2014', name: 'Cleric', edition: '2014', hitDie: 8, hitDieString: 'd8', savingThrows: ['wis', 'cha'],
    description: 'Classic Cleric', skillChoices: { count: 2, from: ['history', 'insight'] },
    level1Features: [{ name: 'Divine Domain', description: 'Choose a domain.' }],
    subclasses: [
      {
        name: 'Life Domain', shortName: 'Life',
        features: [
          { name: 'Life Domain', level: 1, description: 'Intro.' },
          { name: 'Disciple of Life', level: 1, description: 'Heal more.' },
        ],
      },
    ],
  },
];
const species = [
  { id: 'human-2024', name: 'Human', edition: '2024', speed: 30, size: 'Medium', darkvision: 0, traits: [], subraces: [] },
  {
    id: 'half-elf-2014', name: 'Half-Elf', edition: '2014', speed: 30, size: 'Medium', darkvision: 60,
    abilityBonuses: { cha: 2, choose: { count: 2, amount: 1, from: ['str', 'dex', 'con', 'int', 'wis'] } },
    traits: [{ name: 'Fey Ancestry', description: 'Charm resistance.' }], subraces: [],
  },
];
const backgrounds = [
  { id: 'sage-2024', name: 'Sage', edition: '2024', eligibleAbilities: ['con', 'int', 'wis'], skillProficiencies: [] },
  { id: 'sage-2014', name: 'Sage', edition: '2014', eligibleAbilities: [], skillProficiencies: [] },
];

beforeEach(() => {
  vi.restoreAllMocks();
  global.fetch = vi.fn().mockImplementation((url) => {
    const json = url.includes('classes.json') ? classes
      : url.includes('species.json') ? species
      : url.includes('backgrounds.json') ? backgrounds
      : [];
    return Promise.resolve({ ok: true, json: async () => json });
  });
});

async function finish() {
  for (let i = 0; i < 12 && !screen.queryByRole('button', { name: /Create Character/i }); i += 1) {
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    // let the next section settle
    await screen.findAllByRole('heading');
  }
  fireEvent.click(screen.getByRole('button', { name: /Create Character/i }));
}

describe('Character Builder rule choices', () => {
  it('2014: free racial ability picks are applied', async () => {
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);
    fireEvent.click(await screen.findByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    const card = await screen.findByTestId('racial-choice-card');
    expect(within(card).getByText('Choose 2 Abilities for +1 (0/2):')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'CHA' })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'DEX' }));
    fireEvent.click(within(card).getByRole('button', { name: 'CON' }));
    fireEvent.click(within(card).getByRole('button', { name: 'STR' })); // third pick is ignored

    await finish();
    const bonuses = onCreate.mock.calls[0][0].sheet.abilities.scoreBonuses;
    expect(bonuses).toEqual({ str: 0, dex: 1, con: 1, int: 0, wis: 0, cha: 2 });
  });

  it('2014: a class that picks its subclass at level 1 can pick it in the builder', async () => {
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);
    fireEvent.click(await screen.findByText(/D&D 5th Edition 2014 \(Legacy\)/i));

    fireEvent.change(await screen.findByLabelText('Select Divine Domain'), { target: { value: 'Life Domain' } });
    await finish();
    const created = onCreate.mock.calls[0][0];
    expect(created.classes[0].subclass).toBe('Life Domain');
    expect(created.sheet.trackedResources.map((r) => r.name)).toContain('Disciple of Life');
  });

  it('2024: an either/or class feature is picked in the builder', async () => {
    const onCreate = vi.fn();
    render(<CharacterBuilderModal isOpen={true} onClose={vi.fn()} onCreate={onCreate} />);
    await screen.findByRole('heading', { name: /Choose your ruleset/i });

    const picker = await screen.findByTestId('option-picker-Divine Order');
    expect(screen.queryByLabelText('Select Divine Domain')).not.toBeInTheDocument();
    fireEvent.click(within(picker).getByRole('button', { name: 'Thaumaturge' }));
    fireEvent.click(within(picker).getByRole('button', { name: 'Protector' })); // replaces the first pick

    await finish();
    const created = onCreate.mock.calls[0][0];
    expect(created.sheet.trackedResources.map((r) => r.name)).toEqual(['Divine Order: Protector']);
    expect(created.sheet.proficiencies.armor).toContain('Heavy Armor');
  });
});
