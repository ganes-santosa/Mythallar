/**
 * Assembles a complete, compliant Level 1 character profile
 * from Character Builder selections for either 2014 or 2024 ruleset.
 */

import { getAbilityModifier, getProficiencyBonus } from './dndCalculations';
import { getFeatureResource } from './featureResources';
import { calculateFinalAbilities } from './abilityScoreGenerator';
import { createDefaultSheet, normalizeWeaponBlock } from './storage';
import { findBaseWeapon } from './weaponCatalogue';
import { parseWeaponProficiencyGrants, mergeProficiencyEntries } from './weaponProficiency';
import { parseEquipmentOptions2024, parseBackgroundGp2014, itemFromString } from './startingWealth';
import {
  getCachedFeatsCatalogue,
  findCatalogFeat,
  getFeatStatChoiceConfig,
  statChoiceToModifiers,
  getActiveSpeciesTraits,
  traitGrantsFeat,
} from './featsCatalogue';
import { getLanguageGrants } from './languageRules';
import { isOptionListFeature, resolveFeatureOptions } from './featureOptions';
import { buildFeatureEntry, speciesOrigin } from './featureEntries';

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
  itemsCatalogue = [], // items.json entries; starting weapons take their stats from it
  baseScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  bgBonusChoice = {}, // 2024 background ASI
  racialChoice = {}, // 2014 racial custom choice (e.g. Half-Elf)
  classOptionPicks = {}, // either/or class features: { 'Divine Order': 'Protector' }
  chosenSkills = [], // array of skill keys (e.g. 'athletics', 'perception')
  backgroundSkills = [], // skill keys picked where the background gives a choice
  backgroundFeat = null, // feat picked where the background offers several; default is its originFeat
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
  // Plus Dwarven Toughness (+1 HP) for those who have the trait: every 2024 Dwarf, 2014 Hill Dwarves only.
  const hitDie = selectedClass?.hitDie || 8;
  const conMod = modifiers.con ?? 0;
  const hasDwarvenToughness = getActiveSpeciesTraits(selectedSpecies, selectedSubrace).some(
    (t) => String(t?.name || '').trim().toLowerCase() === 'dwarven toughness'
  );
  const dwarfBonus = hasDwarvenToughness ? 1 : 0;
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
    // Skills picked where the background leaves a choice (Haunted One, Cloistered Scholar)
    ...(backgroundSkills || []),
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

  // 2024 backgrounds give an Origin Feat; a few older ones (Strixhaven, Dragonlance) give a feat too
  const backgroundFeatName = backgroundFeat || selectedBackground?.originFeat;
  if (selectedBackground && backgroundFeatName) {
    addStartingFeat(backgroundFeatName, {
      isOriginFeat: ruleset === '2024',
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

  // Starting weapons get catalogue stats so they show in the Weapons table.
  const preferSource = ruleset === '2024' ? 'XPHB' : 'PHB';
  items = items.map((item) => {
    const direct = findBaseWeapon(item.name, itemsCatalogue, { preferSource });
    // "Arcane Focus (Quarterstaff)": a focus that is also a weapon keeps its own name.
    const innerName = direct ? null : String(item.name || '').match(/\(([^()]+)\)\s*$/)?.[1];
    const match = direct || (innerName ? findBaseWeapon(innerName, itemsCatalogue, { preferSource }) : null);
    if (!match) return item;
    return {
      ...item,
      // `8 Javelins` keeps its plural name; a single weapon takes the catalogue's name.
      name: direct && item.quantity === 1 ? match.name : item.name,
      weapon: normalizeWeaponBlock({ ...match.weapon, baseItem: match.weapon.baseItem || match.name }),
      equipped: true,
    };
  });

  // 8. Smart Feature, Speed & Background Trait Routing
  const speeds = { walk: speed };
  const speedNotes = {};
  // Species weapon training (Dwarven Combat Training, Elf Weapon Training) goes into Proficiencies.
  const speciesWeaponGrants = [];

  for (const t of getActiveSpeciesTraits(selectedSpecies, selectedSubrace)) {
    if (selectedSpeciesFeat && traitGrantsFeat(t)) continue;
    // A "Choose 1" trait only offers the training as one option, so it isn't granted.
    if (!/\bchoose\b/i.test(String(t.name || ''))) {
      speciesWeaponGrants.push(...parseWeaponProficiencyGrants(t.description));
    }
    if (isRedundantSpeciesTrait(t, darkvision)) continue;

    const speedTrait = extractSpeedTrait(t, speed);
    if (speedTrait) {
      speeds[speedTrait.key] = speedTrait.distance;
      if (speedTrait.note) {
        speedNotes[speedTrait.key] = speedTrait.note;
      }
      if (!speedTrait.keepInFeatures) {
        continue;
      }
    }

    const tracking = classifyFeatureTracking(t, { ruleset, modifiers });
    trackedResources.push(
      buildFeatureEntry({
        id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${trackedResources.length}`,
        name: String(t.name).trim(),
        origin: speciesOrigin(ruleset),
        description: t.description,
        tracking: tracking.tracked
          ? { tracked: true, max: tracking.max, current: tracking.max, resetOn: tracking.resetOn || 'LR' }
          : null,
      })
    );
  }

  // Either/or features (Divine Order, Primal Order): only the picked option goes on the sheet
  const classOptions = resolveFeatureOptions(selectedClass?.level1Features, {
    className,
    ruleset,
    picks: classOptionPicks,
  });

  // A subclass chosen at level 1 (2014 Cleric, Sorcerer, Warlock) brings its level 1 features
  const subclassName = (typeof selectedSubclass === 'string' ? selectedSubclass : selectedSubclass?.name) || '';
  const subclassRecord = subclassName
    ? (selectedClass?.subclasses || []).find((s) => s.name === subclassName || s.shortName === subclassName)
    : null;
  const subclassIntro = new Set(
    [subclassRecord?.name, subclassRecord?.shortName].filter(Boolean).map((n) => n.toLowerCase())
  );
  const subclassFeatures = (subclassRecord?.features || []).filter(
    (f) => Number(f.level) === 1 && !subclassIntro.has(String(f.name || '').trim().toLowerCase())
  );

  {
    const level1Features = [
      ...classOptions.features.map((f) => [f, 'class']),
      ...subclassFeatures.map((f) => [f, 'subclass']),
    ];
    for (const [f, origin] of level1Features) {
      const featureName = String(f?.name || '').trim();
      if (!featureName || /^(?:spellcasting|pact magic)$/i.test(featureName)) continue;
      if (isOptionListFeature(featureName) || /^optional rule:/i.test(featureName)) continue;

      const tracking = classifyFeatureTracking(f, { className, ruleset, modifiers, classTable: selectedClass?.table });
      trackedResources.push(
        buildFeatureEntry({
          id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${trackedResources.length}`,
          name: featureName,
          origin,
          description: f.description,
          tracking: tracking.tracked
            ? { tracked: true, max: tracking.max, current: tracking.max, resetOn: tracking.resetOn || 'LR' }
            : null,
        })
      );
    }
  }

  const featuresNotes = '';

  // 9. Spells (cantrips & 1st level spells)
  const formattedSpells = (selectedSpells || []).map((s) => ({
    id: typeof s === 'string' ? s : s.id,
    prepared: true,
  }));

  // 10. Spell Slots
  // Full casters get 2 slots at level 1; Warlock gets 1; non-casters get 0
  const slotsUsed = {};

  // 11. Notes (2014 background features become dedicated Notes entries)
  const notes = [];
  if (ruleset === '2014' && selectedBackground?.feature) {
    const bgNote = buildBackgroundFeatureNote(selectedBackground.feature);
    if (bgNote) notes.push(bgNote);
  }

  return {
    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim() || 'New Adventurer',
    className,
    level: 1, // STRICT CONSTRAINT: always Level 1
    classes: [{ className, level: 1, ...(subclassName ? { subclass: subclassName } : {}) }],
    ruleset,
    customSlots: {},
    slotsUsed,
    spells: formattedSpells,
    sheet: {
      ...defaultSheet,
      ruleset,
      weaponMastery: { kinds: [], maxOverride: null },
      identity: {
        race: raceName,
        subclass: subclassName,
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
        speeds,
        speedNotes,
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
        armor: mergeProficiencyEntries(
          (selectedClass?.armorProficiencies || []).map(cleanArmor),
          classOptions.grants.armor
        ),
        weapons: mergeProficiencyEntries(
          (selectedClass?.weaponProficiencies || []).map(cleanWeapon),
          [...speciesWeaponGrants, ...classOptions.grants.weapons]
        ),
        tools: mergeProficiencyEntries(
          (selectedClass?.toolProficiencies || []).map(cleanTool),
          (selectedBackground?.toolProficiencies || []).map(titleCase)
        ),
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

const LEVEL_2_PLUS_GATE_RE =
  /(?:(?:when|once)\s+you\s+reach|starting\s+at|\bat)\s+(?:character\s+)?(?:levels?\s+(?:[2-9]|\d{2,})|(?:[2-9]|\d{2,})(?:st|nd|rd|th)?\s+level)\b/i;

const LEVEL_2_PLUS_LEADING_GATE_RE =
  /^\s*(?:(?:when|once)\s+you\s+reach|starting\s+at|at)\s+(?:character\s+)?(?:levels?\s+(?:[2-9]|\d{2,})|(?:[2-9]|\d{2,})(?:st|nd|rd|th)?\s+level)\b/i;

const NON_MOVEMENT_MECHANIC_RE =
  /\b(?:natural weapons?|unarmed strikes?|claws?|slashing|bludgeoning|piercing|damage|breathe (?:air and )?water|hold your breath|underwater|resistance to|immunity to|advantage on|disadvantage on|saving throws?|attack roll|spell)\b/i;

const REST_RECOVERY_RE =
  /(?:\buntil you (?:finish|complete) a|\bwhen you finish a|\bonce (?:per|each))\s+(short(?:\s+or\s+long)?|long)\s+rest/i;

const PB_USES_RE = /\bnumber of times equal to your proficiency/i;

function splitIntoSentences(text) {
  return String(text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeSpeedKey(word) {
  const kind = String(word || '').toLowerCase();
  if (kind === 'flying' || kind === 'fly') return 'fly';
  if (kind === 'swimming' || kind === 'swim') return 'swim';
  if (kind === 'climbing' || kind === 'climb') return 'climb';
  return 'burrow';
}

function extractSpeedTrait(trait, walkSpeed = 30) {
  const name = String(trait?.name || '').trim();
  const desc = String(trait?.description || '').trim();
  if (!name || !desc) return null;
  if (LEVEL_2_PLUS_LEADING_GATE_RE.test(desc)) return null;
  if (/^(?:variant feature|animal enhancement|ancestral legacy)\b/i.test(name)) return null;

  const sentences = splitIntoSentences(desc);
  const speedSentence = sentences.find((s) =>
    /\b(?:flying|fly|swimming|swim|climbing|climb|burrowing|burrow)\s+speed\b/i.test(s)
  );
  if (speedSentence && LEVEL_2_PLUS_GATE_RE.test(speedSentence)) return null;

  let key = null;
  const descSpeedMatch = desc.match(
    /(?:you\s+(?:also\s+)?(?:have|gain))\s+a\s+(flying|fly|swimming|swim|climbing|climb|burrowing|burrow)\s+speed/i
  );
  if (descSpeedMatch) {
    key = normalizeSpeedKey(descSpeedMatch[1]);
  } else if (/^(?:flight|winged)$/i.test(name)) {
    key = 'fly';
  } else if (/^swim(?:\s+speed)?$/i.test(name)) {
    key = 'swim';
  } else if (/^(?:climbing|agile climber|spider climb)$/i.test(name)) {
    key = 'climb';
  } else if (/^burrow(?:\s+speed)?$/i.test(name)) {
    key = 'burrow';
  }

  if (!key) return null;

  let distance = null;
  if (/\bequal\s+to\s+(?:your\s+)?(?:walking\s+)?speed\b/i.test(desc)) {
    distance = Number(walkSpeed) || 30;
  } else {
    const feetMatch =
      desc.match(
        /(?:flying|fly|swimming|swim|climbing|climb|burrowing|burrow)\s+speed\s+of\s+(\d+)\s*(?:feet|ft\.?)\b/i
      ) || desc.match(/\b(\d+)\s*(?:feet|ft\.?)\b/i);
    if (feetMatch) {
      distance = parseInt(feetMatch[1], 10);
    }
  }

  if (!distance || distance <= 0) return null;

  return {
    key,
    distance,
    note: desc,
    keepInFeatures: NON_MOVEMENT_MECHANIC_RE.test(desc),
  };
}

function isRedundantSpeciesTrait(trait, darkvision = 0) {
  const name = String(trait?.name || '').trim();
  if (!name) return true;
  if (/^(?:superior\s+)?darkvision$/i.test(name)) {
    return Number(darkvision) > 0;
  }
  if (/^(?:extra\s+)?languages?$/i.test(name)) {
    return true;
  }
  return false;
}

function classifyFeatureTracking(feature, { className, ruleset, modifiers, classTable } = {}) {
  const desc = String(feature?.description || '').trim();

  // Known limited-use class features: uses and reset from the shared table
  const known = getFeatureResource(feature?.name, {
    className,
    classLevel: 1,
    ruleset,
    abilityMods: modifiers,
    classTable,
  });
  if (known) return { tracked: true, max: known.max, resetOn: known.resetOn };

  if (desc && !LEVEL_2_PLUS_LEADING_GATE_RE.test(desc)) {
    const paragraphs = desc.split(/\n{2,}/);
    const isPbUses = PB_USES_RE.test(desc);
    const level1Pb = getProficiencyBonus(1);

    for (const para of paragraphs) {
      let inGatedSection = false;
      let hasUngatedLimitedSpell = false;

      for (const sentence of splitIntoSentences(para)) {
        const isDamageScaling = /\bdamage increases\b/i.test(sentence);
        if (!isDamageScaling && LEVEL_2_PLUS_GATE_RE.test(sentence)) {
          inGatedSection = true;
          continue;
        }
        if (
          !inGatedSection &&
          /\byou can (?:also )?cast\b/i.test(sentence) &&
          !/\bcantrip\b/i.test(sentence) &&
          !/\bunlimited number of times\b/i.test(sentence)
        ) {
          hasUngatedLimitedSpell = true;
        }

        const restMatch = sentence.match(REST_RECOVERY_RE);
        if (restMatch) {
          if (
            inGatedSection &&
            !(hasUngatedLimitedSpell && /\b(?:any of (?:these|those|them)|either)\b/i.test(sentence))
          ) {
            continue;
          }
          const resetOn = /\bshort\b/i.test(restMatch[1]) ? 'SR' : 'LR';
          return { tracked: true, max: isPbUses ? level1Pb : 1, resetOn };
        }
      }
    }
  }

  return { tracked: false };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBackgroundFeatureNote(feature) {
  if (!feature || !feature.name) return null;
  const now = new Date().toISOString();
  const paragraphs = String(feature.description || '')
    .trim()
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const content = paragraphs
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

  return {
    id: `note_bg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: String(feature.name).trim(),
    content,
    createdAt: now,
    updatedAt: now,
    pinned: false,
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
export function cleanArmor(s) {
  const t = titleCase(s);
  return /^(Light|Medium|Heavy)$/.test(t) ? t + ' Armor' : t;
}
// Class tool lines that are a choice ("three musical instruments of your choice") get a clear label
export function cleanTool(s) {
  const raw = String(s || '');
  if (/three\s+musical instrument/i.test(raw)) return 'Three Musical Instruments (Your Choice)';
  if (/artisan's tools\s+or\s+(?:any one\s+)?musical instrument/i.test(raw)) {
    return "Artisan's Tools or Musical Instrument (Your Choice)";
  }
  if (/one type of artisan's tools/i.test(raw)) return "Artisan's Tools (Your Choice)";
  return titleCase(raw);
}
export function cleanWeapon(s) {
  const t = titleCase(s);
  return /^(Simple|Martial)$/.test(t) ? t + ' Weapons' : t;
}
