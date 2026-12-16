import { describe, it, expect } from 'vitest';
import { buildLevel1Character } from './characterGenerator';

describe('older backgrounds that give a feat', () => {
  it('adds the feat for a 2014 character too, not marked as an Origin Feat', () => {
    const char = buildLevel1Character({
      name: 'Lore',
      ruleset: '2014',
      selectedClass: { name: 'Wizard', hitDie: 6, savingThrows: ['int', 'wis'], level1Features: [] },
      selectedSpecies: { name: 'Human', speed: 30, traits: [] },
      selectedBackground: { name: 'Lorehold Student', originFeat: 'Strixhaven Initiate', skillProficiencies: [] },
      featsCatalogue: [{ name: 'Strixhaven Initiate', source: 'SCC', typeLine: 'Feat', description: 'Feat\n\nSpells.' }],
    });
    const feat = char.sheet.feats.find((f) => f.name === 'Strixhaven Initiate');
    expect(feat).toEqual(expect.objectContaining({ note: 'Feat\n\nSpells.' }));
    expect(feat.isOriginFeat).toBeUndefined();
  });
});

describe('choices a background leaves to the player', () => {
  const base = {
    name: 'Mist',
    ruleset: '2024',
    selectedClass: { name: 'Wizard', hitDie: 6, savingThrows: ['int', 'wis'], level1Features: [] },
    selectedSpecies: { name: 'Human', speed: 30, traits: [] },
    featsCatalogue: [
      { name: 'Survivor', source: 'RHW', typeLine: 'Origin Feat', description: 'Origin Feat\n\nHardy.' },
      { name: 'Living Shadow', source: 'RHW', typeLine: 'Dark Gift', description: 'Dark Gift\n\nShadow.' },
    ],
  };
  const haunted = { name: 'Haunted One', originFeat: 'Survivor', originFeatOptions: ['Survivor'], originFeatCategory: 'Dark Gift', skillProficiencies: ['arcana'], skillChoice: { count: 1, from: ['history', 'religion'] } };

  it('gives the picked feat in place of the default one', () => {
    const char = buildLevel1Character({ ...base, selectedBackground: haunted, backgroundFeat: 'Living Shadow' });
    expect(char.sheet.feats.map((f) => f.name)).toEqual(['Living Shadow']);
    expect(char.sheet.feats[0].isOriginFeat).toBe(true);
  });

  it('keeps the default feat when nothing is picked', () => {
    const char = buildLevel1Character({ ...base, selectedBackground: haunted });
    expect(char.sheet.feats.map((f) => f.name)).toEqual(['Survivor']);
  });

  it('adds the picked background skills to the fixed ones', () => {
    const char = buildLevel1Character({ ...base, selectedBackground: haunted, backgroundSkills: ['religion'] });
    expect(char.sheet.skills.arcana).toBe('proficient');
    expect(char.sheet.skills.religion).toBe('proficient');
    expect(char.sheet.skills.history).not.toBe('proficient');
  });
});

describe('characterGenerator', () => {
  it('cleans proficiency labels', () => {
    const char = buildLevel1Character({
      name: 'X',
      ruleset: '2014',
      selectedClass: {
        name: 'Fighter',
        hitDie: 10,
        hitDieString: 'd10',
        savingThrows: ['str'],
        armorProficiencies: ['light', 'shield'],
        weaponProficiencies: ['simple', 'hand crossbow'],
        level1Features: [],
      },
      selectedSpecies: { name: 'Human', speed: 30 },
      selectedBackground: {
        name: 'Sage',
        toolProficiencies: ["calligrapher's supplies", 'vehicles (land)'],
      },
    });
    const p = char.sheet.proficiencies;
    expect(p.armor).toEqual(['Light Armor', 'Shield']);
    expect(p.weapons).toEqual(['Simple Weapons', 'Hand Crossbow']);
    expect(p.tools).toEqual(["Calligrapher's Supplies", 'Vehicles (Land)']);
  });

  it('generates a complete Level 1 Fighter under 2014 rules', () => {
    const char = buildLevel1Character({
      name: 'Bruenor Battlehammer',
      ruleset: '2014',
      selectedClass: {
        name: 'Fighter',
        hitDie: 10,
        hitDieString: 'd10',
        savingThrows: ['str', 'con'],
        armorProficiencies: ['light', 'medium', 'heavy', 'shield'],
        weaponProficiencies: ['simple', 'martial'],
        level1Features: [{ name: 'Fighting Style', description: 'Archery or Defense' }],
      },
      selectedSpecies: {
        name: 'Dwarf',
        speed: 25,
        darkvision: 60,
        abilityBonuses: { con: 2 },
      },
      selectedSubrace: {
        name: 'Mountain Dwarf',
        abilityBonuses: { str: 2 },
        speed: 25,
        darkvision: 60,
      },
      selectedBackground: {
        name: 'Soldier',
        skillProficiencies: ['athletics', 'intimidation'],
        feature: { name: 'Military Rank', description: 'Soldiers recognize your authority' },
      },
      baseScores: { str: 15, dex: 12, con: 14, int: 10, wis: 13, cha: 8 },
      chosenSkills: ['perception', 'survival'],
    });

    expect(char.level).toBe(1);
    expect(char.name).toBe('Bruenor Battlehammer');
    expect(char.ruleset).toBe('2014');
    expect(char.className).toBe('Fighter');

    // Abilities: Base 15 STR + 2 Mountain Dwarf = 17 (+3 mod)
    // Base 14 CON + 2 Dwarf = 16 (+3 mod)
    expect(char.sheet.abilities.str).toBe(15);
    expect(char.sheet.abilities.scoreBonuses.str).toBe(2);
    expect(char.sheet.abilities.con).toBe(14);
    expect(char.sheet.abilities.scoreBonuses.con).toBe(2);

    // HP: Fighter d10 (10) + CON mod (+3) = 13 (Dwarven Toughness is a Hill Dwarf trait)
    expect(char.sheet.vitals.hpMax).toBe(13);
    expect(char.sheet.vitals.hpCurrent).toBe(13);
    expect(char.sheet.vitals.hitDice.die).toBe('d10');

    // Speed & Senses
    expect(char.sheet.vitals.speed).toBe(25);
    expect(char.sheet.senses.darkvision).toBe(60);

    // Skills
    expect(char.sheet.skills.athletics).toBe('proficient');
    expect(char.sheet.skills.intimidation).toBe('proficient');
    expect(char.sheet.skills.perception).toBe('proficient');
    expect(char.sheet.skills.survival).toBe('proficient');
    expect(char.sheet.skills.arcana).toBe('none');

    // 2014: no Origin Feat
    expect(char.sheet.feats).toHaveLength(0);

    // Features & Background Feature routing
    expect(char.sheet.featuresNotes).toBe('');
    expect(char.sheet).not.toHaveProperty('weaponMasteries');
    expect(char.sheet.notes).toHaveLength(1);
    expect(char.sheet.notes[0].title).toBe('Military Rank');
    expect(char.sheet.notes[0].content).toContain('Soldiers recognize your authority');
    expect(char.sheet.notes[0].pinned).toBe(false);
    expect(char.sheet.trackedResources).toEqual([
      expect.objectContaining({
        name: 'Fighting Style',
        tracked: false,
        note: 'Class Feature\n\nArchery or Defense',
      }),
    ]);
  });

  it('generates a complete Level 1 Wizard under 2024 rules', () => {
    const char = buildLevel1Character({
      name: 'Elminster Aumar',
      ruleset: '2024',
      selectedClass: {
        name: 'Wizard',
        hitDie: 6,
        hitDieString: 'd6',
        savingThrows: ['int', 'wis'],
        level1Features: [
          { name: 'Arcane Recovery', description: 'Regain spell slots on Short Rest' },
          { name: 'Spellcasting', description: 'Cast wizard spells' },
        ],
      },
      selectedSpecies: {
        name: 'Human',
        speed: 30,
        darkvision: 0,
      },
      selectedBackground: {
        name: 'Sage',
        eligibleAbilities: ['con', 'int', 'wis'],
        originFeat: 'Magic Initiate (Wizard)',
        skillProficiencies: ['arcana', 'history'],
      },
      baseScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
      bgBonusChoice: { int: 2, con: 1 }, // 2024 +2 INT / +1 CON
      chosenSkills: ['investigation', 'insight'],
      selectedSpells: ['firebolt', 'mage-armor', 'shield'],
    });

    expect(char.level).toBe(1);
    expect(char.ruleset).toBe('2024');
    expect(char.className).toBe('Wizard');

    // Abilities: Base 15 INT + 2 = 17 (+3 mod)
    // Base 13 CON + 1 = 14 (+2 mod)
    expect(char.sheet.abilities.scoreBonuses.int).toBe(2);
    expect(char.sheet.abilities.scoreBonuses.con).toBe(1);

    // HP: Wizard d6 (6) + CON mod (+2) = 8
    expect(char.sheet.vitals.hpMax).toBe(8);
    expect(char.sheet.vitals.hpCurrent).toBe(8);

    // 2024: Grants Origin Feat from background
    expect(char.sheet.feats).toHaveLength(1);
    expect(char.sheet.feats[0].name).toBe('Magic Initiate (Wizard)');
    expect(char.sheet.feats[0].isOriginFeat).toBe(true);

    // Features: Spellcasting skipped, Arcane Recovery tracked, featuresNotes empty
    expect(char.sheet.featuresNotes).toBe('');
    expect(char.sheet.trackedResources.some((r) => r.name === 'Spellcasting')).toBe(false);
    expect(char.sheet.trackedResources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Arcane Recovery',
          tracked: true,
          max: 1,
          current: 1,
          resetOn: 'LR',
        }),
      ])
    );

    // Spells
    expect(char.spells).toHaveLength(3);
    expect(char.spells.map((s) => s.id)).toEqual(['firebolt', 'mage-armor', 'shield']);
  });

  describe('starting equipment and gold', () => {
    const cls2024 = {
      name: 'Fighter',
      equipmentText:
        'Choose A, B, or C: (A) Chain Mail, Greatsword, and 4 GP; (B) Longbow, Arrows (20), and 11 GP; or (C) 155 GP',
    };
    const bg2024 = {
      name: 'Soldier',
      equipmentText: 'Choose A or B: (A) Spear, 2 Pouch, 14 GP; or (B) 50 GP',
    };
    const cls2014 = { name: 'Fighter', equipmentText: 'Standard class starting equipment or starting wealth.' };
    const bg2014 = { name: 'Soldier', equipmentText: 'An insignia of rank, and a belt pouch containing 10 gp' };

    it('2024: class gear + background gear adds both packages and GP', () => {
      const char = buildLevel1Character({
        ruleset: '2024', selectedClass: cls2024, selectedBackground: bg2024,
        classEquipmentOption: 'A', backgroundEquipmentOption: 'A',
      });
      expect(char.sheet.currency.gp).toBe(18);
      const names = char.sheet.items.map((i) => i.name);
      expect(names).toEqual(expect.arrayContaining(['Chain Mail', 'Greatsword', 'Spear', 'Pouch']));
      expect(char.sheet.items.find((i) => i.name === 'Pouch').quantity).toBe(2);
    });

    const weaponStats = (overrides) => ({
      category: 'martial',
      attackType: 'melee',
      damage: '2d6',
      damageType: 'slashing',
      properties: ['heavy', 'two-handed'],
      ...overrides,
    });
    const itemsCatalogue = [
      { name: 'Greatsword', source: 'PHB', weapon: weaponStats({ mastery: null }) },
      { name: 'Greatsword', source: 'XPHB', weapon: weaponStats({ mastery: 'graze' }) },
      { name: 'Javelin', source: 'XPHB', weapon: weaponStats({ category: 'simple', damage: '1d6', damageType: 'piercing', properties: ['thrown'], range: { normal: 30, long: 120 }, mastery: 'slow' }) },
      { name: 'Chain Mail', source: 'XPHB' },
    ];

    it('2024: starting weapons get catalogue stats and start equipped', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedClass: { name: 'Fighter', equipmentText: 'Choose A or B: (A) Chain Mail, Greatsword, 8 Javelins, and 4 GP; or (B) 155 GP' },
        selectedBackground: bg2024,
        classEquipmentOption: 'A',
        backgroundEquipmentOption: 'B',
        itemsCatalogue,
      });
      const sword = char.sheet.items.find((i) => i.name === 'Greatsword');
      expect(sword.equipped).toBe(true);
      expect(sword.weapon).toMatchObject({ baseItem: 'Greatsword', kind: 'Greatsword', damage: '2d6', mastery: 'graze' });

      const javelins = char.sheet.items.find((i) => i.name === 'Javelins');
      expect(javelins.quantity).toBe(8);
      expect(javelins.weapon).toMatchObject({ baseItem: 'Javelin', kind: 'Javelin', range: { normal: 30, long: 120 } });

      const mail = char.sheet.items.find((i) => i.name === 'Chain Mail');
      expect(mail).not.toHaveProperty('weapon');
      expect(mail).not.toHaveProperty('equipped');
    });

    it('treats a focus that is a weapon, like Arcane Focus (Quarterstaff), as that weapon', () => {
      const catalogue = [
        ...itemsCatalogue,
        { name: 'Quarterstaff', source: 'XPHB', weapon: weaponStats({ category: 'simple', damage: '1d6', damageType: 'bludgeoning', properties: ['versatile'], mastery: 'topple' }) },
      ];
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedClass: { name: 'Wizard', equipmentText: 'Choose A or B: (A) 2 Daggers, Arcane Focus (Quarterstaff), Robe, and 5 GP; or (B) 55 GP' },
        selectedBackground: bg2024,
        classEquipmentOption: 'A',
        backgroundEquipmentOption: 'B',
        itemsCatalogue: catalogue,
      });
      const staff = char.sheet.items.find((i) => i.name === 'Arcane Focus (Quarterstaff)');
      expect(staff.weapon).toMatchObject({ baseItem: 'Quarterstaff', kind: 'Quarterstaff', damage: '1d6' });
      expect(staff.equipped).toBe(true);
    });

    it('leaves starting items unchanged without a catalogue', () => {
      const char = buildLevel1Character({
        ruleset: '2024', selectedClass: cls2024, selectedBackground: bg2024,
        classEquipmentOption: 'A', backgroundEquipmentOption: 'A',
      });
      expect(char.sheet.items.some((i) => 'weapon' in i || 'equipped' in i)).toBe(false);
    });

    it('records the ruleset and an empty weapon mastery on the sheet', () => {
      const char2024 = buildLevel1Character({ ruleset: '2024', selectedClass: cls2024 });
      expect(char2024.sheet.ruleset).toBe('2024');
      expect(char2024.sheet.weaponMastery).toEqual({ kinds: [], maxOverride: null });
      const char2014 = buildLevel1Character({ ruleset: '2014', selectedClass: cls2014 });
      expect(char2014.sheet.ruleset).toBe('2014');
    });

    it('2024: gold for both is 205 GP with no items', () => {
      const char = buildLevel1Character({
        ruleset: '2024', selectedClass: cls2024, selectedBackground: bg2024,
        classEquipmentOption: 'C', backgroundEquipmentOption: 'B',
      });
      expect(char.sheet.currency.gp).toBe(205);
      expect(char.sheet.items).toHaveLength(0);
    });

    it('2024: mixes class gear with background gold', () => {
      const char = buildLevel1Character({
        ruleset: '2024', selectedClass: cls2024, selectedBackground: bg2024,
        classEquipmentOption: 'B', backgroundEquipmentOption: 'B',
      });
      expect(char.sheet.currency.gp).toBe(61);
      expect(char.sheet.items.map((i) => i.name)).toContain('Longbow');
    });

    it('2014: standard gear grants background gear and its pouch gold', () => {
      const char = buildLevel1Character({
        ruleset: '2014', selectedClass: cls2014, selectedBackground: bg2014, startingWealthMode: 'gear',
      });
      expect(char.sheet.currency.gp).toBe(10);
      expect(char.sheet.items.length).toBeGreaterThan(0);
    });

    it('2014: starting wealth replaces ALL gear and uses rolled gold', () => {
      const char = buildLevel1Character({
        ruleset: '2014', selectedClass: cls2014, selectedBackground: bg2014,
        startingWealthMode: 'wealth', rolledGold: 140,
      });
      expect(char.sheet.currency.gp).toBe(140);
      expect(char.sheet.items).toHaveLength(0);
    });
  });

  describe('starting feats and linked tracked resources', () => {
    const sampleFeatsCatalogue = [
      {
        name: 'Lucky',
        source: 'XPHB',
        typeLine: 'Origin Feat',
        trackedResource: { max: 3, resetOn: 'LR' },
        description: 'Origin Feat\n\nYou have Luck Points.',
      },
      {
        name: 'Lucky',
        source: 'PHB',
        typeLine: 'Feat',
        trackedResource: { max: 3, resetOn: 'LR' },
        description: 'Feat\n\nYou have 3 luck points.',
      },
      {
        name: 'Magic Initiate',
        source: 'XPHB',
        typeLine: 'Origin Feat',
        trackedResource: { max: 1, resetOn: 'LR' },
        description: 'Origin Feat\n\nTwo Cantrips and a Level 1 Spell.',
      },
      {
        name: 'Alert',
        source: 'XPHB',
        typeLine: 'Origin Feat',
        description: 'Origin Feat\n\nInitiative Proficiency.',
      },
    ];

    it('2024: populates origin feat from background with full description and creates linked trackedResource when tracked (e.g. Lucky)', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedBackground: { name: 'Wayfarer', originFeat: 'Lucky' },
        featsCatalogue: sampleFeatsCatalogue,
      });

      expect(char.sheet.feats).toHaveLength(1);
      const feat = char.sheet.feats[0];
      expect(feat.name).toBe('Lucky');
      expect(feat.isOriginFeat).toBe(true);
      expect(feat.note).toContain('You have Luck Points.');

      expect(char.sheet.trackedResources).toHaveLength(1);
      const res = char.sheet.trackedResources[0];
      expect(res.name).toBe('Lucky');
      expect(res.max).toBe(3);
      expect(res.current).toBe(3);
      expect(res.resetOn).toBe('LR');
      expect(res.linkedFeatId).toBe(feat.id);
    });

    it('2024: matches parameterized origin feat like Magic Initiate (Wizard) to base Magic Initiate catalogue entry and creates trackedResource', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedBackground: { name: 'Sage', originFeat: 'Magic Initiate (Wizard)' },
        featsCatalogue: sampleFeatsCatalogue,
      });

      expect(char.sheet.feats).toHaveLength(1);
      expect(char.sheet.feats[0].name).toBe('Magic Initiate (Wizard)');
      expect(char.sheet.feats[0].note).toContain('Two Cantrips and a Level 1 Spell.');
      expect(char.sheet.trackedResources).toHaveLength(1);
      expect(char.sheet.trackedResources[0].name).toBe('Magic Initiate (Wizard)');
      expect(char.sheet.trackedResources[0].max).toBe(1);
      expect(char.sheet.trackedResources[0].linkedFeatId).toBe(char.sheet.feats[0].id);
    });

    it('adds species/racial chosen feat (e.g. Variant Human / Custom Lineage / 2024 Human) and its linked trackedResource if tracked', () => {
      const char = buildLevel1Character({
        ruleset: '2014',
        selectedSpecies: { name: 'Human' },
        selectedSubrace: {
          name: 'Variant Human',
          traits: [{ name: 'Feat', description: 'You gain one feat of your choice.' }],
        },
        selectedSpeciesFeat: 'Lucky',
        featsCatalogue: sampleFeatsCatalogue,
      });

      expect(char.sheet.feats).toHaveLength(1);
      const feat = char.sheet.feats[0];
      expect(feat.name).toBe('Lucky');
      expect(feat.note).toContain('You have 3 luck points.');

      expect(char.sheet.trackedResources).toHaveLength(1);
      const res = char.sheet.trackedResources[0];
      expect(res.name).toBe('Lucky');
      expect(res.max).toBe(3);
      expect(res.current).toBe(3);
      expect(res.resetOn).toBe('LR');
      expect(res.linkedFeatId).toBe(feat.id);
    });

    it('combines both 2024 background origin feat and 2024 Human versatile feat with their respective trackedResources', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedSpecies: {
          name: 'Human',
          traits: [{ name: 'Versatile', description: 'You gain an Origin feat of your choice.' }],
        },
        selectedBackground: { name: 'Criminal', originFeat: 'Alert' },
        selectedSpeciesFeat: 'Lucky',
        featsCatalogue: sampleFeatsCatalogue,
      });

      expect(char.sheet.feats.map((f) => f.name)).toEqual(['Alert', 'Lucky']);
      expect(char.sheet.trackedResources).toHaveLength(1);
      expect(char.sheet.trackedResources[0].name).toBe('Lucky');
      expect(char.sheet.trackedResources[0].linkedFeatId).toBe(char.sheet.feats[1].id);
    });
  });

  describe('languages', () => {
    it('stores chosenLanguages deduplicated with automatic grants on sheet.proficiencies.languages', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedClass: { name: 'Druid', hitDie: 8 },
        selectedSpecies: { name: 'Human' },
        selectedBackground: { name: 'Sage' },
        chosenLanguages: ['Common', 'Elvish', 'Draconic', 'Elvish'],
      });

      expect(char.sheet.proficiencies.languages).toEqual([
        'Common',
        'Druidic',
        'Elvish',
        'Draconic',
      ]);
    });

    it('falls back to rules-accurate automatic languages when chosenLanguages is omitted', () => {
      const char2014 = buildLevel1Character({
        ruleset: '2014',
        selectedClass: { name: 'Rogue', hitDie: 8 },
        selectedSpecies: { name: 'Elf' },
        selectedSubrace: { name: 'High Elf', subraceName: 'High' },
        selectedBackground: { name: 'Sage' },
      });

      expect(char2014.sheet.proficiencies.languages).toEqual([
        'Common',
        'Elvish',
        "Thieves' Cant",
      ]);
    });
  });

  describe('weapon proficiencies', () => {
    it('adds species weapon training to the class weapon proficiencies', () => {
      const dwarf = buildLevel1Character({
        name: 'Thorin',
        ruleset: '2014',
        selectedClass: { name: 'Wizard', hitDie: 6, level1Features: [], weaponProficiencies: ['dagger', 'quarterstaff'] },
        selectedSpecies: {
          name: 'Dwarf',
          speed: 25,
          traits: [
            { name: 'Dwarven Combat Training', description: 'You have proficiency with the battleaxe, handaxe, light hammer, and warhammer.' },
          ],
        },
      });
      expect(dwarf.sheet.proficiencies.weapons).toEqual([
        'Dagger',
        'Quarterstaff',
        'Battleaxe',
        'Handaxe',
        'Light Hammer',
        'Warhammer',
      ]);
    });

    it('does not grant weapons offered as one option of a choose-one trait', () => {
      const halfElf = buildLevel1Character({
        name: 'Ari',
        ruleset: '2014',
        selectedClass: { name: 'Wizard', hitDie: 6, level1Features: [], weaponProficiencies: ['dagger'] },
        selectedSpecies: {
          name: 'Half-Elf',
          speed: 30,
          traits: [
            {
              name: 'Variant Feature (Choose 1)',
              description:
                'Skill Versatility: You gain proficiency in two skills of your choice.\n\nElf Weapon Training: You have proficiency with the longsword, shortsword, shortbow, and longbow.',
            },
          ],
        },
      });
      expect(halfElf.sheet.proficiencies.weapons).toEqual(['Dagger']);
    });

    it('does not repeat a weapon the class already grants', () => {
      const elf = buildLevel1Character({
        name: 'Lia',
        ruleset: '2014',
        selectedClass: { name: 'Rogue', hitDie: 8, level1Features: [], weaponProficiencies: ['simple', 'longsword', 'shortsword'] },
        selectedSpecies: {
          name: 'Elf',
          speed: 30,
          traits: [
            { name: 'Elf Weapon Training', description: 'You have proficiency with the longsword, shortsword, shortbow, and longbow.' },
          ],
        },
      });
      expect(elf.sheet.proficiencies.weapons).toEqual(['Simple Weapons', 'Longsword', 'Shortsword', 'Shortbow', 'Longbow']);
    });
  });

  describe('smart trait and feature routing', () => {
    it('routes Aven/Aarakocra Flight trait to vitals.speeds.fly and vitals.speedNotes.fly without adding to features or featuresNotes', () => {
      const flightDesc =
        "You have a flying speed of 30 feet. You can't use your flying speed while you wear medium or heavy armor.";
      const aven = buildLevel1Character({
        name: 'Aven',
        ruleset: '2024',
        selectedClass: { name: 'Ranger', hitDie: 10, level1Features: [] },
        selectedSpecies: {
          name: 'Aven',
          speed: 30,
          traits: [{ name: 'Flight', description: flightDesc }],
        },
      });

      expect(aven.sheet.vitals.speeds).toEqual({ walk: 30, fly: 30 });
      expect(aven.sheet.vitals.speedNotes).toEqual({ fly: flightDesc });
      expect(aven.sheet.trackedResources.some((r) => r.name === 'Flight')).toBe(false);
      expect(aven.sheet.featuresNotes).toBe('');

      const walkEqDesc =
        'Because of your wings, you have a flying speed equal to your walking speed. You cannot use it in heavy armor.';
      const aarakocra = buildLevel1Character({
        name: 'Aarakocra',
        ruleset: '2024',
        selectedClass: { name: 'Monk', hitDie: 8, level1Features: [] },
        selectedSpecies: {
          name: 'Aarakocra',
          speed: 35,
          traits: [{ name: 'Flight', description: walkEqDesc }],
        },
      });

      expect(aarakocra.sheet.vitals.speeds).toEqual({ walk: 35, fly: 35 });
      expect(aarakocra.sheet.vitals.speedNotes).toEqual({ fly: walkEqDesc });

      const swimDesc = 'You have a swimming speed of 30 feet.';
      const genasi = buildLevel1Character({
        name: 'Water Genasi',
        ruleset: '2024',
        selectedClass: { name: 'Druid', hitDie: 8, level1Features: [] },
        selectedSpecies: {
          name: 'Genasi',
          speed: 30,
          traits: [{ name: 'Swim', description: swimDesc }],
        },
      });

      expect(genasi.sheet.vitals.speeds).toEqual({ walk: 30, swim: 30 });
      expect(genasi.sheet.vitals.speedNotes).toEqual({ swim: swimDesc });

      const dragonborn = buildLevel1Character({
        name: 'Dragonborn',
        ruleset: '2024',
        selectedClass: { name: 'Paladin', hitDie: 10, level1Features: [] },
        selectedSpecies: {
          name: 'Dragonborn',
          speed: 30,
          traits: [
            {
              name: 'Draconic Flight',
              description:
                'When you reach character level 5, you can channel draconic magic to give yourself temporary flight.',
            },
          ],
        },
      });

      expect(dragonborn.sheet.vitals.speeds).toEqual({ walk: 30 });
      expect(dragonborn.sheet.vitals.speedNotes).toEqual({});
      expect(dragonborn.sheet.trackedResources).toEqual([
        expect.objectContaining({
          name: 'Draconic Flight',
          tracked: false,
        }),
      ]);
    });

    it('skips redundant Darkvision and Language traits when already represented on sheet', () => {
      const char = buildLevel1Character({
        name: 'Sylas',
        ruleset: '2014',
        selectedClass: { name: 'Wizard', hitDie: 6, level1Features: [] },
        selectedSpecies: {
          name: 'Elf',
          speed: 30,
          darkvision: 60,
          traits: [
            { name: 'Darkvision', description: 'You can see in dim light within 60 feet.' },
            { name: 'Superior Darkvision', description: '120 feet darkvision.' },
            { name: 'Language', description: 'You speak Common and Elvish.' },
            { name: 'Extra Language', description: 'You know one extra language.' },
            { name: 'Fey Ancestry', description: 'Advantage on saving throws against being charmed.' },
          ],
        },
      });

      expect(char.sheet.trackedResources).toEqual([
        expect.objectContaining({
          name: 'Fey Ancestry',
          tracked: false,
          note: 'Racial Feature\n\nAdvantage on saving throws against being charmed.',
        }),
      ]);
    });

    it('routes 2014 background feature like Guild Membership into sheet.notes as HTML paragraphs', () => {
      const char = buildLevel1Character({
        name: 'Tordek',
        ruleset: '2014',
        selectedClass: { name: 'Fighter', hitDie: 10, level1Features: [] },
        selectedSpecies: { name: 'Human', speed: 30 },
        selectedBackground: {
          name: 'Guild Artisan',
          feature: {
            name: 'Guild Membership',
            description:
              'As an established and respected member of a guild, you can rely on certain benefits.\n\nThe guild offers lodging and food if necessary, and pays for your funeral.',
          },
        },
      });

      expect(char.sheet.featuresNotes).toBe('');
      expect(char.sheet.notes).toHaveLength(1);
      expect(char.sheet.notes[0]).toEqual(
        expect.objectContaining({
          title: 'Guild Membership',
          pinned: false,
        })
      );
      expect(char.sheet.notes[0].id).toBeTruthy();
      expect(char.sheet.notes[0].createdAt).toBeTruthy();
      expect(char.sheet.notes[0].updatedAt).toBeTruthy();
      expect(char.sheet.notes[0].content).toContain('<p>As an established and respected member of a guild');
      expect(char.sheet.notes[0].content).toContain('<p>The guild offers lodging and food if necessary');
    });

    it('routes level 1 class features to tracked vs untracked features', () => {
      const barb = buildLevel1Character({
        name: 'Grog',
        ruleset: '2024',
        selectedClass: {
          name: 'Barbarian',
          hitDie: 12,
          level1Features: [
            { name: 'Rage', description: 'Enter a rage as a bonus action.' },
            { name: 'Unarmored Defense', description: 'AC = 10 + DEX + CON.' },
            { name: 'Weapon Mastery', description: 'Use mastery properties of two weapons.' },
          ],
        },
      });

      expect(barb.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: 'Rage', tracked: true, max: 2, current: 2, resetOn: 'LR' }),
        expect.objectContaining({ name: 'Unarmored Defense', tracked: false }),
        expect.objectContaining({ name: 'Weapon Mastery', tracked: false }),
      ]);

      const bard = buildLevel1Character({
        name: 'Scanlan',
        ruleset: '2024',
        baseScores: { str: 8, dex: 14, con: 12, int: 10, wis: 10, cha: 16 },
        selectedClass: {
          name: 'Bard',
          hitDie: 8,
          level1Features: [
            { name: 'Bardic Inspiration', description: 'Inspire allies.' },
            { name: 'Spellcasting', description: 'Cast bard spells.' },
          ],
        },
      });

      expect(bard.sheet.trackedResources).toEqual([
        expect.objectContaining({
          name: 'Bardic Inspiration',
          tracked: true,
          max: 3,
          current: 3,
          resetOn: 'LR',
        }),
      ]);

      const paladin2014 = buildLevel1Character({
        name: 'Uther',
        ruleset: '2014',
        baseScores: { str: 15, dex: 10, con: 14, int: 10, wis: 10, cha: 14 },
        selectedClass: {
          name: 'Paladin',
          hitDie: 10,
          level1Features: [
            { name: 'Divine Sense', description: 'Detect celestials, fiends, undead.' },
            { name: 'Lay on Hands', description: 'Healing pool of 5 HP per level.' },
          ],
        },
      });

      expect(paladin2014.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: 'Divine Sense', tracked: true, max: 3, current: 3, resetOn: 'LR' }),
        expect.objectContaining({ name: 'Lay on Hands', tracked: true, max: 5, current: 5, resetOn: 'LR' }),
      ]);

      const ranger2024 = buildLevel1Character({
        name: 'Aragorn',
        ruleset: '2024',
        selectedClass: {
          name: 'Ranger',
          hitDie: 10,
          level1Features: [{ name: 'Favored Enemy', description: 'Cast Hunters Mark twice without a slot.' }],
        },
      });
      expect(ranger2024.sheet.trackedResources[0]).toEqual(
        expect.objectContaining({ name: 'Favored Enemy', tracked: true, max: 2, resetOn: 'LR' })
      );

      const ranger2014 = buildLevel1Character({
        name: 'Aragorn',
        ruleset: '2014',
        selectedClass: {
          name: 'Ranger',
          hitDie: 10,
          level1Features: [{ name: 'Favored Enemy', description: 'Study a type of favored enemy.' }],
        },
      });
      expect(ranger2014.sheet.trackedResources[0]).toEqual(
        expect.objectContaining({ name: 'Favored Enemy', tracked: false })
      );

      const fighter = buildLevel1Character({
        name: 'Laezel',
        ruleset: '2024',
        selectedClass: {
          name: 'Fighter',
          hitDie: 10,
          level1Features: [{ name: 'Second Wind', description: 'Regain HP as a bonus action.' }],
        },
        selectedSpecies: {
          name: 'Half-Orc',
          speed: 30,
          traits: [
            {
              name: 'Relentless Endurance',
              description: "When you are reduced to 0 HP, drop to 1 HP instead. Once you use this trait, you can't do so again until you finish a long rest.",
            },
            {
              name: 'Hidden Step',
              description: "Turn invisible. Once you use this trait, you can't use it again until you finish a short or long rest.",
            },
          ],
        },
      });

      expect(fighter.sheet.trackedResources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'Relentless Endurance', tracked: true, max: 1, current: 1, resetOn: 'LR' }),
          expect.objectContaining({ name: 'Hidden Step', tracked: true, max: 1, current: 1, resetOn: 'SR' }),
          expect.objectContaining({ name: 'Second Wind', tracked: true, max: 2, current: 2, resetOn: 'LR' }),
        ])
      );

      const fighter2014 = buildLevel1Character({
        name: 'Tordek',
        ruleset: '2014',
        selectedClass: {
          name: 'Fighter',
          hitDie: 10,
          level1Features: [{ name: 'Second Wind', description: 'Regain 1d10 + level HP.' }],
        },
      });
      expect(fighter2014.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: 'Second Wind', tracked: true, max: 1, current: 1, resetOn: 'SR' }),
      ]);
    });

    it('reads class feature uses from the class table when present', () => {
      const barb = buildLevel1Character({
        name: 'Grog',
        ruleset: '2024',
        selectedClass: {
          name: 'Barbarian',
          hitDie: 12,
          table: { columns: ['Rages'], rows: [['3']] },
          level1Features: [{ name: 'Rage', description: 'Enter a rage.' }],
        },
        selectedSpecies: {
          name: 'Odd Folk',
          speed: 30,
          traits: [{ name: 'Rage', description: 'A species trait that happens to share the name.' }],
        },
      });

      expect(barb.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: 'Rage', tracked: false }),
        expect.objectContaining({ name: 'Rage', tracked: true, max: 3, resetOn: 'LR' }),
      ]);
    });

    it('keeps real 2024 and legacy level-gated traits untracked (and no Level-1 fly speed)', () => {
      const char = buildLevel1Character({
        name: 'Level 1 Tester',
        ruleset: '2024',
        selectedClass: { name: 'Fighter', hitDie: 10, level1Features: [] },
        selectedSpecies: {
          name: 'Test Species',
          speed: 30,
          traits: [
            {
              name: 'Draconic Flight',
              description:
                "When you reach character level 5, you can channel draconic magic to give yourself temporary flight. As a Bonus Action, you sprout spectral wings on your back that last for 10 minutes or until you retract the wings (no action required) or have the Incapacitated condition. During that time, you have a Fly Speed equal to your Speed. Your wings appear to be made of the same energy as your Breath Weapon. Once you use this trait, you can't use it again until you finish a Long Rest.",
            },
            {
              name: 'Celestial Revelation',
              description:
                "When you reach character level 3, you can transform as a Bonus Action using one of the options below (choose the option each time you transform). The transformation lasts for 1 minute or until you end it (no action required). Once you transform, you can't do so again until you finish a Long Rest.\n\n• Heavenly Wings: Until the transformation ends, you have a Fly Speed equal to your Speed.",
            },
            {
              name: 'Large Form',
              description:
                "Starting at character level 5, you can change your size to Large as a Bonus Action if you're in a big enough space. This transformation lasts for 10 minutes or until you end it (no action required). Once you use this trait, you can't use it again until you finish a Long Rest.",
            },
            {
              name: 'Metallic Breath Weapon',
              description:
                "At 5th level, you gain a second breath weapon. Once you use your Metallic Breath Weapon, you can't do so again until you finish a long rest.",
            },
            {
              name: 'Gem Flight',
              description:
                "Starting at 5th level, you can use a bonus action to manifest spectral wings on your body. These wings last for 1 minute. For the duration, you gain a flying speed equal to your walking speed and can hover. Once you use this trait, you can't do so again until you finish a long rest.",
            },
            {
              name: 'Drow Magic',
              description:
                'You know the dancing lights cantrip. When you reach 3rd level, you can cast the faerie fire spell once with this trait; you regain the ability to cast it when you finish a long rest. When you reach 5th level, you can also cast the darkness spell once per day with this trait; you regain the ability to cast it when you finish a long rest.',
            },
            {
              name: 'Fairy Magic',
              description:
                "You know the druidcraft cantrip. Starting at 3rd level, you can cast the faerie fire spell with this trait. Starting at 5th level, you can also cast the enlarge/reduce spell with this trait. Once you cast faerie fire or enlarge/reduce with this trait, you can't cast that spell with it again until you finish a long rest.",
            },
            {
              name: 'Infernal Legacy',
              description:
                'You know the thaumaturgy cantrip. Once you reach 3rd level, you can cast the hellish rebuke spell as a 2nd-level spell with this trait; you regain the ability to cast it when you finish a long rest. Once you reach 5th level, you can also cast the darkness spell once per day with this trait; you regain the ability to cast it when you finish a long rest.',
            },
          ],
        },
      });

      expect(char.sheet.vitals.speeds).toEqual({ walk: 30 });
      expect(char.sheet.vitals.speedNotes).toEqual({});
      for (const traitName of [
        'Draconic Flight',
        'Celestial Revelation',
        'Large Form',
        'Metallic Breath Weapon',
        'Gem Flight',
        'Drow Magic',
        'Fairy Magic',
        'Infernal Legacy',
      ]) {
        const entry = char.sheet.trackedResources.find((r) => r.name === traitName);
        expect(entry).toEqual(expect.objectContaining({ name: traitName, tracked: false }));
      }
    });

    it('keeps multi-effect speed traits in both vitals.speeds and Features while extracting speed notes', () => {
      const clawsDesc =
        'Because of your claws, you have a climbing speed of 20 feet. In addition, your claws are natural weapons, which you can use to make unarmed strikes. If you hit with them, you deal slashing damage equal to 1d4 + your Strength modifier, instead of the bludgeoning damage normal for an unarmed strike.';
      const seaDesc = 'You have a swimming speed of 30 feet, and you can breathe air and water.';

      const char = buildLevel1Character({
        name: 'Multi Speed',
        ruleset: '2014',
        selectedClass: { name: 'Rogue', hitDie: 8, level1Features: [] },
        selectedSpecies: {
          name: 'Hybrid',
          speed: 30,
          traits: [
            { name: "Cat's Claws", description: clawsDesc },
            { name: 'Child of the Sea', description: seaDesc },
          ],
        },
      });

      expect(char.sheet.vitals.speeds).toEqual({ walk: 30, climb: 20, swim: 30 });
      expect(char.sheet.vitals.speedNotes).toEqual({
        climb: clawsDesc,
        swim: seaDesc,
      });
      const speciesLabel = char.ruleset === '2024' ? 'Species Feature' : 'Racial Feature';
      expect(char.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: "Cat's Claws", tracked: false, note: `${speciesLabel}\n\n${clawsDesc}` }),
        expect.objectContaining({ name: 'Child of the Sea', tracked: false, note: `${speciesLabel}\n\n${seaDesc}` }),
      ]);
    });

    it('supports 2024 "equal to your Speed" phrasing, Fly Speed wording, and PB-scaled species traits', () => {
      const flyDesc = 'You have a Fly Speed equal to your Speed while you are not wearing heavy armor.';
      const breathDesc =
        'This damage increases by 1d10 when you reach character levels 5 (2d10), 11 (3d10), and 17 (4d10).\n\nYou can use this Breath Weapon a number of times equal to your Proficiency, and you regain all expended uses when you finish a Long Rest.';

      const char = buildLevel1Character({
        name: 'Draco',
        ruleset: '2024',
        selectedClass: { name: 'Paladin', hitDie: 10, level1Features: [] },
        selectedSpecies: {
          name: 'Winged Dragonborn',
          speed: 35,
          traits: [
            { name: 'Wings', description: flyDesc },
            { name: 'Breath Weapon', description: breathDesc },
          ],
        },
      });

      expect(char.sheet.vitals.speeds).toEqual({ walk: 35, fly: 35 });
      expect(char.sheet.vitals.speedNotes).toEqual({ fly: flyDesc });
      expect(char.sheet.trackedResources).toEqual([
        expect.objectContaining({ name: 'Breath Weapon', tracked: true, max: 2, current: 2, resetOn: 'LR' }),
      ]);
    });
  });

  describe('creation rules', () => {
    const fighter = { name: 'Fighter', hitDie: 10, hitDieString: 'd10', savingThrows: ['str', 'con'], level1Features: [] };
    const dwarf2014 = { name: 'Dwarf', speed: 25, traits: [{ name: 'Dwarven Resilience', description: 'Poison.' }] };
    const hill = { name: 'Hill Dwarf', speed: 25, traits: [{ name: 'Dwarven Toughness', description: '+1 HP per level.' }] };
    const mountain = { name: 'Mountain Dwarf', speed: 25, traits: [{ name: 'Dwarven Armor Training', description: 'Armor.' }] };

    it('gives Dwarven Toughness HP only to dwarves that have the trait', () => {
      const make = (selectedSpecies, selectedSubrace, ruleset = '2014') =>
        buildLevel1Character({ ruleset, selectedClass: fighter, selectedSpecies, selectedSubrace }).sheet.vitals.hpMax;
      expect(make(dwarf2014, mountain)).toBe(10);
      expect(make(dwarf2014, hill)).toBe(11);
      expect(make({ name: 'Dwarf', speed: 30, traits: [{ name: 'Dwarven Toughness', description: '+1 HP.' }] }, null, '2024')).toBe(11);
    });

    it('adds class tool proficiencies to the background ones', () => {
      const char = buildLevel1Character({
        ruleset: '2014',
        selectedClass: { ...fighter, name: 'Rogue', toolProficiencies: ["thieves' tools", 'three musical instrument of your choice'] },
        selectedSpecies: { name: 'Human', speed: 30 },
        selectedBackground: { name: 'Criminal', toolProficiencies: ["thieves' tools", 'dice set'] },
      });
      expect(char.sheet.proficiencies.tools).toEqual(["Thieves' Tools", 'Three Musical Instruments (Your Choice)', 'Dice Set']);
    });

    const cleric2024 = {
      name: 'Cleric', hitDie: 8, hitDieString: 'd8', savingThrows: ['wis', 'cha'],
      armorProficiencies: ['light', 'medium', 'shield'], weaponProficiencies: ['simple'],
      level1Features: [
        { name: 'Divine Order', description: 'Choose a sacred role.' },
        { name: 'Protector', description: 'Martial weapons and Heavy armor.' },
        { name: 'Thaumaturge', description: 'One extra cantrip.' },
      ],
    };

    it('adds only the picked class option and its training', () => {
      const char = buildLevel1Character({
        ruleset: '2024', selectedClass: cleric2024, selectedSpecies: { name: 'Human', speed: 30 },
        classOptionPicks: { 'Divine Order': 'Protector' },
      });
      expect(char.sheet.trackedResources.map((r) => r.name)).toEqual(['Divine Order: Protector']);
      expect(char.sheet.proficiencies.armor).toContain('Heavy Armor');
      expect(char.sheet.proficiencies.weapons).toContain('Martial Weapons');
    });

    it('keeps one entry for an unpicked class option and skips list-only rows', () => {
      const char = buildLevel1Character({
        ruleset: '2024',
        selectedClass: { ...cleric2024, level1Features: [...cleric2024.level1Features, { name: 'Eldritch Invocation Options', description: 'A long list.' }] },
        selectedSpecies: { name: 'Human', speed: 30 },
      });
      expect(char.sheet.trackedResources.map((r) => r.name)).toEqual(['Divine Order']);
      expect(char.sheet.proficiencies.armor).not.toContain('Heavy Armor');
    });

    it('records a level 1 subclass and its features', () => {
      const cleric2014 = {
        name: 'Cleric', hitDie: 8, hitDieString: 'd8', savingThrows: ['wis', 'cha'], level1Features: [],
        subclasses: [{
          name: 'Life Domain', shortName: 'Life',
          features: [
            { name: 'Life Domain', level: 1, description: 'Intro.' },
            { name: 'Disciple of Life', level: 1, description: 'Heal more.' },
            { name: 'Channel Divinity: Preserve Life', level: 2, description: 'Later.' },
          ],
        }],
      };
      const char = buildLevel1Character({
        ruleset: '2014', selectedClass: cleric2014, selectedSubclass: 'Life Domain', selectedSpecies: { name: 'Human', speed: 30 },
      });
      expect(char.classes).toEqual([{ className: 'Cleric', level: 1, subclass: 'Life Domain' }]);
      expect(char.sheet.identity.subclass).toBe('Life Domain');
      expect(char.sheet.trackedResources.map((r) => r.name)).toEqual(['Disciple of Life']);
    });
  });

  describe('species data', () => {
    it('a subrace keeps its race speed unless it has its own', async () => {
      const fs = await import('node:fs');
      const species = JSON.parse(fs.readFileSync('public/data/species.json', 'utf-8'));
      const find = (id) => species.find((s) => s.id === id);
      const sub = (id, name) => find(id).subraces.find((s) => s.name === name);
      expect(sub('dwarf-2014', 'Hill Dwarf').speed).toBe(25);
      expect(sub('halfling-2014', 'Lightfoot Halfling').speed).toBe(25);
      expect(sub('elf-2014', 'Wood Elf').speed).toBe(35);
      expect(find('half-elf-2014').abilityBonuses.cha).toBe(2);
    });
  });
});
