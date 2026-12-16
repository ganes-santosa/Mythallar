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
 *
 * A feature the table does not list falls back to its own text (`detectUsesFromText`), so a new
 * book's subclasses get a suggested counter without a line here. The table wins when both apply.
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

function computeMax(spec, { classLevel, abilityMods = {}, classTable, proficiencyBonus }) {
  if (spec.column) {
    const fromTable = tableValue(classTable, spec.column, classLevel);
    if (fromTable !== null) return fromTable;
  }
  if (spec.steps) return byLevel(spec.steps, classLevel) ?? 0;
  if (spec.classLevel) return classLevel + (spec.plus || 0);
  if (spec.perLevel) return spec.perLevel * classLevel;
  if (spec.ability) return Math.max(1, (Number(abilityMods[spec.ability]) || 0) + (spec.plus || 0)) * (spec.times || 1);
  if (spec.proficiency) return Math.max(2, Number(proficiencyBonus) || 2 + Math.floor((classLevel - 1) / 4));
  return spec.fixed ?? 1;
}

const ABILITY_KEYS = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' };
const COUNT_WORDS = { twice: 2, 'three times': 3, 'four times': 4 };
const REST_RE = /(?:until|when|after) you finish a (short or long|short|long) rest|you must finish a (short or long|short|long) rest before/i;
const ONCE_RES = [
  /once you (?:use|do so|cast)[^.]*(?:until you finish a|you must finish a)/i,
  /you (?:can't|cannot) (?:use|do so|cast)[^.]{0,60} again until you finish a/i,
  /once[^.]{0,80}you (?:can't|cannot) [^.]{0,60}again until you finish a/i,
  /can use (?:this|it)[^.]{0,40} once[^.]*until you finish a/i,
  /you must finish a (?:short or long|short|long) rest before you can (?:do so|use|cast)[^.]{0,40} again/i,
  /you regain the ability to (?:cast|use|do)[^.]{0,40} when you finish a/i,
];

/**
 * Uses and reset read from a feature's own rules text, as `{ resetOn, max }` in the shape of a
 * table rule, or null when the text does not describe counted uses that come back on a rest.
 * Reads the common wordings only: "a number of times equal to your Wisdom modifier / Proficiency
 * Bonus ... regain all expended uses when you finish a Long Rest", "twice ... regain all expended
 * uses", and "once you use this feature, you can't use it again until you finish a ... Rest".
 */
export function detectUsesFromText(description) {
  const text = String(description || '').replace(/\s+/g, ' ');
  const rest = text.match(REST_RE);
  if (!rest) return null;
  const resetOn = /short/i.test(rest[1] || rest[2]) ? 'SR' : 'LR';

  const regainsAll = /regain all (?:expended )?uses/i.test(text);
  const ability = text.match(/number of times equal to your (strength|dexterity|constitution|intelligence|wisdom|charisma) modifier/i);
  const count = text.match(/can (?:use|do so)[^.]{0,40}\b(twice|three times|four times)\b/i);
  let max = null;
  if (regainsAll && ability) max = { ability: ABILITY_KEYS[ability[1].toLowerCase()] };
  else if (regainsAll && /number of times equal to your proficiency bonus/i.test(text)) max = { proficiency: true };
  else if (regainsAll && count) max = { fixed: COUNT_WORDS[count[1].toLowerCase()] };
  else if (ONCE_RES.some((re) => re.test(text))) max = { fixed: 1 };
  return max ? { resetOn, max } : null;
}

/**
 * Uses and reset for a limited-use class feature at a class level, or null when the
 * feature has no counted uses. The table decides; a feature it does not list is read from
 * `description` when one is given. `proficiencyBonus` is the character's (it follows total level).
 */
export function getFeatureResource(
  featureName,
  { className, classLevel = 1, ruleset = '2024', abilityMods = {}, classTable, description, proficiencyBonus } = {}
) {
  const classRules = RULES[String(className || '').trim().toLowerCase()];
  const rule =
    classRules?.[baseFeatureName(featureName).toLowerCase()]?.[ruleset === '2014' ? 2014 : 2024] ||
    (description ? detectUsesFromText(description) : null);
  if (!rule) return null;

  const level = Math.max(1, Number(classLevel) || 1);
  const max = computeMax(rule.max, { classLevel: level, abilityMods, classTable, proficiencyBonus });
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
