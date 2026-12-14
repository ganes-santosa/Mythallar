/**
 * Limited-use class features: how many uses they have and when they come back.
 *
 * 5etools gives every feature's text but no structured "uses / recharge" field, so this
 * table is kept by hand. Each rule gives `resetOn` (SR or LR, or level steps of them) and
 * where `max` comes from:
 * - `column`: a class table column (`classTable` from classes.json), with `steps` as fallback
 * - `steps`: [[minimum class level, uses], ...]
 * - `ability`: an ability modifier (minimum 1), plus `plus`, times `times`
 * - `perLevel`: uses per class level (Lay on Hands pool)
 * - `classLevel`: equal to the class level, plus `plus`
 * - `fixed`: a fixed number
 *
 * Features that regain one use on a Short Rest and all on a Long Rest count as LR with
 * `srRegain: 1` (see getShortRestRegain).
 */

const RAGES = [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]];
const BARDIC_RESET = [[1, 'LR'], [5, 'SR']];

const same = (rule) => ({ 2024: rule, 2014: rule });

const RULES = {
  barbarian: {
    rage: {
      2024: { resetOn: 'LR', srRegain: 1, max: { column: 'Rages', steps: RAGES } },
      2014: { resetOn: 'LR', max: { column: 'Rages', steps: RAGES } },
    },
    'persistent rage': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
  },
  bard: {
    'bardic inspiration': same({ resetOn: BARDIC_RESET, max: { ability: 'cha' } }),
  },
  cleric: {
    'channel divinity': {
      2024: { resetOn: 'LR', srRegain: 1, max: { column: 'Channel Divinity', steps: [[2, 2], [6, 3], [18, 4]] } },
      2014: { resetOn: 'SR', max: { steps: [[2, 1], [6, 2], [18, 3]] } },
    },
    'divine intervention': same({ resetOn: 'LR', max: { fixed: 1 } }),
    // War Domain
    'war priest': {
      2024: { resetOn: 'SR', max: { ability: 'wis' } },
      2014: { resetOn: 'LR', max: { ability: 'wis' } },
    },
  },
  druid: {
    'wild shape': {
      2024: { resetOn: 'LR', srRegain: 1, max: { column: 'Wild Shape', steps: [[2, 2], [6, 3], [17, 4]] } },
      2014: { resetOn: 'SR', max: { fixed: 2 } },
    },
    'wild resurgence': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
    // Circle of the Land
    'natural recovery': same({ resetOn: 'LR', max: { fixed: 1 } }),
  },
  fighter: {
    'second wind': {
      2024: { resetOn: 'LR', srRegain: 1, max: { column: 'Second Wind', steps: [[1, 2], [4, 3], [10, 4]] } },
      2014: { resetOn: 'SR', max: { fixed: 1 } },
    },
    'action surge': same({ resetOn: 'SR', max: { steps: [[2, 1], [17, 2]] } }),
    indomitable: same({ resetOn: 'LR', max: { steps: [[9, 1], [13, 2], [17, 3]] } }),
    // Battle Master: superiority dice
    'combat superiority': same({ resetOn: 'SR', max: { steps: [[3, 4], [7, 5], [15, 6]] } }),
  },
  monk: {
    "monk's focus": { 2024: { resetOn: 'SR', max: { column: 'Focus Points', classLevel: true } } },
    ki: { 2014: { resetOn: 'SR', max: { column: 'Ki Points', classLevel: true } } },
    'uncanny metabolism': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
  },
  paladin: {
    'lay on hands': same({ resetOn: 'LR', max: { perLevel: 5 } }),
    'channel divinity': {
      2024: { resetOn: 'LR', srRegain: 1, max: { column: 'Channel Divinity', steps: [[3, 2], [11, 3]] } },
      2014: { resetOn: 'SR', max: { fixed: 1 } },
    },
    'divine sense': { 2014: { resetOn: 'LR', max: { ability: 'cha', plus: 1 } } },
    'cleansing touch': { 2014: { resetOn: 'LR', max: { ability: 'cha' } } },
    "paladin's smite": { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
    'faithful steed': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
  },
  ranger: {
    'favored enemy': {
      2024: { resetOn: 'LR', max: { column: 'Favored Enemy', steps: [[1, 2], [5, 3], [9, 4], [13, 5], [17, 6]] } },
    },
    tireless: { 2024: { resetOn: 'LR', max: { ability: 'wis' } } },
    "nature's veil": { 2024: { resetOn: 'LR', max: { ability: 'wis' } } },
  },
  rogue: {
    'stroke of luck': same({ resetOn: 'SR', max: { fixed: 1 } }),
  },
  sorcerer: {
    'font of magic': same({ resetOn: 'LR', max: { column: 'Sorcery Points', classLevel: true } }),
    'innate sorcery': { 2024: { resetOn: 'LR', max: { fixed: 2 } } },
    'sorcerous restoration': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
    // Wild Magic
    'tides of chaos': same({ resetOn: 'LR', max: { fixed: 1 } }),
  },
  warlock: {
    'magical cunning': { 2024: { resetOn: 'LR', max: { fixed: 1 } } },
    // One casting of each arcanum spell
    'mystic arcanum': same({ resetOn: 'LR', max: { steps: [[11, 1], [13, 2], [15, 3], [17, 4]] } }),
    // Celestial: a pool of d6s
    'healing light': same({ resetOn: 'LR', max: { classLevel: true, plus: 1 } }),
  },
  wizard: {
    'arcane recovery': same({ resetOn: 'LR', max: { fixed: 1 } }),
    'signature spells': same({ resetOn: 'SR', max: { fixed: 2 } }),
  },
  artificer: {
    'flash of genius': same({ resetOn: 'LR', max: { ability: 'int' } }),
    'spell-storing item': same({ resetOn: 'LR', max: { ability: 'int', times: 2 } }),
  },
};

/**
 * A feature's name without an upgrade note: "Indomitable (two uses)" -> "Indomitable".
 */
export function baseFeatureName(name) {
  return String(name || '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

const byLevel = (steps, level) => {
  let value = null;
  for (const [minLevel, v] of steps) {
    if (level >= minLevel) value = v;
  }
  return value;
};

function tableValue(classTable, column, classLevel) {
  const col = Array.isArray(classTable?.columns) ? classTable.columns.indexOf(column) : -1;
  if (col < 0) return null;
  const parsed = parseInt(classTable.rows?.[classLevel - 1]?.[col], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeMax(spec, { classLevel, abilityMods = {}, classTable }) {
  if (spec.column) {
    const fromTable = tableValue(classTable, spec.column, classLevel);
    if (fromTable !== null) return fromTable;
  }
  if (spec.steps) return byLevel(spec.steps, classLevel) ?? 0;
  if (spec.classLevel) return classLevel + (spec.plus || 0);
  if (spec.perLevel) return spec.perLevel * classLevel;
  if (spec.ability) return Math.max(1, (Number(abilityMods[spec.ability]) || 0) + (spec.plus || 0)) * (spec.times || 1);
  return spec.fixed ?? 1;
}

/**
 * Uses and reset for a limited-use class feature at a class level, or null when the
 * feature has no counted uses (or isn't in the table).
 */
export function getFeatureResource(featureName, { className, classLevel = 1, ruleset = '2024', abilityMods = {}, classTable } = {}) {
  const classRules = RULES[String(className || '').trim().toLowerCase()];
  if (!classRules) return null;
  const rule = classRules[baseFeatureName(featureName).toLowerCase()]?.[ruleset === '2014' ? 2014 : 2024];
  if (!rule) return null;

  const level = Math.max(1, Number(classLevel) || 1);
  const max = computeMax(rule.max, { classLevel: level, abilityMods, classTable });
  const resetOn = Array.isArray(rule.resetOn) ? byLevel(rule.resetOn, level) : rule.resetOn;
  return { max, resetOn };
}

/**
 * Uses a Long Rest feature gets back on a Short Rest (2024 Rage, Second Wind, Channel Divinity,
 * Wild Shape: one use), or 0.
 */
export function getShortRestRegain(featureName, { className, ruleset = '2024' } = {}) {
  const classRules = RULES[String(className || '').trim().toLowerCase()];
  const rule = classRules?.[baseFeatureName(featureName).toLowerCase()]?.[ruleset === '2014' ? 2014 : 2024];
  return rule?.srRegain || 0;
}
