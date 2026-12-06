/**
 * Assembles a complete, compliant Level 1 character profile
 * from Character Builder selections for either 2014 or 2024 ruleset.
 */

import { getAbilityModifier, getProficiencyBonus } from './dndCalculations';
import { calculateFinalAbilities } from './abilityScoreGenerator';
import { createDefaultSheet } from './storage';
import { parseEquipmentOptions2024, parseBackgroundGp2014, itemFromString } from './startingWealth';
import {
  getCachedFeatsCatalogue,
  findCatalogFeat,
  getFeatStatChoiceConfig,
  statChoiceToModifiers,
  getActiveSpeciesTraits,
} from './featsCatalogue';
import { getLanguageGrants } from './languageRules';

export function buildLevel1Character({
  name = 'New Adventurer',
  ruleset = '2024',
  selectedClass = null,
  selectedSubclass = null,
  selectedSpecies = null,
  selectedSubrace = null,
  selectedBackground = null,
  selectedSpeciesFeat = null,
  featsCatalogue = null,
  baseScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  bgBonusChoice = {}, // 2024 background ASI
  racialChoice = {}, // 2014 racial custom choice (e.g. Half-Elf)
  chosenSkills = [], // array of skill keys (e.g. 'athletics', 'perception')
  chosenLanguages = [], // array of chosen language names
  startingWealthMode = 'gear', // 2014: 'gear' | 'wealth'
  rolledGold = 0, // 2014 rolled starting wealth
  classEquipmentOption = 'A', // 2024 class package key (or gold option)
  backgroundEquipmentOption = 'A', // 2024 background package key (or 50 GP)
  selectedSpells = [], // array of spell ids or objects
  details = {},
}) {
  const className = selectedClass?.name || 'Fighter';
  const defaultSheet = createDefaultSheet(className);

  // 1. Calculate Abilities & Modifiers
  const { bonuses, finalScores, modifiers } = calculateFinalAbilities({
    baseScores,
    ruleset,
    race: selectedSpecies,
    subrace: selectedSubrace,
    background: selectedBackground,
    bgBonusChoice,
    racialChoice,
  });

  // 2. Calculate HP
  // Level 1: Max hit die faces + CON modifier (minimum 1).
  // Plus Dwarven Toughness trait if Dwarf (+1 HP).
  const hitDie = selectedClass?.hitDie || 8;
  const conMod = modifiers.con ?? 0;
  const isDwarf = selectedSpecies?.name?.toLowerCase().includes('dwarf') ||
                  selectedSubrace?.name?.toLowerCase().includes('hill dwarf');
  const dwarfBonus = isDwarf ? 1 : 0;
  const baseHpMax = Math.max(1, hitDie + conMod + dwarfBonus);

  // 3. Determine Speed & Darkvision & Size
  const speed = selectedSubrace?.speed || selectedSpecies?.speed || 30;
  const darkvision = selectedSubrace?.darkvision || selectedSpecies?.darkvision || 0;
  const raceName = selectedSubrace?.name || selectedSpecies?.name || '';

  // 4. Saving Throws
  const saveProficiencies = selectedClass?.savingThrows || ['str', 'con'];

  // 5. Skills
  // Combine class skill choices and background skill proficiencies
  const allProficientSkills = new Set([
    ...(chosenSkills || []),
    ...(selectedBackground?.skillProficiencies || []),
  ]);
  const skillsState = { ...defaultSheet.skills };
  for (const skillKey of allProficientSkills) {
    if (skillKey in skillsState) {
      skillsState[skillKey] = 'proficient';
    }
  }

  // 6. Starting Feats & Linked Tracked Resources
  // In 2024: background grants an Origin Feat!
  // Plus species/subrace feat choice when applicable (Variant Human, Custom Lineage, 2024 Human).
  const activeFeatsCatalogue = Array.isArray(featsCatalogue)
    ? featsCatalogue
    : getCachedFeatsCatalogue();
  const feats = [];
  const trackedResources = [];

  const addStartingFeat = (rawFeat, { isOriginFeat = false, fallbackNote = '' } = {}) => {
    const featName = typeof rawFeat === 'string' ? rawFeat.trim() : rawFeat?.name?.trim();
    if (!featName) return;

    const catalogMatch = findCatalogFeat(rawFeat, activeFeatsCatalogue, ruleset);
    const featId = `feat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${feats.length}`;
    const noteText =
      (typeof rawFeat === 'object' && (rawFeat.note || rawFeat.description)) ||
      catalogMatch?.description ||
      fallbackNote;

    let statModifiers = typeof rawFeat === 'object' ? rawFeat.statModifiers : undefined;
    if (!statModifiers && catalogMatch) {
      const statCfg = getFeatStatChoiceConfig(catalogMatch);
      if (statCfg.hasCatalogAsi) {
        statModifiers = statChoiceToModifiers(statCfg.defaultChoice);
      }
    }

    const featObj = {
      id: featId,
      name: featName,
      source: catalogMatch?.source || (ruleset === '2024' ? 'XPHB' : 'PHB'),
      typeLine: catalogMatch?.typeLine || (isOriginFeat ? 'Origin Feat' : 'Feat'),
      note: noteText,
      description: noteText,
      color: 'none',
      ...(isOriginFeat ? { isOriginFeat: true } : {}),
      ...(statModifiers ? { statModifiers } : {}),
    };
    feats.push(featObj);

    const trackedCfg =
      (typeof rawFeat === 'object' && rawFeat.trackedResource) ||
      catalogMatch?.trackedResource;
    if (trackedCfg) {
      const maxVal = Math.max(1, Number(trackedCfg.max) || 1);
      trackedResources.push({
        id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${trackedResources.length}`,
        linkedFeatId: featId,
        name: featName,
        max: maxVal,
        current: maxVal,
        resetOn: trackedCfg.resetOn || 'LR',
        note: noteText,
        color: 'none',
      });
    }
  };

  if (ruleset === '2024' && selectedBackground?.originFeat) {
    addStartingFeat(selectedBackground.originFeat, {
      isOriginFeat: true,
      fallbackNote: `Granted by the ${selectedBackground.name} background.`,
    });
  }

  if (selectedSpeciesFeat) {
    addStartingFeat(selectedSpeciesFeat, {
      isOriginFeat: ruleset === '2024',
      fallbackNote: `Granted by ${raceName || 'species'}.`,
    });
  }

  // 7. Starting Equipment & Currency
  let items = [];
  let startingGold = 0;

  const seed = Date.now();
  let seq = 0;
  const addPackage = (opt) => {
    if (!opt) return;
    for (const s of opt.items) items.push(itemFromString(s, `${seed}_${seq++}`));
    startingGold += opt.gp;
  };

  if (ruleset === '2024') {
    // Class and background choose independently: package or flat gold
    const pick = (src, key) => {
      const opts = parseEquipmentOptions2024(src?.equipmentText);
      return opts.find((o) => o.key === key) || opts[0];
    };
    addPackage(pick(selectedClass, classEquipmentOption));
    addPackage(pick(selectedBackground, backgroundEquipmentOption));
  } else if (startingWealthMode === 'wealth') {
    // 2014 starting wealth replaces ALL class and background equipment
    startingGold = Math.max(0, Number(rolledGold) || 0);
  } else {
    startingGold = parseBackgroundGp2014(selectedBackground?.equipmentText);
    const basicPack = [
      { id: `item_${Date.now()}_1`, name: 'Backpack', category: 'Gear', quantity: 1, weight: 5 },
      { id: `item_${Date.now()}_2`, name: 'Bedroll', category: 'Gear', quantity: 1, weight: 7 },
      { id: `item_${Date.now()}_3`, name: 'Rations (1 day)', category: 'Gear', quantity: 5, weight: 10 },
      { id: `item_${Date.now()}_4`, name: 'Waterskin', category: 'Gear', quantity: 1, weight: 5 },
      { id: `item_${Date.now()}_5`, name: 'Torches', category: 'Gear', quantity: 10, weight: 10 },
    ];
    items = basicPack;
  }

  // 8. Class & Racial Features Notes
  const featureList = [];
  for (const t of getActiveSpeciesTraits(selectedSpecies, selectedSubrace)) {
    featureList.push(`• ${t.name}: ${t.description}`);
  }
  if (selectedClass?.level1Features) {
    for (const f of selectedClass.level1Features) {
      featureList.push(`• ${f.name} (Lvl 1 ${className}): ${f.description}`);
    }
  }
  if (ruleset === '2014' && selectedBackground?.feature) {
    featureList.push(`• Background Feature - ${selectedBackground.feature.name}: ${selectedBackground.feature.description}`);
  }

  const featuresNotes = featureList.join('\n\n');

  // 9. Spells (cantrips & 1st level spells)
  const formattedSpells = (selectedSpells || []).map((s) => ({
    id: typeof s === 'string' ? s : s.id,
    prepared: true,
  }));

  // 10. Spell Slots
  // Full casters get 2 slots at level 1; Warlock gets 1; non-casters get 0
  const slotsUsed = {};

  // 11. Notes
  const notes = [];

  return {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || 'New Adventurer',
    className,
    level: 1, // STRICT CONSTRAINT: always Level 1
    classes: [{ className, level: 1 }],
    ruleset,
    customSlots: {},
    slotsUsed,
    spells: formattedSpells,
    sheet: {
      ...defaultSheet,
      identity: {
        race: raceName,
        subclass: (typeof selectedSubclass === 'string' ? selectedSubclass : selectedSubclass?.name) || '',
        background: selectedBackground?.name || '',
        portrait: details.portrait || '',
        lore: details.backstory || '',
        age: details.age || '',
        gender: details.gender || '',
        alignment: details.alignment || '',
        personalityTraits: details.personalityTraits || '',
        ideals: details.ideals || '',
        bonds: details.bonds || '',
        flaws: details.flaws || '',
      },
      vitals: {
        ...defaultSheet.vitals,
        hpCurrent: baseHpMax,
        hpMax: baseHpMax,
        hpMaxBuff: 0,
        hpTemp: 0,
        ac: 10 + (modifiers.dex || 0),
        speed,
        speeds: { walk: speed },
        hitDice: {
          current: 1,
          max: 1,
          die: selectedClass?.hitDieString || 'd8',
          pools: {
            [selectedClass?.hitDieString || 'd8']: {
              current: 1,
              max: 1,
              classNames: [className],
            },
          },
        },
      },
      abilities: {
        str: baseScores.str || 10,
        dex: baseScores.dex || 10,
        con: baseScores.con || 10,
        int: baseScores.int || 10,
        wis: baseScores.wis || 10,
        cha: baseScores.cha || 10,
        saveProficiencies,
        scoreBonuses: bonuses,
        saveBonuses: {},
        overrides: {},
      },
      skills: skillsState,
      senses: {
        ...defaultSheet.senses,
        darkvision,
      },
      proficiencies: {
        armor: (selectedClass?.armorProficiencies || []).map(cleanArmor),
        weapons: (selectedClass?.weaponProficiencies || []).map(cleanWeapon),
        tools: (selectedBackground?.toolProficiencies || []).map(titleCase),
        languages: (() => {
          const grants = getLanguageGrants({
            ruleset,
            selectedClass,
            selectedSpecies,
            selectedSubrace,
            selectedBackground,
          });
          const seen = new Set();
          const list = [];
          for (const lang of [...grants.automatic, ...(chosenLanguages || [])]) {
            const clean = typeof lang === 'string' ? lang.trim() : '';
            if (clean && !seen.has(clean)) {
              seen.add(clean);
              list.push(clean);
            }
          }
          return list;
        })(),
      },
      trackedResources,
      featuresNotes,
      feats,
      currency: { cp: 0, sp: 0, ep: 0, gp: startingGold, pp: 0 },
      items,
      notes,
    },
  };
}

const SMALL_WORDS = new Set(['the', 'or', 'of', 'a', 'and']);
export function titleCase(str) {
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/(^|[\s(])([a-z])/g, (m, p, c, off, all) => {
      const word = all.slice(off + p.length).split(/[\s)]/)[0];
      return off > 0 && SMALL_WORDS.has(word) ? m : p + c.toUpperCase();
    });
}
function cleanArmor(s) {
  const t = titleCase(s);
  return /^(Light|Medium|Heavy)$/.test(t) ? t + ' Armor' : t;
}
function cleanWeapon(s) {
  const t = titleCase(s);
  return /^(Simple|Martial)$/.test(t) ? t + ' Weapons' : t;
}
