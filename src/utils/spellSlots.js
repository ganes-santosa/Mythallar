import { CLASS_SPELLCASTING_ABILITY, getAbilityModifier, getEffectiveAbilities } from './dndCalculations';

// Standard 5e Full Caster Spell Slots Table (Level 1 - 20)
export const FULL_CASTER_TABLE = {
  1: { 1: 2 },
  2: { 1: 3 },
  3: { 1: 4, 2: 2 },
  4: { 1: 4, 2: 3 },
  5: { 1: 4, 2: 3, 3: 2 },
  6: { 1: 4, 2: 3, 3: 3 },
  7: { 1: 4, 2: 3, 3: 3, 4: 1 },
  8: { 1: 4, 2: 3, 3: 3, 4: 2 },
  9: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
  10: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
  11: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1 },
  12: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1 },
  13: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1 },
  14: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1 },
  15: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1 },
  16: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1 },
  17: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2, 6: 1, 7: 1, 8: 1, 9: 1 },
  18: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 1, 7: 1, 8: 1, 9: 1 },
  19: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 1, 8: 1, 9: 1 },
  20: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 },
};

// Half Caster Progression (Paladin, Ranger)
export const HALF_CASTER_TABLE = {
  1: {},
  2: { 1: 2 },
  3: { 1: 3 },
  4: { 1: 3 },
  5: { 1: 4, 2: 2 },
  6: { 1: 4, 2: 2 },
  7: { 1: 4, 2: 3 },
  8: { 1: 4, 2: 3 },
  9: { 1: 4, 2: 3, 3: 2 },
  10: { 1: 4, 2: 3, 3: 2 },
  11: { 1: 4, 2: 3, 3: 3 },
  12: { 1: 4, 2: 3, 3: 3 },
  13: { 1: 4, 2: 3, 3: 3, 4: 1 },
  14: { 1: 4, 2: 3, 3: 3, 4: 1 },
  15: { 1: 4, 2: 3, 3: 3, 4: 2 },
  16: { 1: 4, 2: 3, 3: 3, 4: 2 },
  17: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
  18: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 1 },
  19: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
  20: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 2 },
};

// Warlock Pact Magic Progression
export const WARLOCK_TABLE = {
  1: { 1: 1 },
  2: { 1: 2 },
  3: { 2: 2 },
  4: { 2: 2 },
  5: { 3: 2 },
  6: { 3: 2 },
  7: { 4: 2 },
  8: { 4: 2 },
  9: { 5: 2 },
  10: { 5: 2 },
  11: { 5: 3 },
  12: { 5: 3 },
  13: { 5: 3 },
  14: { 5: 3 },
  15: { 5: 3 },
  16: { 5: 3 },
  17: { 5: 4 },
  18: { 5: 4 },
  19: { 5: 4 },
  20: { 5: 4 },
};

export const FULL_CASTERS = new Set(['Wizard', 'Cleric', 'Druid', 'Sorcerer', 'Bard']);
export const HALF_CASTERS = new Set(['Paladin', 'Ranger']);

const is2024 = (ruleset) => ruleset === '2024';

/** Eldritch Knight (Fighter) and Arcane Trickster (Rogue) cast as third casters. */
function thirdCasterSubclass(className, subclass = '') {
  if (className === 'Fighter' && /eldritch/i.test(subclass)) return 'Eldritch Knight';
  if (className === 'Rogue' && /trickster/i.test(subclass)) return 'Arcane Trickster';
  return null;
}

/** How a class casts: 'full', 'half', 'artificer', 'third', 'pact' (Warlock) or null. */
function casterKind(className, subclass = '') {
  if (FULL_CASTERS.has(className)) return 'full';
  if (HALF_CASTERS.has(className)) return 'half';
  if (className === 'Artificer') return 'artificer';
  if (className === 'Warlock') return 'pact';
  return thirdCasterSubclass(className, subclass) ? 'third' : null;
}

/** Whether the class has the Spellcasting feature yet (2014 half casters start at 2, third casters at 3). */
function hasSpellcastingFeature(kind, level, ruleset) {
  if (kind === 'full' || kind === 'artificer') return true;
  if (kind === 'half') return is2024(ruleset) || level >= 2;
  if (kind === 'third') return level >= 3;
  return false;
}

/** Slots from the class's own table (used when it is the character's only Spellcasting class). */
function ownClassSlots(kind, level, ruleset) {
  const lvl = Math.min(20, Math.max(1, Number(level) || 1));
  if (kind === 'full') return { ...FULL_CASTER_TABLE[lvl] };
  if (kind === 'half') {
    // 2024 Paladins and Rangers cast from level 1; from level 2 both editions share one table
    return is2024(ruleset) && lvl === 1 ? { 1: 2 } : { ...HALF_CASTER_TABLE[lvl] };
  }
  if (kind === 'artificer') return { ...FULL_CASTER_TABLE[Math.ceil(lvl / 2)] };
  if (kind === 'third') return lvl >= 3 ? { ...FULL_CASTER_TABLE[Math.ceil(lvl / 3)] } : {};
  return {};
}

/** Levels a class adds to the multiclass spellcaster level. */
function multiclassCasterLevels(kind, level, ruleset) {
  if (kind === 'full') return level;
  // 2014 rounds half-caster levels down, 2024 rounds them up
  if (kind === 'half') return is2024(ruleset) ? Math.ceil(level / 2) : Math.floor(level / 2);
  if (kind === 'artificer') return Math.ceil(level / 2);
  if (kind === 'third') return Math.floor(level / 3);
  return 0;
}

const KIND_LABELS = { full: 'Full Caster', half: 'Half Caster', artificer: 'Artificer', third: '1/3 Caster' };

/**
 * Normalizes character classes array from character object or fallback.
 */
export function getCharacterClasses(character) {
  if (!character) return [{ className: 'Wizard', level: 1 }];
  if (Array.isArray(character.classes) && character.classes.length > 0) {
    return character.classes.map((c, idx) => {
      const subclass = c.subclass || (idx === 0 ? character?.sheet?.identity?.subclass : '') || '';
      const obj = {
        className: c.className || 'Wizard',
        level: Math.max(1, Number(c.level) || 1),
      };
      if (subclass) obj.subclass = subclass;
      return obj;
    });
  }
  const subclass = character?.sheet?.identity?.subclass || '';
  const obj = {
    className: character.className || 'Wizard',
    level: Math.max(1, Number(character.level) || 1),
  };
  if (subclass) obj.subclass = subclass;
  return [obj];
}

export function isWizardCharacter(character) {
  return getCharacterClasses(character).some((c) => c.className === 'Wizard');
}

/**
 * Gets wizard level for Arcane Recovery calculation (sum of all Wizard class levels).
 */
export function getWizardLevel(character) {
  const classes = getCharacterClasses(character);
  return classes
    .filter((c) => c.className === 'Wizard')
    .reduce((sum, c) => sum + (Number(c.level) || 0), 0);
}

/**
 * Calculates max slot levels recoverable by Arcane Recovery (ceil(wizardLevel / 2)).
 * Slots recovered can only be 5th level or lower.
 */
export function getMaxArcaneRecoveryLevels(character) {
  const wLevel = getWizardLevel(character);
  return Math.ceil(wLevel / 2);
}

/**
 * Calculates total character level across all classes (capped at 20).
 */
export function getTotalCharacterLevel(character) {
  const classes = getCharacterClasses(character);
  const sum = classes.reduce((acc, c) => acc + c.level, 0);
  return Math.min(20, Math.max(1, sum));
}

/**
 * Calculates spell slots and effective caster level.
 * One Spellcasting class uses its own table, even next to non-caster classes.
 * Two or more add up their caster levels on the multiclass table. Pact Magic is always separate.
 */
export function calculateMulticlassSpellSlots(character) {
  const classes = getCharacterClasses(character);
  const ruleset = character?.ruleset;

  // Check if pure single-class non-multiclass
  if (classes.length === 1) {
    const single = classes[0];
    if (single.className === 'Warlock') {
      return {
        sharedSlots: {},
        casterLevel: 0,
        sources: [],
        pactSlots: { ...WARLOCK_TABLE[single.level] },
        pactSource: { className: 'Warlock', level: single.level, slots: { ...WARLOCK_TABLE[single.level] } },
      };
    }
    const kind = casterKind(single.className, single.subclass);
    return {
      sharedSlots: ownClassSlots(kind, single.level, ruleset),
      casterLevel: multiclassCasterLevels(kind, single.level, ruleset),
      sources: [
        {
          className: single.className,
          level: single.level,
          contribution: single.level,
        },
      ],
      pactSlots: {},
      pactSource: null,
    };
  }

  let totalCasterLevel = 0;
  const sources = [];
  const spellcasters = [];
  let pactSlots = {};
  let pactSource = null;

  for (const c of classes) {
    const { className, level } = c;
    const kind = casterKind(className, c.subclass);
    if (kind === 'pact') {
      pactSlots = { ...WARLOCK_TABLE[level] };
      pactSource = { className: 'Warlock', level, slots: pactSlots };
    } else if (kind) {
      const contrib = multiclassCasterLevels(kind, level, ruleset);
      totalCasterLevel += contrib;
      if (hasSpellcastingFeature(kind, level, ruleset)) spellcasters.push({ kind, level });
      sources.push({
        className: kind === 'third' ? `${className} (${c.subclass})` : className,
        level,
        contribution: contrib,
        type: KIND_LABELS[kind],
      });
    } else {
      sources.push({ className, level, contribution: 0, type: 'Non-Caster' });
    }
  }

  totalCasterLevel = Math.min(20, totalCasterLevel);
  let sharedSlots = {};
  if (spellcasters.length === 1) {
    // The multiclass table only applies with two or more Spellcasting classes
    sharedSlots = ownClassSlots(spellcasters[0].kind, spellcasters[0].level, ruleset);
  } else if (spellcasters.length > 1 && totalCasterLevel > 0) {
    sharedSlots = { ...(FULL_CASTER_TABLE[totalCasterLevel] || {}) };
  }

  return {
    sharedSlots,
    casterLevel: totalCasterLevel,
    sources,
    pactSlots,
    pactSource,
  };
}

/**
 * Calculates default max spell slots per level for a single class (1-20).
 * Pass `ruleset` and `subclass` for edition differences and third casters.
 */
export function calculateDefaultSlots(className, level, { ruleset, subclass } = {}) {
  const lvl = Math.min(20, Math.max(1, Number(level) || 1));
  const normClass = className ? className.trim() : '';
  if (normClass === 'Warlock') return { ...WARLOCK_TABLE[lvl] };
  return ownClassSlots(casterKind(normClass, subclass), lvl, ruleset);
}

const PREPARED_CASTERS = new Set(['Cleric', 'Druid', 'Wizard', 'Paladin', 'Artificer']);

// 2014: spells known
const KNOWN_SPELLS_TABLE = {
  Bard: [4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 15, 16, 18, 19, 19, 20, 22, 22, 22],
  Sorcerer: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  Warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  Ranger: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11],
};

// 2024: every caster prepares a fixed number from its class table (PHB 2024 "Prepared Spells")
const FULL_PREPARED_2024 = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const HALF_PREPARED_2024 = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
const PREPARED_SPELLS_2024 = {
  Bard: FULL_PREPARED_2024,
  Cleric: FULL_PREPARED_2024,
  Druid: FULL_PREPARED_2024,
  Sorcerer: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  Wizard: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
  Warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
  Paladin: HALF_PREPARED_2024,
  Ranger: HALF_PREPARED_2024,
  // Eberron: Forge of the Artificer (the 2024 Artificer)
  Artificer: HALF_PREPARED_2024,
};

// Eldritch Knight / Arcane Trickster: spells known (2014) or prepared (2024), from level 3
const THIRD_CASTER_SPELLS = [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];

const CANTRIPS_KNOWN_TABLE = {
  Wizard: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  Cleric: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  Druid: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Bard: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Warlock: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
  Sorcerer: [4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  Artificer: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4],
};

const PREPARED_ABILITY = { Wizard: 'int', Artificer: 'int', Cleric: 'wis', Druid: 'wis', Paladin: 'cha' };

/**
 * Spellcasting ability per casting class, in class order: [{ className, ability }].
 * Multiclass casters have one spell save DC and attack bonus per class.
 */
export function getSpellcastingAbilities(character) {
  const out = [];
  for (const c of getCharacterClasses(character)) {
    const kind = casterKind(c.className, c.subclass);
    if (!kind || out.some((o) => o.className === c.className)) continue;
    out.push({ className: c.className, ability: kind === 'third' ? 'int' : CLASS_SPELLCASTING_ABILITY[c.className] || 'int' });
  }
  return out;
}

/**
 * Max prepared spells for one class.
 * 2014: level (half for Paladin and Artificer) + ability modifier, minimum 1; null for known casters.
 * 2024 (`opts.ruleset`): the class table; every caster prepares.
 */
export function calculateDefaultMaxPrepared(className, level, abilityMod = 3, { ruleset, subclass } = {}) {
  const lvl = Math.min(20, Math.max(1, Number(level) || 1));
  const normClass = className ? className.trim() : '';

  if (is2024(ruleset)) {
    if (PREPARED_SPELLS_2024[normClass]) return PREPARED_SPELLS_2024[normClass][lvl - 1];
    if (thirdCasterSubclass(normClass, subclass)) return lvl >= 3 ? THIRD_CASTER_SPELLS[lvl - 1] : null;
  }

  if (normClass === 'Cleric' || normClass === 'Druid' || normClass === 'Wizard') {
    return Math.max(1, lvl + abilityMod);
  }

  if (normClass === 'Paladin' || normClass === 'Artificer') {
    return Math.max(1, Math.floor(lvl / 2) + abilityMod);
  }

  return null;
}

/**
 * Max known spells for 2014 known casters (Bard, Sorcerer, Ranger, Warlock, Eldritch Knight,
 * Arcane Trickster). 2024 has no known casters.
 */
export function calculateDefaultMaxKnown(className, level, { ruleset, subclass } = {}) {
  if (is2024(ruleset)) return null;
  const lvl = Math.min(20, Math.max(1, Number(level) || 1));
  const normClass = className ? className.trim() : '';
  if (thirdCasterSubclass(normClass, subclass)) return lvl >= 3 ? THIRD_CASTER_SPELLS[lvl - 1] : null;
  const table = KNOWN_SPELLS_TABLE[normClass];
  return Array.isArray(table) ? table[lvl - 1] : null;
}

/**
 * Max cantrips known for one class (same in both editions).
 */
export function calculateDefaultMaxCantrips(className, level, { subclass } = {}) {
  const lvl = Math.min(20, Math.max(1, Number(level) || 1));
  const normClass = className ? className.trim() : '';
  const third = thirdCasterSubclass(normClass, subclass);
  if (third) {
    if (lvl < 3) return null;
    // Arcane Tricksters also know Mage Hand
    return (third === 'Arcane Trickster' ? 3 : 2) + (lvl >= 10 ? 1 : 0);
  }
  const table = CANTRIPS_KNOWN_TABLE[normClass];
  return Array.isArray(table) ? table[lvl - 1] : null;
}

/**
 * Resolves effective maximum prepared spells and per-class breakdown for a character.
 */
export function getEffectiveMaxPreparedInfo(character) {
  if (!character) return { total: null, breakdown: [], isCustom: false, hasPreparedCaster: false };

  const classes = getCharacterClasses(character);
  const ruleset = character.ruleset;
  // Characters without a sheet (legacy) fall back to a +3 modifier
  const abilities = character.sheet?.abilities
    ? getEffectiveAbilities(character.sheet.abilities, character.sheet.feats || [])
    : null;
  const limits = classes.map((c) => {
    const ability = PREPARED_ABILITY[c.className] || 'cha';
    const mod = abilities ? getAbilityModifier(abilities[ability]) : 3;
    return { c, ability, mod, limit: calculateDefaultMaxPrepared(c.className, c.level, mod, { ruleset, subclass: c.subclass }) };
  });
  const hasPreparedCaster = limits.some((l) => l.limit !== null);

  if (typeof character.customMaxPrepared === 'number') {
    return {
      total: character.customMaxPrepared,
      breakdown: [],
      isCustom: true,
      hasPreparedCaster,
    };
  }

  const breakdown = [];
  let total = 0;

  for (const { c, ability, mod, limit } of limits) {
    if (limit === null) continue;
    total += limit;
    const fromTable = is2024(ruleset);
    const halfLevel = c.className === 'Paladin' || c.className === 'Artificer';
    const modText = mod < 0 ? `- ${Math.abs(mod)}` : `+ ${mod}`;
    breakdown.push({
      className: c.className,
      level: c.level,
      amount: limit,
      formula: fromTable
        ? `${c.className}: Level ${c.level} (class table)`
        : `${c.className}: ${halfLevel ? 'Half ' : ''}Level ${halfLevel ? Math.floor(c.level / 2) : c.level} ${modText} ${ability.toUpperCase()}`,
    });
  }

  return {
    total: hasPreparedCaster ? total : null,
    breakdown,
    isCustom: false,
    hasPreparedCaster,
  };
}

/**
 * Resolves effective maximum known spells and per-class breakdown for a character.
 */
export function getEffectiveMaxKnownInfo(character) {
  if (!character) return { total: null, breakdown: [], isCustom: false, hasKnownCaster: false };

  const classes = getCharacterClasses(character);
  const ruleset = character.ruleset;
  const limits = classes.map((c) => ({ c, limit: calculateDefaultMaxKnown(c.className, c.level, { ruleset, subclass: c.subclass }) }));
  const hasKnownCaster = limits.some((l) => l.limit !== null);

  if (typeof character.customMaxKnown === 'number') {
    return {
      total: character.customMaxKnown,
      breakdown: [],
      isCustom: true,
      hasKnownCaster,
    };
  }

  const breakdown = [];
  let total = 0;

  for (const { c, limit } of limits) {
    if (limit === null) continue;
    total += limit;
    breakdown.push({
      className: c.className,
      level: c.level,
      amount: limit,
      formula: `${c.className}: Level ${c.level}`,
    });
  }

  return {
    total: hasKnownCaster ? total : null,
    breakdown,
    isCustom: false,
    hasKnownCaster,
  };
}

/**
 * Resolves effective maximum cantrips and per-class breakdown for a character.
 */
export function getEffectiveMaxCantripsInfo(character) {
  if (!character) return { total: null, breakdown: [], isCustom: false, hasCantripCaster: false };

  const classes = getCharacterClasses(character);
  const limits = classes.map((c) => ({ c, limit: calculateDefaultMaxCantrips(c.className, c.level, { subclass: c.subclass }) }));
  const hasCantripCaster = limits.some((l) => l.limit !== null);

  if (typeof character.customMaxCantrips === 'number') {
    return {
      total: character.customMaxCantrips,
      breakdown: [],
      isCustom: true,
      hasCantripCaster,
    };
  }

  const breakdown = [];
  let total = 0;

  for (const { c, limit } of limits) {
    if (limit === null) continue;
    total += limit;
    breakdown.push({
      className: c.className,
      level: c.level,
      amount: limit,
      formula: `${c.className}: Level ${c.level}`,
    });
  }

  return {
    total: hasCantripCaster ? total : null,
    breakdown,
    isCustom: false,
    hasCantripCaster,
  };
}

export function getEffectiveMaxPrepared(character) {
  const info = getEffectiveMaxPreparedInfo(character);
  return info.total;
}

/**
 * Resolves effective maximum shared slots by merging calculated defaults with user custom slot overrides.
 */
export function getEffectiveMaxSlots(className, level, customSlots = {}, character = null) {
  let defaults = {};

  if (character) {
    const multi = calculateMulticlassSpellSlots(character);
    defaults = multi.sharedSlots;
  } else {
    defaults = calculateDefaultSlots(className, level);
  }

  const result = { ...defaults };

  for (const [lvlKey, maxVal] of Object.entries(customSlots || {})) {
    const numLevel = Number(lvlKey);
    const numMax = Number(maxVal);
    if (numMax > 0) {
      result[numLevel] = numMax;
    } else if (numMax === 0) {
      delete result[numLevel];
    }
  }

  return result;
}

/**
 * Returns the maximum castable spell slot level (1-9) for a character based on
 * shared spell slots, pact slots, and custom overrides. Returns 0 if character has no slots.
 */
export function getMaxCastableSlotLevel(character) {
  if (!character) return 0;
  const shared = getEffectiveMaxSlots(
    character.className,
    character.level,
    character.customSlots,
    character
  );
  const multi = calculateMulticlassSpellSlots(character);
  const pact = multi.pactSlots || {};

  let maxLevel = 0;
  for (const [lvl, max] of Object.entries(shared)) {
    if (Number(max) > 0) maxLevel = Math.max(maxLevel, Number(lvl));
  }
  for (const [lvl, max] of Object.entries(pact)) {
    if (Number(max) > 0) maxLevel = Math.max(maxLevel, Number(lvl));
  }
  return maxLevel;
}

/**
 * Picks the slot a Cast should spend: the lowest free slot level that fits the spell, from
 * shared slots or Pact Magic. On a tie the Pact slot goes first (it returns on a Short Rest).
 * Returns { type: 'shared' | 'pact', level } or null when nothing is free.
 */
export function pickSlotForCast(character, spellLevel) {
  if (!character) return null;
  const minLevel = Math.max(1, Number(spellLevel) || 1);
  const shared = getEffectiveMaxSlots(character.className, character.level, character.customSlots, character);
  const pact = calculateMulticlassSpellSlots(character).pactSlots || {};
  const pactLevel = Number(Object.keys(pact)[0]) || 0;
  const pactFree = pactLevel > 0 && (Number(character.pactSlotsUsed) || 0) < (Number(pact[pactLevel]) || 0);

  for (let lvl = minLevel; lvl <= 9; lvl += 1) {
    if (pactFree && pactLevel === lvl) return { type: 'pact', level: lvl };
    if ((Number(character.slotsUsed?.[lvl]) || 0) < (Number(shared[lvl]) || 0)) return { type: 'shared', level: lvl };
  }
  return null;
}
