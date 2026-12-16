import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildFeaturesCatalogue, matchFeatureSuggestions, suggestionToFeatureFields } from './featuresCatalogue';

const CLASSES = [
  {
    name: 'Fighter',
    edition: '2024',
    source: 'XPHB',
    table: { columns: ['Second Wind'], rows: [['2'], ['2'], ['2'], ['3'], ['3']] },
    features: [
      { name: 'Second Wind', level: 1, description: 'Regain HP.' },
      { name: 'Action Surge', level: 2, description: 'One extra action.' },
      { name: 'Fighter Subclass', level: 3, description: 'Choose a subclass.' },
      { name: 'Ability Score Improvement', level: 4, description: 'ASI.' },
      { name: 'Extra Attack', level: 5, description: 'Attack twice.' },
    ],
    subclasses: [
      {
        name: 'Champion',
        source: 'XPHB',
        features: [
          { name: 'Champion', level: 3, description: 'Intro text.' },
          { name: 'Improved Critical', level: 3, description: 'Crit on 19.' },
        ],
      },
    ],
  },
  {
    name: 'Fighter',
    edition: '2014',
    source: 'PHB',
    features: [{ name: 'Second Wind', level: 1, description: 'Old second wind.' }],
    subclasses: [],
  },
  {
    name: 'Paladin',
    edition: '2024',
    source: 'XPHB',
    features: [{ name: 'Extra Attack', level: 5, description: 'Paladin attacks twice.' }],
    subclasses: [],
  },
];
const SPECIES = [
  {
    name: 'Elf',
    edition: '2024',
    source: 'XPHB',
    traits: [{ name: 'Fey Ancestry', description: 'Advantage against Charmed.' }],
    subraces: [{ name: 'Drow', traits: [{ name: 'Drow Lineage', description: 'Dancing Lights.' }] }],
  },
  { name: 'Elf', edition: '2014', source: 'PHB', traits: [{ name: 'Fey Ancestry', description: 'Old fey ancestry.' }], subraces: [] },
];

describe('buildFeaturesCatalogue', () => {
  const list = buildFeaturesCatalogue({ classes: CLASSES, species: SPECIES });
  const find = (name, edition = '2024') => list.filter((f) => f.name === name && f.edition === edition);

  it('lists class, subclass and species features with where they come from', () => {
    expect(find('Second Wind')[0]).toEqual(
      expect.objectContaining({ origin: 'class', className: 'Fighter', level: 1, typeLine: 'Fighter 1 · Class Feature', source: 'XPHB', description: 'Regain HP.' })
    );
    expect(find('Improved Critical')[0]).toEqual(
      expect.objectContaining({ origin: 'subclass', className: 'Fighter', subclassName: 'Champion', typeLine: 'Champion 3 · Subclass Feature' })
    );
    expect(find('Fey Ancestry')[0]).toEqual(expect.objectContaining({ origin: 'species', speciesName: 'Elf', typeLine: 'Elf · Species Feature' }));
    expect(find('Fey Ancestry', '2014')[0]).toEqual(expect.objectContaining({ origin: 'race', typeLine: 'Elf · Racial Feature' }));
    expect(find('Drow Lineage')[0]).toEqual(expect.objectContaining({ origin: 'species', typeLine: 'Elf (Drow) · Species Feature' }));
  });

  it('leaves out rows that are not features of their own', () => {
    expect(find('Fighter Subclass')).toHaveLength(0);
    expect(find('Ability Score Improvement')).toHaveLength(0);
    // The subclass's own intro entry
    expect(find('Champion')).toHaveLength(0);
  });
});

describe('matchFeatureSuggestions', () => {
  const list = buildFeaturesCatalogue({ classes: CLASSES, species: SPECIES });

  it('needs two characters and matches by name', () => {
    expect(matchFeatureSuggestions('s', list, { ruleset: '2024' })).toEqual([]);
    expect(matchFeatureSuggestions('second', list, { ruleset: '2024' }).map((f) => f.name)).toEqual(['Second Wind']);
  });

  it("offers the character's edition only, or both when there is none", () => {
    expect(matchFeatureSuggestions('second wind', list, { ruleset: '2014' }).map((f) => f.description)).toEqual(['Old second wind.']);
    expect(matchFeatureSuggestions('second wind', list, {})).toHaveLength(2);
  });

  it("puts the character's own classes first", () => {
    const names = (classes) =>
      matchFeatureSuggestions('extra attack', list, { ruleset: '2024', classes }).map((f) => f.className);
    expect(names([{ className: 'Paladin', level: 5 }])).toEqual(['Paladin', 'Fighter']);
    expect(names([{ className: 'Fighter', level: 5 }])).toEqual(['Fighter', 'Paladin']);
  });

  it('shows the uses a limited feature has at the character\'s level in that class', () => {
    const at = (level) =>
      matchFeatureSuggestions('second wind', list, { ruleset: '2024', classes: [{ className: 'Fighter', level }] })[0].trackedResource;
    expect(at(1)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at(4)).toEqual({ max: 3, resetOn: 'LR' });
    expect(matchFeatureSuggestions('improved critical', list, { ruleset: '2024' })[0].trackedResource).toBeUndefined();
  });
});

describe('suggestionToFeatureFields', () => {
  const list = buildFeaturesCatalogue({ classes: CLASSES, species: SPECIES });

  it('fills name, description with its origin line, and uses', () => {
    const [wind] = matchFeatureSuggestions('second wind', list, { ruleset: '2024', classes: [{ className: 'Fighter', level: 1 }] });
    expect(suggestionToFeatureFields(wind)).toEqual({
      name: 'Second Wind',
      note: 'Class Feature\n\nRegain HP.',
      tracked: true,
      max: 2,
      resetOn: 'LR',
    });
    const [crit] = matchFeatureSuggestions('improved critical', list, { ruleset: '2024' });
    expect(suggestionToFeatureFields(crit)).toEqual({ name: 'Improved Critical', note: 'Subclass Feature\n\nCrit on 19.', tracked: false });
  });
});

describe('background features and feats', () => {
  const BACKGROUNDS = [
    { name: 'Acolyte', edition: '2014', source: 'PHB', feature: { name: 'Shelter of the Faithful', description: 'Temples help you.' } },
    { name: 'Acolyte', edition: '2024', source: 'XPHB', feature: null },
  ];
  const FEATS = [
    { name: 'Crafter', source: 'XPHB', typeLine: 'Origin Feat', trackedResource: { max: 1, resetOn: 'LR' }, description: 'Origin Feat\n\nYou craft.' },
    { name: 'Alert', source: 'XPHB', typeLine: 'Origin Feat', description: 'Origin Feat\n\nNew alert.' },
    { name: 'Alert', source: 'PHB', typeLine: 'Feat', description: 'Feat\n\nOld alert.' },
    { name: 'Fey Touched', source: 'TCE', typeLine: 'Feat • +1 INT/WIS/CHA', description: 'Feat\n\nMisty Step.' },
  ];
  const list = buildFeaturesCatalogue({ classes: CLASSES, species: SPECIES, backgrounds: BACKGROUNDS, feats: FEATS });
  const names = (q, ruleset) => matchFeatureSuggestions(q, list, { ruleset }).map((f) => `${f.name}|${f.source}`);

  it('lists background features with their origin line', () => {
    const [shelter] = matchFeatureSuggestions('shelter', list, { ruleset: '2014' });
    expect(shelter).toEqual(expect.objectContaining({ origin: 'background', typeLine: 'Acolyte · Background Feature' }));
    expect(suggestionToFeatureFields(shelter).note).toBe('Background Feature\n\nTemples help you.');
    expect(names('shelter', '2024')).toEqual([]);
  });

  it('lists feats, each carrying its catalogue record and uses', () => {
    const [crafter] = matchFeatureSuggestions('crafter', list, { ruleset: '2024' });
    expect(crafter).toEqual(
      expect.objectContaining({ origin: 'feat', typeLine: 'Origin Feat', source: 'XPHB', trackedResource: { max: 1, resetOn: 'LR' }, feat: FEATS[0] })
    );
  });

  it("offers a feat's own edition when both books have it, and other books' feats to both", () => {
    expect(names('alert', '2024')).toEqual(['Alert|XPHB']);
    expect(names('alert', '2014')).toEqual(['Alert|PHB']);
    expect(names('crafter', '2014')).toEqual([]);
    expect(names('fey touched', '2024')).toEqual(['Fey Touched|TCE']);
    expect(names('fey touched', '2014')).toEqual(['Fey Touched|TCE']);
  });
});

describe('class options and campaign gifts', () => {
  const OPTIONS = [
    { name: 'Agonizing Blast', source: 'XPHB', edition: '2024', kind: 'Eldritch Invocation', classNames: ['Warlock'], description: 'Add Charisma.' },
    { name: 'Agonizing Blast', source: 'PHB', edition: '2014', kind: 'Eldritch Invocation', classNames: ['Warlock'], description: 'Old text.' },
    { name: 'Archery', source: 'PHB', edition: '2014', kind: 'Fighting Style', classNames: ['Fighter', 'Ranger'], description: '+2 ranged.' },
    { name: 'Boon of Fate', source: 'DMG', kind: 'Epic Boon', description: 'Fate text.' },
    { name: 'Extra Attack Charm', source: 'DMG', kind: 'Charm', description: 'Charm text.' },
  ];
  const list = buildFeaturesCatalogue({ classes: CLASSES, species: SPECIES, options: OPTIONS });

  it('lists options with what they are and whose they are', () => {
    const [blast] = matchFeatureSuggestions('agonizing', list, { ruleset: '2024' });
    expect(blast).toEqual(expect.objectContaining({ origin: 'option', typeLine: 'Eldritch Invocation · Warlock', source: 'XPHB' }));
    expect(suggestionToFeatureFields(blast)).toEqual({ name: 'Agonizing Blast', note: 'Eldritch Invocation\n\nAdd Charisma.', tracked: false });
    expect(matchFeatureSuggestions('agonizing', list, { ruleset: '2014' }).map((f) => f.source)).toEqual(['PHB']);
    expect(matchFeatureSuggestions('archery', list, { ruleset: '2014' })[0].typeLine).toBe('Fighting Style · Fighter / Ranger');
  });

  it('lists gifts for both editions', () => {
    const [boon] = matchFeatureSuggestions('boon of fate', list, { ruleset: '2024' });
    expect(boon.typeLine).toBe('Epic Boon');
    expect(suggestionToFeatureFields(boon).note).toBe('Epic Boon\n\nFate text.');
    expect(matchFeatureSuggestions('boon of fate', list, { ruleset: '2014' })).toHaveLength(1);
  });

  it("puts an option of the character's own class before other matches", () => {
    const order = (classes) => matchFeatureSuggestions('extra attack', list, { ruleset: '2024', classes }).map((f) => f.typeLine);
    expect(order([{ className: 'Fighter', level: 5 }])[0]).toBe('Fighter 5 · Class Feature');
    const withOption = buildFeaturesCatalogue({
      classes: CLASSES,
      species: SPECIES,
      options: [{ name: 'Extra Attack Trick', source: 'XX', kind: 'Metamagic', classNames: ['Sorcerer'], description: 'x' }],
    });
    expect(
      matchFeatureSuggestions('extra attack', withOption, { ruleset: '2024', classes: [{ className: 'Sorcerer', level: 3 }] })[0].name
    ).toBe('Extra Attack Trick');
  });
});

describe('class rows kept and left out', () => {
  const classes = [
    {
      name: 'Rogue',
      edition: '2024',
      source: 'XPHB',
      features: [
        { name: 'Spellcasting', level: 1, description: 'You cast spells.' },
        { name: 'Pact Magic', level: 1, description: 'Pact slots.' },
        { name: 'Trip (Cost: 1d6)', level: 5, description: 'Knock prone.' },
        { name: 'Optional Rule: Firearm Proficiency', level: 1, description: 'Firearms.' },
        { name: 'Ability Score Improvement', level: 4, description: 'ASI.' },
        { name: 'Epic Boon', level: 19, description: 'Pick a boon feat.' },
        { name: 'Rogue Subclass', level: 3, description: 'Pick one.' },
        { name: 'Metamagic Options', level: 2, description: 'List.' },
      ],
      subclasses: [],
    },
  ];
  const names = buildFeaturesCatalogue({ classes }).map((f) => f.name);

  it('offers rows that have rules text of their own', () => {
    expect(names).toEqual(['Spellcasting', 'Pact Magic', 'Trip (Cost: 1d6)', 'Optional Rule: Firearm Proficiency']);
  });
});

describe('shipped feature options (public/data/feature-options.json)', () => {
  const shipped = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public/data/feature-options.json'), 'utf8'));

  it('has the class option lists and the gifts', () => {
    const kinds = new Set(shipped.map((o) => o.kind));
    for (const kind of ['Eldritch Invocation', 'Metamagic', 'Maneuver', 'Fighting Style', 'Artificer Infusion', 'Arcane Shot', 'Pact Boon', 'Epic Boon', 'Blessing', 'Charm']) {
      expect(kinds.has(kind), kind).toBe(true);
    }
    expect(shipped.length).toBeGreaterThan(500);
  });

  it('gives every entry a name, a kind and clean text', () => {
    for (const o of shipped) {
      const where = `${o.name}|${o.source}`;
      expect(o.name, where).toBeTruthy();
      expect(o.kind, where).toBeTruthy();
      expect(o.description, where).toBeTruthy();
      expect(o.description, where).not.toMatch(/\{@|\[Table\]/);
    }
  });

  it('fills in each one through the same path as the form', () => {
    const list = buildFeaturesCatalogue({ options: shipped });
    expect(list).toHaveLength(shipped.length);
    for (const entry of list) expect(suggestionToFeatureFields(entry).note.startsWith(`${entry.originLine}\n\n`)).toBe(true);
  });
});
