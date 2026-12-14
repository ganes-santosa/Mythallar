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
