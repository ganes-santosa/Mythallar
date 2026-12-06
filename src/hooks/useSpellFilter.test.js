import { describe, it, expect } from 'vitest';
import { filterSpells, matchesCastingTime } from './useSpellFilter';

const MOCK_SPELLS = [
  {
    id: 'acid-splash',
    name: 'Acid Splash',
    level: 0,
    school: 'Conjuration',
    classes: ['Sorcerer', 'Wizard'],
    concentration: false,
    ritual: false,
    components: { v: true, s: true, m: false },
    entries: ['You hurl a bubble of acid.'],
  },
  {
    id: 'fireball',
    name: 'Fireball',
    level: 3,
    school: 'Evocation',
    classes: ['Sorcerer', 'Wizard'],
    concentration: false,
    ritual: false,
    components: { v: true, s: true, m: 'guano' },
    entries: ['A bright streak flashes from your finger.'],
  },
  {
    id: 'detect-magic',
    name: 'Detect Magic',
    level: 1,
    school: 'Divination',
    classes: ['Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Wizard'],
    concentration: true,
    ritual: true,
    entries: ['For the duration, you sense the presence of magic.'],
  },
  {
    id: 'cure-wounds',
    name: 'Cure Wounds',
    level: 1,
    school: 'Evocation',
    classes: ['Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger'],
    concentration: false,
    ritual: false,
    entries: ['A creature you touch regains hit points.'],
  },
];

describe('filterSpells', () => {
  it('filters by search keyword in name or entries', () => {
    const res = filterSpells(MOCK_SPELLS, { search: 'fire' });
    expect(res.map(s => s.name)).toEqual(['Fireball']);

    const res2 = filterSpells(MOCK_SPELLS, { search: 'bubble' });
    expect(res2.map(s => s.name)).toEqual(['Acid Splash']);
  });

  it('filters by level', () => {
    const res = filterSpells(MOCK_SPELLS, { level: 0 });
    expect(res.map(s => s.name)).toEqual(['Acid Splash']);

    const resLevel1 = filterSpells(MOCK_SPELLS, { level: 1 });
    expect(resLevel1.map(s => s.name)).toEqual(['Detect Magic', 'Cure Wounds']);
  });

  it('filters by class', () => {
    const res = filterSpells(MOCK_SPELLS, { className: 'Druid' });
    expect(res.map(s => s.name)).toEqual(['Detect Magic', 'Cure Wounds']);
  });

  it('filters by school', () => {
    const res = filterSpells(MOCK_SPELLS, { school: 'Divination' });
    expect(res.map(s => s.name)).toEqual(['Detect Magic']);
  });

  it('filters Dunamancy specializations via school filter', () => {
    const dunamancySpells = [
      { id: 'gift-of-alacrity', name: 'Gift of Alacrity', school: 'Divination', specializations: ['Chronurgy'] },
      { id: 'magnify-gravity', name: 'Magnify Gravity', school: 'Transmutation', specializations: ['Graviturgy'] },
      { id: 'wristpocket', name: 'Wristpocket', school: 'Conjuration', specializations: ['Chronurgy', 'Graviturgy'] },
      { id: 'fireball', name: 'Fireball', school: 'Evocation' },
    ];

    const chronurgy = filterSpells(dunamancySpells, { school: 'Chronurgy' });
    expect(chronurgy.map(s => s.name)).toEqual(['Gift of Alacrity', 'Wristpocket']);

    const graviturgy = filterSpells(dunamancySpells, { school: 'Graviturgy' });
    expect(graviturgy.map(s => s.name)).toEqual(['Magnify Gravity', 'Wristpocket']);
  });

  it('filters by concentration and ritual', () => {
    const conc = filterSpells(MOCK_SPELLS, { concentration: true });
    expect(conc.map(s => s.name)).toEqual(['Detect Magic']);

    const rit = filterSpells(MOCK_SPELLS, { ritual: true });
    expect(rit.map(s => s.name)).toEqual(['Detect Magic']);
  });

  it('filters by V, S, M components', () => {
    const mat = filterSpells(MOCK_SPELLS, { compM: true });
    expect(mat.map(s => s.name)).toEqual(['Fireball']);
  });

  it('filters by homebrew only flag', () => {
    const spellsWithHomebrew = [
      ...MOCK_SPELLS,
      { id: 'hb-1', name: 'Blood Spear', source: 'Homebrew', level: 2 },
    ];
    const hbRes = filterSpells(spellsWithHomebrew, { isHomebrewOnly: true });
    expect(hbRes.map(s => s.name)).toEqual(['Blood Spear']);
  });

  it('filters by legacyMode (all, modern, legacy)', () => {
    const spellsWithLegacy = [
      { id: 'fireball', name: 'Fireball', isLegacy: false },
      { id: 'fireball-legacy', name: 'Fireball', isLegacy: true },
    ];
    const modern = filterSpells(spellsWithLegacy, { legacyMode: 'modern' });
    expect(modern.map(s => s.id)).toEqual(['fireball']);

    const legacy = filterSpells(spellsWithLegacy, { legacyMode: 'legacy' });
    expect(legacy.map(s => s.id)).toEqual(['fireball-legacy']);
  });

  it('shows homebrew spells in both modern and legacy edition filters', () => {
    const spells = [
      { id: 'fireball', name: 'Fireball', source: 'XPHB', isLegacy: false },
      { id: 'fireball-legacy', name: 'Fireball', source: 'PHB', isLegacy: true },
      { id: 'hb-1', name: 'Blood Spear', source: 'Homebrew' },
      { id: 'custom-1', name: 'Custom Bolt', source: 'Custom' },
    ];

    const modern = filterSpells(spells, { legacyMode: 'modern' });
    expect(modern.map(s => s.id)).toEqual(['fireball', 'hb-1', 'custom-1']);

    const legacy = filterSpells(spells, { legacyMode: 'legacy' });
    expect(legacy.map(s => s.id)).toEqual(['fireball-legacy', 'hb-1', 'custom-1']);
  });

  it('filters by source material', () => {
    const spells = [
      { id: 's1', name: 'Spell 1', source: 'TCoE' },
      { id: 's2', name: 'Spell 2', source: 'XGE' },
      { id: 's3', name: 'Spell 3', source: 'PHB' },
    ];
    const res = filterSpells(spells, { source: 'TCoE' });
    expect(res.map(s => s.id)).toEqual(['s1']);
  });

  it('hides UA spells only when hideUA is true', () => {
    const spells = [
      { id: 'a', name: 'A', source: 'UA' },
      { id: 'b', name: 'B', source: 'PHB' },
    ];
    expect(filterSpells(spells, { hideUA: true }).map(s => s.id)).toEqual(['b']);
    expect(filterSpells(spells, { hideUA: false }).map(s => s.id)).toEqual(['a', 'b']);
  });

  it('returns all spells when filters are empty or default', () => {
    const res = filterSpells(MOCK_SPELLS, {});
    expect(res.length).toBe(4);
  });

  it('filters by castingTime (all, action, bonus, reaction, other)', () => {
    const timedSpells = [
      { id: 'fireball', name: 'Fireball', time: '1 action' },
      { id: 'misty-step', name: 'Misty Step', time: '1 bonus' },
      { id: 'healing-word', name: 'Healing Word', time: '1 bonus action' },
      { id: 'shield', name: 'Shield', time: '1 reaction' },
      { id: 'counterspell', name: 'Counterspell', time: '1 reaction, which you take when you see a creature' },
      { id: 'find-familiar', name: 'Find Familiar', time: '1 hour' },
      { id: 'detect-magic', name: 'Detect Magic', time: '10 minute' },
      { id: 'custom-ritual', name: 'Custom Ritual', time: 'Special' },
      { id: 'blank-time', name: 'Blank Time' },
    ];

    expect(filterSpells(timedSpells, { castingTime: 'all' })).toHaveLength(9);
    expect(filterSpells(timedSpells, { castingTime: 'action' }).map(s => s.id)).toEqual(['fireball']);
    expect(filterSpells(timedSpells, { castingTime: 'bonus' }).map(s => s.id)).toEqual(['misty-step', 'healing-word']);
    expect(filterSpells(timedSpells, { castingTime: 'reaction' }).map(s => s.id)).toEqual(['shield', 'counterspell']);
    expect(filterSpells(timedSpells, { castingTime: 'other' }).map(s => s.id)).toEqual([
      'find-familiar',
      'detect-magic',
      'custom-ritual',
      'blank-time',
    ]);
    expect(matchesCastingTime('1 bonus action', 'action')).toBe(false);
    expect(matchesCastingTime(undefined, 'other')).toBe(true);
    expect(matchesCastingTime(undefined, 'all')).toBe(true);
  });
});
