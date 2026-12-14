import { describe, it, expect } from 'vitest';
import { resolveFeatureOptions, isOptionListFeature } from './featureOptions';

const CLERIC_L1 = [
  { name: 'Divine Order', level: 1, description: 'Choose a sacred role.' },
  { name: 'Protector', level: 1, description: 'Martial weapons and Heavy armor.' },
  { name: 'Spellcasting', level: 1, description: 'Cast spells.' },
  { name: 'Thaumaturge', level: 1, description: 'One extra cantrip.' },
];
const ctx = { className: 'Cleric', ruleset: '2024' };

describe('resolveFeatureOptions', () => {
  it('keeps only the picked option, named after its parent', () => {
    const out = resolveFeatureOptions(CLERIC_L1, { ...ctx, picks: { 'Divine Order': 'Protector' } });
    expect(out.features.map((f) => f.name)).toEqual(['Divine Order: Protector', 'Spellcasting']);
    expect(out.features[0].description).toBe('Martial weapons and Heavy armor.');
    expect(out.grants).toEqual({ armor: ['Heavy Armor'], weapons: ['Martial Weapons'] });
    expect(out.groups).toEqual([
      {
        parent: 'Divine Order',
        description: 'Choose a sacred role.',
        options: [
          { name: 'Protector', description: 'Martial weapons and Heavy armor.' },
          { name: 'Thaumaturge', description: 'One extra cantrip.' },
        ],
        picked: 'Protector',
      },
    ]);
  });

  it('with no pick, keeps one entry that lists the options', () => {
    const out = resolveFeatureOptions(CLERIC_L1, ctx);
    expect(out.features.map((f) => f.name)).toEqual(['Divine Order', 'Spellcasting']);
    expect(out.features[0].description).toContain('Protector: Martial weapons and Heavy armor.');
    expect(out.features[0].description).toContain('Thaumaturge: One extra cantrip.');
    expect(out.grants).toEqual({ armor: [], weapons: [] });
    expect(out.groups[0].picked).toBe(null);
  });

  it('leaves other classes and editions alone', () => {
    const out = resolveFeatureOptions(CLERIC_L1, { className: 'Cleric', ruleset: '2014' });
    expect(out.features).toHaveLength(4);
    expect(out.groups).toEqual([]);
  });

  it('spots list-only rows', () => {
    expect(isOptionListFeature('Eldritch Invocation Options')).toBe(true);
    expect(isOptionListFeature('Metamagic Options')).toBe(true);
    expect(isOptionListFeature('Infusions Known')).toBe(true);
    expect(isOptionListFeature('Metamagic')).toBe(false);
  });
});
