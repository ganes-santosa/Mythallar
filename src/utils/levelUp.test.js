import { describe, it, expect } from 'vitest';
import { averageHpGain, getHpMiscBonus, isPlaceholderFeature, planLevelUp, undoLevelUp } from './levelUp';

const FIGHTER_2024 = {
  name: 'Fighter',
  edition: '2024',
  hitDie: 10,
  table: {
    columns: ['Second Wind', 'Weapon Mastery'],
    rows: [['2', '3'], ['2', '3'], ['2', '3'], ['3', '4'], ['3', '4']],
  },
  features: [
    { name: 'Fighting Style', level: 1, description: 'Pick a style.' },
    { name: 'Second Wind', level: 1, description: 'Regain HP.' },
    { name: 'Weapon Mastery', level: 1, description: 'Masteries.' },
    { name: 'Action Surge', level: 2, description: 'One extra action.' },
    { name: 'Tactical Mind', level: 2, description: 'Add a d10 to a failed check.' },
    { name: 'Fighter Subclass', level: 3, description: 'Choose a subclass.' },
    { name: 'Ability Score Improvement', level: 4, description: 'ASI.' },
    { name: 'Extra Attack', level: 5, description: 'Attack twice.' },
  ],
  subclasses: [
    {
      name: 'Champion',
      features: [
        { name: 'Champion', level: 3, description: 'Intro text.' },
        { name: 'Improved Critical', level: 3, description: 'Crit on 19.' },
        { name: 'Remarkable Athlete', level: 3, description: 'Advantage on initiative.' },
        { name: 'Additional Fighting Style', level: 7, description: 'Another style.' },
      ],
    },
  ],
};

function makeFighter({ level = 1, resources, hpMax = 12, hpCurrent = 12, con = 14 } = {}) {
  return {
    id: 'c1',
    name: 'Laezel',
    ruleset: '2024',
    className: 'Fighter',
    level,
    classes: [{ className: 'Fighter', level }],
    levelUpChecklist: {},
    sheet: {
      identity: { subclass: '' },
      abilities: { str: 16, dex: 12, con, int: 10, wis: 10, cha: 8 },
      feats: [],
      notes: [],
      vitals: {
        hpMax,
        hpCurrent,
        hitDice: { current: level, max: level, die: 'd10', pools: { d10: { current: level, max: level, classNames: ['Fighter'] } } },
      },
      trackedResources: resources ?? [
        { id: 'r1', name: 'Second Wind', tracked: true, max: 2, current: 1, resetOn: 'LR', note: 'Regain HP.', color: 'none' },
        { id: 'r2', name: 'Fighting Style', tracked: false, note: '', color: 'none' },
      ],
    },
  };
}

describe('averageHpGain', () => {
  it('is half the die plus one plus CON, minimum 1', () => {
    expect(averageHpGain(10, 2)).toBe(8);
    expect(averageHpGain(6, -5)).toBe(1);
    expect(averageHpGain('d12', 0)).toBe(7);
  });
});

describe('getHpMiscBonus', () => {
  it('counts Tough (+2) and Dwarven Toughness (+1) per level', () => {
    expect(getHpMiscBonus({})).toBe(0);
    expect(getHpMiscBonus({ feats: [{ name: 'Tough' }] })).toBe(2);
    expect(getHpMiscBonus({ feats: [{ name: 'Tough' }], trackedResources: [{ name: 'Dwarven Toughness' }] })).toBe(3);
  });
});

describe('isPlaceholderFeature', () => {
  it('filters choice placeholders and generic subclass entries', () => {
    for (const name of [
      'Ability Score Improvement',
      'Epic Boon',
      'Fighter Subclass',
      'Subclass Feature',
      'Martial Archetype',
      'Martial Archetype feature',
      'Path feature',
      'Trip (Cost: 1d6)',
      'Optional Rule: Firearm Proficiency',
      'Spellcasting',
      'Pact Magic',
    ]) {
      expect(isPlaceholderFeature(name)).toBe(true);
    }
    expect(isPlaceholderFeature('Action Surge')).toBe(false);
    expect(isPlaceholderFeature('Extra Attack')).toBe(false);
  });
});

describe('planLevelUp', () => {
  it('adds HP to max and current and levels the class', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter(),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 8,
    });
    expect(next.classes).toEqual([{ className: 'Fighter', level: 2 }]);
    expect(next.level).toBe(2);
    expect(next.sheet.vitals.hpMax).toBe(20);
    expect(next.sheet.vitals.hpCurrent).toBe(20);
    expect(next.sheet.vitals.hitDice.pools.d10).toEqual(expect.objectContaining({ current: 2, max: 2 }));
    expect(summary.hp).toEqual({ gain: 8, conBonus: 0, featBonus: 0, from: 12, to: 20 });
    expect(next.levelUpChecklist['hp-Fighter-2']).toBe(true);
  });

  it('adds the new class features, tracked from the resource table', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter(),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 6,
    });
    const names = next.sheet.trackedResources.map((r) => r.name);
    expect(names).toEqual(['Second Wind', 'Fighting Style', 'Action Surge', 'Tactical Mind']);
    expect(next.sheet.trackedResources[2]).toEqual(
      expect.objectContaining({ tracked: true, max: 1, current: 1, resetOn: 'SR', note: 'Class Feature\n\nOne extra action.', autoMax: true })
    );
    expect(next.sheet.trackedResources[3]).toEqual(expect.objectContaining({ tracked: false, note: 'Class Feature\n\nAdd a d10 to a failed check.' }));
    expect(summary.newFeatures.map((f) => f.name)).toEqual(['Action Surge', 'Tactical Mind']);
  });

  it('raises resource max from the class table and keeps spent uses', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter({ level: 3 }),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 6,
    });
    const sw = next.sheet.trackedResources.find((r) => r.name === 'Second Wind');
    expect(sw).toEqual(expect.objectContaining({ max: 3, current: 2 }));
    expect(summary.resourceChanges).toEqual([{ name: 'Second Wind', from: 2, to: 3 }]);
  });

  it('gives a counter to a new feature whose own text states its uses', () => {
    const record = {
      ...FIGHTER_2024,
      features: [
        ...FIGHTER_2024.features,
        { name: 'Grim Resolve', level: 2, description: 'You can use this feature a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.' },
      ],
    };
    const { next } = planLevelUp({ character: makeFighter(), classRecord: record, className: 'Fighter', hpGain: 6 });
    expect(next.sheet.trackedResources.find((r) => r.name === 'Grim Resolve')).toEqual(
      expect.objectContaining({ tracked: true, max: 2, current: 2, resetOn: 'LR', autoMax: true })
    );
  });

  it('raises a counter read from the text when the Proficiency Bonus goes up', () => {
    const note = 'Class Feature\n\nYou can use this feature a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.';
    const { next, summary } = planLevelUp({
      character: makeFighter({
        level: 4,
        resources: [{ id: 'r9', name: 'Grim Resolve', tracked: true, max: 2, current: 1, resetOn: 'LR', note, color: 'none', autoMax: true }],
      }),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 6,
    });
    expect(next.sheet.trackedResources.find((r) => r.name === 'Grim Resolve')).toEqual(expect.objectContaining({ max: 3, current: 2 }));
    expect(summary.resourceChanges).toEqual([{ name: 'Grim Resolve', from: 2, to: 3 }]);
  });

  it('leaves a hand-set max alone', () => {
    const character = makeFighter({
      level: 3,
      resources: [{ id: 'r1', name: 'Second Wind', tracked: true, max: 5, current: 5, resetOn: 'LR', note: '', color: 'none' }],
    });
    const { next, summary } = planLevelUp({ character, classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 6 });
    expect(next.sheet.trackedResources[0]).toEqual(expect.objectContaining({ max: 5, current: 5 }));
    expect(summary.resourceChanges).toEqual([]);
  });

  it('skips placeholders and lists choices instead', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter({ level: 3 }),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 6,
    });
    expect(next.sheet.trackedResources.some((r) => r.name === 'Ability Score Improvement')).toBe(false);
    expect(summary.choices.map((t) => t.id)).toContain('asi-Fighter-4');
    expect(summary.choices.some((t) => t.id.startsWith('hp-'))).toBe(false);
  });

  it('adds all subclass features up to the new level when the subclass is chosen', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter({ level: 2 }),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      subclass: 'Champion',
      hpGain: 6,
    });
    expect(next.classes[0]).toEqual({ className: 'Fighter', level: 3, subclass: 'Champion' });
    expect(next.sheet.identity.subclass).toBe('Champion');
    expect(summary.newFeatures.map((f) => f.name)).toEqual(['Improved Critical', 'Remarkable Athlete']);
    expect(next.levelUpChecklist['subclass-Fighter-3']).toBe(true);
  });

  it('appends a repeated feature to the existing entry instead of duplicating it', () => {
    const record = {
      ...FIGHTER_2024,
      features: [...FIGHTER_2024.features, { name: 'Action Surge', level: 6, description: 'Use it twice.' }],
    };
    const character = makeFighter({
      level: 5,
      resources: [{ id: 'r9', name: 'Action Surge', tracked: true, max: 1, current: 1, resetOn: 'SR', note: 'One extra action.', color: 'none' }],
    });
    const { next, summary } = planLevelUp({ character, classRecord: record, className: 'Fighter', hpGain: 6 });
    expect(next.sheet.trackedResources).toHaveLength(1);
    expect(next.sheet.trackedResources[0].note).toBe('One extra action.\n\nLevel 6: Use it twice.');
    expect(summary.newFeatures).toEqual([]);
    expect(summary.upgradedFeatures.map((f) => f.name)).toEqual(['Action Surge']);
  });

  it('starts a new multiclass at level 1 with its level 1 features', () => {
    const wizard = {
      name: 'Wizard',
      edition: '2024',
      hitDie: 6,
      features: [
        { name: 'Spellcasting', level: 1, description: 'Cast.' },
        { name: 'Arcane Recovery', level: 1, description: 'Recover slots.' },
      ],
    };
    const { next, summary } = planLevelUp({ character: makeFighter({ level: 2 }), classRecord: wizard, className: 'Wizard', hpGain: 3 });
    expect(next.classes).toEqual([{ className: 'Fighter', level: 2 }, { className: 'Wizard', level: 1 }]);
    expect(next.level).toBe(3);
    expect(summary.newFeatures.map((f) => f.name)).toEqual(['Arcane Recovery']);
    expect(summary.slots.after.shared).not.toEqual(summary.slots.before.shared);
  });

  it('grants the multiclass proficiencies of a new class, not its starting ones', () => {
    const ranger = {
      name: 'Ranger',
      edition: '2024',
      hitDie: 10,
      armorProficiencies: ['light', 'medium', 'shield'],
      weaponProficiencies: ['simple', 'martial'],
      features: [],
      multiclass: {
        armor: ['light', 'medium', 'shield'],
        weapons: ['martial'],
        tools: [],
        skills: { count: 1, from: ['stealth', 'survival', 'athletics'] },
      },
    };
    const character = makeFighter({ level: 2 });
    character.className = 'Wizard';
    character.classes = [{ className: 'Wizard', level: 2 }];
    character.sheet.proficiencies = { armor: [], weapons: ['Simple Weapons'], tools: [], languages: ['Common'] };
    character.sheet.skills = { athletics: 'proficient' };

    const { next, summary } = planLevelUp({
      character,
      classRecord: ranger,
      className: 'Ranger',
      hpGain: 6,
      skillPicks: { 'Ranger Skill Proficiency': ['stealth'] },
    });
    expect(next.sheet.proficiencies.armor).toEqual(['Light Armor', 'Medium Armor', 'Shield']);
    expect(next.sheet.proficiencies.weapons).toEqual(['Simple Weapons', 'Martial Weapons']);
    expect(next.sheet.proficiencies.languages).toEqual(['Common']);
    expect(summary.multiclass.proficiencies).toEqual(['Light Armor', 'Medium Armor', 'Shield', 'Martial Weapons']);
    const choice = summary.skillChoices.find((c) => c.name === 'Ranger Skill Proficiency');
    expect(choice).toMatchObject({ kind: 'proficiency', count: 1, eligible: ['stealth', 'survival'] });
    expect(next.sheet.skills.stealth).toBe('proficient');
    expect(undoLevelUp(next).sheet.proficiencies).toEqual(character.sheet.proficiencies);
  });

  it('grants no multiclass proficiencies when an existing class levels', () => {
    const record = { ...FIGHTER_2024, multiclass: { armor: ['light'], weapons: ['martial'], tools: [], skills: null } };
    const character = makeFighter({ level: 1 });
    character.sheet.proficiencies = { armor: [], weapons: [], tools: [], languages: [] };
    const { next, summary } = planLevelUp({ character, classRecord: record, className: 'Fighter', hpGain: 6 });
    expect(next.sheet.proficiencies.weapons).toEqual([]);
    expect(summary.multiclass).toBeUndefined();
  });

  it('works without class data (HP and level only)', () => {
    const { next, summary } = planLevelUp({ character: makeFighter(), classRecord: null, className: 'Fighter', hpGain: 6 });
    expect(next.classes[0].level).toBe(2);
    expect(summary.newFeatures).toEqual([]);
  });
});

describe('planLevelUp choices handled by the app', () => {
  // The hand-written class reminders are 2014 text; 2024 characters get features from class data
  const fighter2014 = () => ({ ...makeFighter(), ruleset: '2014' });

  it('marks resource checklist tasks done when class data is applied', () => {
    const { next, summary } = planLevelUp({ character: fighter2014(), classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 6 });
    expect(next.levelUpChecklist['fighter-surge-2']).toBe(true);
    expect(summary.choices.some((t) => t.category === 'Resources')).toBe(false);
  });

  it('keeps resource tasks without class data', () => {
    const { summary } = planLevelUp({ character: fighter2014(), classRecord: null, className: 'Fighter', hpGain: 6 });
    expect(summary.choices.some((t) => t.id === 'fighter-surge-2')).toBe(true);
  });

  it('has no 2014 class reminders for a 2024 character', () => {
    const { summary } = planLevelUp({ character: makeFighter(), classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 6 });
    expect(summary.choices.some((t) => t.id === 'fighter-surge-2')).toBe(false);
  });
});

describe('planLevelUp with a feat', () => {
  it('adds the feat with its ability increase and clears the ASI task', () => {
    const { next, summary } = planLevelUp({
      character: makeFighter({ level: 3 }),
      classRecord: FIGHTER_2024,
      className: 'Fighter',
      hpGain: 6,
      feat: {
        name: 'Ability Score Improvement',
        entry: { name: 'Ability Score Improvement', source: 'XPHB', typeLine: 'General Feat', description: 'ASI text' },
        statModifiers: { str: 2 },
      },
    });
    expect(next.sheet.feats).toEqual([
      expect.objectContaining({ name: 'Ability Score Improvement', source: 'XPHB', statModifiers: { str: 2 }, note: 'ASI text' }),
    ]);
    expect(next.levelUpChecklist['asi-Fighter-4']).toBe(true);
    expect(summary.choices.some((t) => t.id === 'asi-Fighter-4')).toBe(false);
    expect(summary.feat).toEqual({ name: 'Ability Score Improvement', statModifiers: { str: 2 } });
  });

  it('adds a linked tracked resource for a feat with uses', () => {
    const { next } = planLevelUp({
      character: makeFighter({ level: 3, resources: [] }),
      classRecord: null,
      className: 'Fighter',
      hpGain: 6,
      feat: { name: 'Lucky', entry: { name: 'Lucky', source: 'XPHB', description: 'Luck', trackedResource: { max: 3, resetOn: 'LR' } } },
    });
    const featId = next.sheet.feats[0].id;
    expect(next.sheet.trackedResources).toEqual([
      expect.objectContaining({ name: 'Lucky', linkedFeatId: featId, tracked: true, max: 3, current: 3, resetOn: 'LR' }),
    ]);
  });

  it('adds Tough retroactively when it is taken this level', () => {
    const { summary } = planLevelUp({
      character: makeFighter({ level: 3, hpMax: 30 }),
      classRecord: null,
      className: 'Fighter',
      hpGain: 8,
      feat: { name: 'Tough' },
    });
    expect(summary.hp).toEqual({ gain: 8, conBonus: 0, featBonus: 8, from: 30, to: 46 });
  });

  it('raises HP for every level when the feat raises the CON modifier', () => {
    // CON 15 -> 16 (+2 -> +3): one more HP for each of the 4 levels
    const { next, summary } = planLevelUp({
      character: makeFighter({ level: 3, con: 15, hpMax: 30, hpCurrent: 25 }),
      classRecord: null,
      className: 'Fighter',
      hpGain: 8,
      feat: { name: 'Ability Score Improvement', statModifiers: { con: 1 } },
    });
    expect(summary.hp).toEqual({ gain: 8, conBonus: 4, featBonus: 0, from: 30, to: 42 });
    expect(next.sheet.vitals.hpMax).toBe(42);
    expect(next.sheet.vitals.hpCurrent).toBe(37);
  });
});

describe('planLevelUp skill choices', () => {
  const WIZARD_2024 = {
    name: 'Wizard',
    edition: '2024',
    hitDie: 6,
    features: [{ name: 'Scholar', level: 2, description: 'Expertise in one study skill.' }],
  };
  const makeWizard = () => ({
    id: 'w1',
    ruleset: '2024',
    className: 'Wizard',
    level: 1,
    classes: [{ className: 'Wizard', level: 1 }],
    levelUpChecklist: {},
    sheet: {
      abilities: { int: 16, con: 12 },
      skills: { arcana: 'proficient', history: 'proficient', stealth: 'proficient' },
      vitals: { hpMax: 7, hpCurrent: 7 },
      trackedResources: [],
      feats: [],
    },
  });

  it('offers the pick and sets expertise instead of adding a feature entry', () => {
    const { next, summary } = planLevelUp({
      character: makeWizard(),
      classRecord: WIZARD_2024,
      className: 'Wizard',
      hpGain: 4,
      skillPicks: { Scholar: ['arcana'] },
    });
    expect(summary.skillChoices).toEqual([
      expect.objectContaining({ name: 'Scholar', kind: 'expertise', count: 1, eligible: ['arcana', 'history'] }),
    ]);
    expect(next.sheet.skills.arcana).toBe('expertise');
    expect(next.sheet.trackedResources).toEqual([]);
    expect(summary.newFeatures).toEqual([]);
    expect(undoLevelUp(next).sheet.skills.arcana).toBe('proficient');
  });

  it('ignores ineligible picks and keeps the feature entry when nothing is picked', () => {
    const { next } = planLevelUp({
      character: makeWizard(),
      classRecord: WIZARD_2024,
      className: 'Wizard',
      hpGain: 4,
      skillPicks: { Scholar: ['stealth'] },
    });
    expect(next.sheet.skills.stealth).toBe('proficient');
    expect(next.sheet.trackedResources.map((r) => r.name)).toEqual(['Scholar']);
  });

  it('marks the matching checklist task done once picked', () => {
    const wizard2014 = { ...makeWizard(), ruleset: '2014' };
    const record = { name: 'Rogue', edition: '2014', hitDie: 8, features: [{ name: 'Expertise', level: 1, description: 'Two skills.' }] };
    const { next, summary } = planLevelUp({
      character: wizard2014,
      classRecord: record,
      className: 'Rogue',
      hpGain: 5,
      skillPicks: { Expertise: ['arcana', 'stealth'] },
    });
    expect(next.sheet.skills).toEqual(expect.objectContaining({ arcana: 'expertise', stealth: 'expertise', history: 'proficient' }));
    expect(next.levelUpChecklist['rogue-expertise-1']).toBe(true);
    expect(summary.choices.some((c) => c.id === 'rogue-expertise-1')).toBe(false);
  });
});

describe('undoLevelUp', () => {
  it('restores the character as it was before the level up', () => {
    const before = makeFighter();
    const { next } = planLevelUp({ character: before, classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 8 });
    expect(next.levelUpUndo).toEqual(expect.objectContaining({ label: 'Fighter 2' }));
    const restored = undoLevelUp(next);
    expect(restored.classes).toEqual(before.classes);
    expect(restored.level).toBe(1);
    expect(restored.sheet.vitals.hpMax).toBe(12);
    expect(restored.sheet.trackedResources).toEqual(before.sheet.trackedResources);
    expect(restored.levelUpUndo).toBeUndefined();
  });

  it('keeps unrelated edits made after the level up', () => {
    const { next } = planLevelUp({ character: makeFighter(), classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 8 });
    const edited = { ...next, sheet: { ...next.sheet, feats: [{ id: 'f1', name: 'Alert' }] } };
    expect(undoLevelUp(edited).sheet.feats).toEqual([{ id: 'f1', name: 'Alert' }]);
  });

  it('removes the feat taken at that level but keeps later feats', () => {
    const { next } = planLevelUp({
      character: makeFighter({ level: 3 }),
      classRecord: null,
      className: 'Fighter',
      hpGain: 6,
      feat: { name: 'Tough' },
    });
    const edited = { ...next, sheet: { ...next.sheet, feats: [...next.sheet.feats, { id: 'f2', name: 'Alert' }] } };
    expect(undoLevelUp(edited).sheet.feats).toEqual([{ id: 'f2', name: 'Alert' }]);
  });

  it('returns the character unchanged when there is nothing to undo', () => {
    const c = makeFighter();
    expect(undoLevelUp(c)).toBe(c);
  });

describe('either/or class options', () => {
  const CLERIC = {
    name: 'Cleric', edition: '2024', hitDie: 8,
    features: [
      { name: 'Blessed Strikes', level: 7, description: 'Gain one of the following options.' },
      { name: 'Divine Strike', level: 7, description: 'Extra 1d8 damage.' },
      { name: 'Potent Spellcasting', level: 7, description: 'Add WIS to cantrip damage.' },
      { name: 'Metamagic Options', level: 7, description: 'A list.' },
    ],
  };
  const cleric = () => ({
    id: 'c', name: 'C', ruleset: '2024', className: 'Cleric', level: 6, classes: [{ className: 'Cleric', level: 6, subclass: 'Life Domain' }],
    levelUpChecklist: {},
    sheet: { identity: { subclass: 'Life Domain' }, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 16, cha: 10 }, feats: [], notes: [], skills: {},
      vitals: { hpMax: 40, hpCurrent: 40, hitDice: { current: 6, max: 6, die: 'd8', pools: { d8: { current: 6, max: 6, classNames: ['Cleric'] } } } },
      trackedResources: [] },
  });

  it('adds only the picked option', () => {
    const { next, summary } = planLevelUp({ character: cleric(), classRecord: CLERIC, className: 'Cleric', hpGain: 5, optionPicks: { 'Blessed Strikes': 'Divine Strike' } });
    expect(next.sheet.trackedResources.map((r) => r.name)).toEqual(['Blessed Strikes: Divine Strike']);
    expect(summary.optionChoices.map((g) => [g.parent, g.picked])).toEqual([['Blessed Strikes', 'Divine Strike']]);
  });

  it('keeps a single entry and a reminder when nothing is picked', () => {
    const { next, summary } = planLevelUp({ character: cleric(), classRecord: CLERIC, className: 'Cleric', hpGain: 5 });
    expect(next.sheet.trackedResources.map((r) => r.name)).toEqual(['Blessed Strikes']);
    expect(summary.optionChoices[0].picked).toBe(null);
    expect(summary.optionChoices[0].options.map((o) => o.name)).toEqual(['Divine Strike', 'Potent Spellcasting']);
  });
});
});

describe('ability score cap and class HP features', () => {
  it('an ASI cannot raise a score above 20', () => {
    const fighter = makeFighter({ level: 3 });
    fighter.sheet.abilities.str = 19;
    const { next } = planLevelUp({
      character: fighter, classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 6,
      feat: { name: 'Ability Score Improvement', statModifiers: { str: 2 } },
    });
    expect(next.sheet.feats[0].statModifiers).toEqual({ str: 1 });
  });

  it('an Epic Boon can go to 30', () => {
    const fighter = makeFighter({ level: 3 });
    fighter.sheet.abilities.str = 20;
    const { next } = planLevelUp({
      character: fighter, classRecord: FIGHTER_2024, className: 'Fighter', hpGain: 6,
      feat: { name: 'Boon of Combat Prowess', entry: { typeLine: 'Epic Boon Feat (Prerequisite: Level 19+)' }, statModifiers: { str: 1 } },
    });
    expect(next.sheet.feats[0].statModifiers).toEqual({ str: 1 });
  });

  const SORCERER = {
    name: 'Sorcerer', edition: '2024', hitDie: 6, features: [],
    subclasses: [{ name: 'Draconic Sorcery', features: [{ name: 'Draconic Resilience', level: 3, description: '+1 HP per Sorcerer level.' }] }],
  };
  const sorcerer = (level, resources = []) => ({
    id: 's', name: 'S', ruleset: '2024', className: 'Sorcerer', level, classes: [{ className: 'Sorcerer', level }], levelUpChecklist: {},
    sheet: { identity: {}, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 16 }, feats: [], notes: [], skills: {},
      vitals: { hpMax: 10, hpCurrent: 10, hitDice: { current: level, max: level, die: 'd6', pools: { d6: { current: level, max: level, classNames: ['Sorcerer'] } } } },
      trackedResources: resources },
  });

  it('Draconic Resilience adds 1 HP for every Sorcerer level when gained', () => {
    const { summary } = planLevelUp({ character: sorcerer(2), classRecord: SORCERER, className: 'Sorcerer', subclass: 'Draconic Sorcery', hpGain: 4 });
    expect(summary.hp.to).toBe(10 + 4 + 3);
  });

  it('counts Draconic Resilience in the Misc Bonus only for Sorcerer levels', () => {
    const sheet = { trackedResources: [{ name: 'Draconic Resilience' }], feats: [] };
    expect(getHpMiscBonus(sheet, 'Sorcerer')).toBe(1);
    expect(getHpMiscBonus(sheet, 'Fighter')).toBe(0);
  });
});
