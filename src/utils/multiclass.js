/**
 * Multiclassing rules: the ability scores a class asks for (13 in the new class's
 * primary ability and in every class you already have, the same in both editions)
 * and the short list of proficiencies a class gives when it isn't your first.
 */
import { cleanArmor, cleanTool, cleanWeapon } from './characterGenerator';

// all: every score needs 13; any: one of them is enough
const REQUIREMENTS = {
  artificer: { all: ['int'] },
  barbarian: { all: ['str'] },
  bard: { all: ['cha'] },
  cleric: { all: ['wis'] },
  druid: { all: ['wis'] },
  fighter: { any: ['str', 'dex'] },
  monk: { all: ['dex', 'wis'] },
  paladin: { all: ['str', 'cha'] },
  ranger: { all: ['dex', 'wis'] },
  rogue: { all: ['dex'] },
  sorcerer: { all: ['cha'] },
  warlock: { all: ['cha'] },
  wizard: { all: ['int'] },
};

export const MULTICLASS_MIN_SCORE = 13;

const ruleFor = (className) => REQUIREMENTS[String(className || '').trim().toLowerCase()] || null;
const scoreOf = (abilities, key) => Number(abilities?.[key]) || 0;

/** "STR 13 and CHA 13", "STR 13 or DEX 13", or '' for a class with no known rule. */
export function getMulticlassRequirementText(className) {
  const rule = ruleFor(className);
  if (!rule) return '';
  const keys = rule.all || rule.any;
  return keys.map((k) => `${k.toUpperCase()} ${MULTICLASS_MIN_SCORE}`).join(rule.all ? ' and ' : ' or ');
}

/**
 * Checks the new class and every current class against the character's scores
 * (pass effective scores, feats included).
 * @returns {{ met: boolean, unmet: Array<{ className: string, needs: string, have: string }> }}
 */
export function checkMulticlassRequirements({ classes = [], newClassName, abilities = {} }) {
  const names = [newClassName, ...classes.map((c) => c?.className)].filter(Boolean);
  const unmet = [];
  for (const className of [...new Set(names)]) {
    const rule = ruleFor(className);
    if (!rule) continue;
    const keys = rule.all || rule.any;
    const short = keys.filter((k) => scoreOf(abilities, k) < MULTICLASS_MIN_SCORE);
    const failed = rule.all ? short.length > 0 : short.length === keys.length;
    if (!failed) continue;
    unmet.push({
      className,
      needs: getMulticlassRequirementText(className),
      have: short.map((k) => `${k.toUpperCase()} ${scoreOf(abilities, k)}`).join(', '),
    });
  }
  return { met: unmet.length === 0, unmet };
}

const cleanMulticlassTool = (raw) =>
  /musical instrument/i.test(String(raw || '')) ? 'Musical Instrument (Your Choice)' : cleanTool(raw);

/**
 * What a class gives when it is added to an existing character, in the sheet's wording.
 * Reads `classRecord.multiclass` (from classes.json).
 */
export function getMulticlassProficiencies(classRecord) {
  const data = classRecord?.multiclass || {};
  const list = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);
  const skills = data.skills && Number(data.skills.count) > 0
    ? { count: Number(data.skills.count), from: Array.isArray(data.skills.from) ? data.skills.from : null }
    : null;
  return {
    armor: list(data.armor).map(cleanArmor),
    weapons: list(data.weapons).map(cleanWeapon),
    tools: list(data.tools).map(cleanMulticlassTool),
    skills,
  };
}
