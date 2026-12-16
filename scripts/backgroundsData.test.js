import { describe, it, expect } from 'vitest';
import { buildBackgrounds, parseOriginFeat, parseFeatOptions, parseSkillChoice } from './backgroundsData.mjs';
import { buildSourceInfo } from './sources.mjs';

const info = buildSourceInfo([
  { id: 'PHB', published: '2014-08-19' },
  { id: 'XPHB', published: '2024-09-17' },
  { id: 'FRHoF', published: '2025-11-11' },
  { id: 'BGDIA', published: '2019-09-17' },
  { id: 'VRGR', published: '2021-05-18' },
  { id: 'RHW', published: '2026-06-16' },
  { id: 'SCC', published: '2021-12-07' },
]);

const feature = (name, text) => ({ type: 'entries', name: `Feature: ${name}`, entries: [text] });
const RAW = [
  { name: 'Acolyte', source: 'PHB', skillProficiencies: [{ insight: true, religion: true }], entries: [feature('Shelter of the Faithful', 'Temples help you.')] },
  {
    name: 'Acolyte',
    source: 'XPHB',
    edition: 'one',
    ability: [{ choose: { weighted: { from: ['int', 'wis', 'cha'], weights: [2, 1] } } }],
    feats: [{ 'magic initiate; cleric|xphb': true }],
    entries: [],
  },
  { name: 'Variant Acolyte (Zealot)', source: 'PHB', entries: [] },
  {
    name: "Baldur's Gate Acolyte",
    source: 'BGDIA',
    _copy: { name: 'Acolyte', source: 'PHB', _mod: { entries: { mode: 'appendArr', items: { type: 'entries', name: 'Baldur\'s Gate Feature', entries: ['Extra.'] } } } },
  },
  { name: 'Harper', source: 'FRHoF', edition: 'one', ability: [{ choose: { weighted: { from: ['dex', 'int', 'cha'] } } }], feats: [{ 'harper agent|frhof': true }], entries: [] },
  { name: 'Haunted One', source: 'VRGR', entries: [feature('Heart of Darkness', 'Commoners help you.')] },
  { name: 'Haunted One', source: 'RHW', edition: 'one', feats: [{ anyFromCategory: { category: ['DG'] } }], entries: [] },
  { name: 'Lorehold Student', source: 'SCC', feats: [{ 'strixhaven initiate|scc': true }], entries: [feature('Lorehold Initiate', 'Spells.')] },
  { name: 'Orc Grunt', source: 'WoW', entries: [] },
];

describe('parseOriginFeat', () => {
  it('names the feat, with its variant in brackets', () => {
    expect(parseOriginFeat([{ 'magic initiate; cleric|xphb': true }])).toBe('Magic Initiate (Cleric)');
    expect(parseOriginFeat([{ "lords' alliance agent|frhof": true }])).toBe("Lords' Alliance Agent");
    expect(parseOriginFeat([{ 'scion of the outer planes|sato': true }])).toBe('Scion of the Outer Planes');
    expect(parseOriginFeat([{ anyFromCategory: { category: ['DG'] } }])).toBeNull();
    expect(parseOriginFeat(undefined)).toBeNull();
  });
});

describe('choices a background leaves to the player', () => {
  it('reads skills to pick', () => {
    expect(parseSkillChoice([{ history: true, choose: { from: ['arcana', 'animal handling'] } }])).toEqual({ count: 1, from: ['arcana', 'animalHandling'] });
    expect(parseSkillChoice([{ choose: { from: ['insight', 'perception'], count: 2 } }])).toEqual({ count: 2, from: ['insight', 'perception'] });
    expect(parseSkillChoice([{ any: 2 }])).toEqual({ count: 2, from: 'all' });
    expect(parseSkillChoice([{ insight: true, religion: true }])).toBeNull();
  });

  it('reads feat options, named and by category', () => {
    expect(parseFeatOptions([{ 'survivor|rhw': true }, { anyFromCategory: { category: ['DG'] } }])).toEqual({ names: ['Survivor'], category: 'Dark Gift' });
    expect(parseFeatOptions([{ 'lucky|phb': true }, { 'skilled|phb': true }])).toEqual({ names: ['Lucky', 'Skilled'], category: null });
    expect(parseFeatOptions([{ 'alert|xphb': true }])).toEqual({ names: ['Alert'], category: null });
  });

  it('writes them on the background only where there is a choice', () => {
    const list = buildBackgrounds(
      [
        { name: 'Haunted One', source: 'RHW', edition: 'one', feats: [{ 'survivor|rhw': true }, { anyFromCategory: { category: ['DG'] } }], entries: [] },
        { name: 'Investigator', source: 'VRGR', skillProficiencies: [{ choose: { from: ['insight', 'perception'], count: 2 } }], entries: [] },
        { name: 'Sage', source: 'XPHB', edition: 'one', feats: [{ 'magic initiate; wizard|xphb': true }], skillProficiencies: [{ arcana: true, history: true }], entries: [] },
      ],
      info
    );
    const get = (name) => list.find((b) => b.name === name);
    expect(get('Haunted One')).toEqual(expect.objectContaining({ originFeat: 'Survivor', originFeatOptions: ['Survivor'], originFeatCategory: 'Dark Gift' }));
    expect(get('Investigator').skillChoice).toEqual({ count: 2, from: ['insight', 'perception'] });
    expect(get('Sage')).not.toHaveProperty('originFeatOptions');
    expect(get('Sage')).not.toHaveProperty('skillChoice');
  });
});

describe('buildBackgrounds', () => {
  const list = buildBackgrounds(RAW, info);
  const get = (id) => list.find((b) => b.id === id);

  it('keeps the ids of the Player\'s Handbook backgrounds', () => {
    expect(get('acolyte-2014')).toEqual(expect.objectContaining({ source: 'PHB', feature: { name: 'Shelter of the Faithful', description: 'Temples help you.' } }));
    expect(get('acolyte-2024')).toEqual(
      expect.objectContaining({ source: 'XPHB', eligibleAbilities: ['int', 'wis', 'cha'], originFeat: 'Magic Initiate (Cleric)', feature: null })
    );
  });

  it('reads every other book, by the ruleset the book was written for', () => {
    expect(get('harper-2024')).toEqual(expect.objectContaining({ source: 'FRHoF', originFeat: 'Harper Agent', eligibleAbilities: ['dex', 'int', 'cha'] }));
    expect(get('haunted-one-2014')).toEqual(expect.objectContaining({ source: 'VRGR' }));
    expect(get('haunted-one-2024')).toEqual(expect.objectContaining({ source: 'RHW', originFeat: null }));
  });

  it('writes out a background that copies another', () => {
    const bg = get("baldur's-gate-acolyte-2014");
    expect(bg.skillProficiencies).toEqual(['insight', 'religion']);
    expect(bg.feature.name).toBe('Shelter of the Faithful');
  });

  it('keeps the feat an older background gives', () => {
    expect(get('lorehold-student-2014')).toEqual(expect.objectContaining({ originFeat: 'Strixhaven Initiate', feature: expect.objectContaining({ name: 'Lorehold Initiate' }) }));
  });

  it('leaves out variants and excluded books', () => {
    expect(list.map((b) => b.name)).not.toContain('Variant Acolyte (Zealot)');
    expect(list.map((b) => b.name)).not.toContain('Orc Grunt');
  });
});
