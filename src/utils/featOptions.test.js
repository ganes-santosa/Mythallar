import { describe, it, expect } from 'vitest';
import { buildFeatOptions, filterFeatOptions, ASI_FEAT_NAME } from './featsCatalogue';

const CATALOGUE = [
  { name: 'Tough', source: 'PHB', typeLine: 'Feat' },
  { name: 'Tough', source: 'XPHB', typeLine: 'General Feat (Prerequisite: Level 4+)' },
  { name: 'Alert', source: 'XPHB', typeLine: 'Origin Feat' },
  { name: 'Ability Score Improvement', source: 'XPHB', typeLine: 'General Feat (Prerequisite: Level 4+) • +2 Any Ability, +1 to 2 Abilities' },
];

describe('buildFeatOptions', () => {
  it('dedupes by name, preferring the ruleset book, sorted A-Z', () => {
    const opts = buildFeatOptions(CATALOGUE, '2014');
    expect(opts.map((f) => `${f.name}|${f.source}`)).toEqual([
      'Ability Score Improvement|XPHB',
      'Alert|XPHB',
      'Tough|PHB',
    ]);
  });

  it('can pin Ability Score Improvement first and adds it when the catalogue has none', () => {
    const opts = buildFeatOptions(CATALOGUE.slice(0, 3), '2014', { pinAsi: true });
    expect(opts[0]).toEqual(expect.objectContaining({ name: ASI_FEAT_NAME, isAsi: true }));
    expect(buildFeatOptions(CATALOGUE, '2024', { pinAsi: true }).map((f) => f.name)).toEqual([
      'Ability Score Improvement',
      'Alert',
      'Tough',
    ]);
  });
});

describe('filterFeatOptions', () => {
  it('returns all options for an empty query, else prefix matches then contains', () => {
    const opts = buildFeatOptions(CATALOGUE, '2024');
    expect(filterFeatOptions(opts, '')).toBe(opts);
    expect(filterFeatOptions(opts, 'ou').map((f) => f.name)).toEqual(['Tough']);
    expect(filterFeatOptions(opts, 'a').map((f) => f.name)).toEqual(['Ability Score Improvement', 'Alert']);
  });
});

describe('buildFeatOptions for a level up', () => {
  const FULL = [
    ...CATALOGUE,
    { name: 'Archery', source: 'XPHB', typeLine: 'Fighting Style Feat' },
    { name: 'Boon of Fate', source: 'XPHB', typeLine: 'Epic Boon Feat (Prerequisite: Level 19+)' },
    { name: 'Aberrant Anatomy', source: 'RHW', typeLine: 'Dark Gift' },
    { name: 'Lucky', source: 'PHB', typeLine: 'Feat' },
  ];
  const names = (ruleset, level) => buildFeatOptions(FULL, ruleset, { pinAsi: true, levelUp: level }).map((f) => f.name);

  it('2024: general and origin feats; Epic Boons from level 19; no Fighting Styles or non-feats', () => {
    expect(names('2024', 4)).toEqual(['Ability Score Improvement', 'Alert', 'Lucky', 'Tough']);
    expect(names('2024', 19)).toEqual(['Ability Score Improvement', 'Alert', 'Boon of Fate', 'Lucky', 'Tough']);
  });

  it('2014: no 2024-only feats', () => {
    expect(names('2014', 4)).toEqual(['Ability Score Improvement', 'Lucky', 'Tough']);
    expect(buildFeatOptions(FULL, '2014', { pinAsi: true, levelUp: 4 })[2].source).toBe('PHB');
  });
});
