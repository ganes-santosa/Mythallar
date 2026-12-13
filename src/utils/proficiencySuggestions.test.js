import { describe, it, expect } from 'vitest';
import { buildProficiencySuggestions, filterProficiencySuggestions } from './proficiencySuggestions';

const CATALOGUE = [
  { name: 'Rapier', source: 'PHB', typeLine: 'Martial Weapon', weapon: { category: 'martial' } },
  { name: 'Rapier', source: 'XPHB', typeLine: 'Martial Weapon', weapon: { category: 'martial' } },
  { name: 'Handaxe', source: 'XPHB', typeLine: 'Simple Weapon', weapon: { category: 'simple' } },
  { name: 'Rapier +1', source: 'DMG', typeLine: 'Weapon', weapon: { category: 'martial', magicBonus: 1 } },
  { name: "Thieves' Tools", source: 'XPHB', typeLine: 'Tool', category: 'gear' },
  { name: "Smith's Tools", source: 'XPHB', typeLine: "Artisan's Tools", category: 'gear' },
  { name: 'Lute', source: 'XPHB', typeLine: 'Instrument', category: 'gear' },
  { name: 'Rope', source: 'XPHB', typeLine: 'Adventuring Gear', category: 'gear' },
];

describe('buildProficiencySuggestions', () => {
  const lists = buildProficiencySuggestions(CATALOGUE);

  it('offers weapon groups first, then each base weapon once', () => {
    const names = lists.weapons.map((s) => s.name);
    expect(names.slice(0, 2)).toEqual(['Simple Weapons', 'Martial Weapons']);
    expect(names.filter((n) => n === 'Rapier')).toHaveLength(1);
    expect(names).toContain('Handaxe');
    expect(names).not.toContain('Rapier +1');
    expect(lists.weapons.find((s) => s.name === 'Rapier').typeLine).toBe('Martial Weapon');
  });

  it('offers armor training', () => {
    expect(lists.armor.map((s) => s.name)).toEqual(['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields']);
  });

  it('offers tools, instruments and gaming sets but not gear', () => {
    const names = lists.tools.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(["Thieves' Tools", "Smith's Tools", 'Lute']));
    expect(names).not.toContain('Rope');
  });

  it('offers languages once each', () => {
    const names = lists.languages.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['Common', 'Elvish', 'Draconic', 'Abyssal']));
    expect(names.filter((n) => n === 'Elvish')).toHaveLength(1);
  });
});

describe('filterProficiencySuggestions', () => {
  const list = buildProficiencySuggestions(CATALOGUE).weapons;

  it('ranks prefix matches before contains matches', () => {
    const names = filterProficiencySuggestions('mar', list, []).map((s) => s.name);
    expect(names[0]).toBe('Martial Weapons');
    expect(names).toContain('Martial Weapons with the Light Property');
  });

  it('hides entries the character already has, in any casing', () => {
    const names = filterProficiencySuggestions('weapons', list, ['simple weapons']).map((s) => s.name);
    expect(names).not.toContain('Simple Weapons');
    expect(names).toContain('Martial Weapons');
  });

  it('returns nothing for an empty query', () => {
    expect(filterProficiencySuggestions('  ', list, [])).toEqual([]);
  });
});
