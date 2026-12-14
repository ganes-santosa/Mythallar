/**
 * Weapon attack, damage and weapon mastery calculations (2024 rules).
 */
import { getAbilityModifier, getEffectiveAbilities, getProficiencyBonus } from './dndCalculations';
import { WEAPON_PROPERTIES, DAMAGE_TYPES } from './weaponCatalogue';
import { resolveWeaponProficiency } from './weaponProficiency';
import { findStandardMastery } from './weaponMasteries';

const ABILITY_IDS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

// [minimum class level, kinds mastered]
const MASTERY_TABLE = {
  fighter: [[1, 3], [4, 4], [10, 5], [16, 6]],
  barbarian: [[1, 2], [4, 3], [10, 4]],
  paladin: [[1, 2]],
  ranger: [[1, 2]],
  rogue: [[1, 2]],
};

const hasProperty = (weapon, id) => Array.isArray(weapon?.properties) && weapon.properties.includes(id);

/**
 * Picks the ability used for a weapon's attack and damage rolls.
 */
export function resolveAttackAbility(weapon, effectiveAbilities = {}) {
  if (weapon?.ability && ABILITY_IDS.includes(weapon.ability)) return weapon.ability;
  if (weapon?.attackType === 'ranged') return 'dex';
  if (hasProperty(weapon, 'finesse')) {
    const str = Number(effectiveAbilities.str) || 10;
    const dex = Number(effectiveAbilities.dex) || 10;
    return dex > str ? 'dex' : 'str';
  }
  return 'str';
}

/**
 * Whether the character adds their Proficiency Bonus to attacks with this weapon.
 */
export function isWeaponProficient(weapon, weaponProficiencies = []) {
  const weapons = Array.isArray(weaponProficiencies) ? weaponProficiencies : [];
  return resolveWeaponProficiency(weapon, { proficiencies: { weapons } }).proficient;
}

/**
 * Formats damage dice with a flat bonus: 1d8+3, 1d8, 1d8-1, or an em dash without dice.
 */
export function formatDamage(dice, bonus = 0) {
  if (!dice) return '—';
  const safeBonus = Number(bonus) || 0;
  if (safeBonus === 0) return dice;
  return safeBonus > 0 ? `${dice}+${safeBonus}` : `${dice}${safeBonus}`;
}

/**
 * Range column text: distances for ranged or thrown weapons, reach for melee.
 */
export function formatWeaponRange(weapon) {
  const range = weapon?.range;
  const usesRange = weapon?.attackType === 'ranged' || hasProperty(weapon, 'thrown');
  if (usesRange && range && Number(range.normal) > 0) {
    return {
      primary: String(range.normal),
      secondary: Number(range.long) > 0 ? `(${range.long})` : '',
    };
  }
  return { primary: hasProperty(weapon, 'reach') ? '10 ft.' : '5 ft.', secondary: 'Reach' };
}

/**
 * Computes the Weapons table values for an inventory item with a weapon block.
 */
export function computeWeaponAttack(item, sheet = {}, totalLevel = 1) {
  const weapon = item?.weapon;
  if (!weapon || typeof weapon !== 'object') return null;

  const abilities = getEffectiveAbilities(sheet.abilities || {}, sheet.feats || []);
  const pb = getProficiencyBonus(totalLevel);
  const magicBonus = Number(weapon.magicBonus) || 0;
  const miscToHit = Number(weapon.miscToHit) || 0;
  const miscDamage = Number(weapon.miscDamage) || 0;
  const { proficient, source: proficiencySource } = resolveWeaponProficiency(weapon, sheet);

  const saveAbility = weapon.save?.ability && ABILITY_IDS.includes(weapon.save.ability) ? weapon.save.ability : null;
  const ability = saveAbility || resolveAttackAbility(weapon, abilities);
  const mod = getAbilityModifier(abilities[ability]);

  // Save-based attacks (Net, Alchemist's Fire) don't add the ability modifier to damage.
  const damageBonus = (saveAbility ? 0 : mod) + magicBonus + miscDamage;

  return {
    toHit: saveAbility ? null : mod + (proficient ? pb : 0) + magicBonus + miscToHit,
    saveDc: saveAbility ? 8 + mod + pb : null,
    damage: formatDamage(weapon.damage, damageBonus),
    versatileDamage: weapon.versatileDamage ? formatDamage(weapon.versatileDamage, damageBonus) : null,
    damageType: weapon.damageType || null,
    range: formatWeaponRange(weapon),
    ability,
    proficient,
    proficiencySource,
  };
}

/**
 * Unarmed Strike (2024): STR + PB to hit, 1 + STR modifier bludgeoning damage.
 */
export function computeUnarmedStrike(sheet = {}, totalLevel = 1) {
  const abilities = getEffectiveAbilities(sheet.abilities || {}, sheet.feats || []);
  const mod = getAbilityModifier(abilities.str);
  return {
    toHit: mod + getProficiencyBonus(totalLevel),
    saveDc: null,
    damage: String(Math.max(0, 1 + mod)),
    versatileDamage: null,
    damageType: 'bludgeoning',
    range: { primary: '5 ft.', secondary: 'Reach' },
    ability: 'str',
    proficient: true,
  };
}

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

export const getPropertyLabel = (id) => WEAPON_PROPERTIES.find((p) => p.id === id)?.label || titleCase(id);
export const getDamageTypeLabel = (id) => DAMAGE_TYPES.find((d) => d.id === id)?.label || titleCase(id);
export const getMasteryLabel = (id) => findStandardMastery(id)?.name || titleCase(id);

/**
 * Weapon stats as tag chips: `{ label, title? }`, e.g. `Martial Melee`, `1d8 Piercing`, `Finesse`, `Mastery: Vex`.
 * The mastery tag's title carries the mastery rules text.
 */
export function getWeaponTags(weapon) {
  if (!weapon || typeof weapon !== 'object') return [];
  const tags = [{ label: `${titleCase(weapon.category || 'simple')} ${weapon.attackType === 'ranged' ? 'Ranged' : 'Melee'}` }];

  const magicBonus = Number(weapon.magicBonus) || 0;
  if (magicBonus > 0) tags.push({ label: `+${magicBonus}` });

  if (weapon.damage) {
    const dice = weapon.versatileDamage ? `${weapon.damage} / ${weapon.versatileDamage}` : weapon.damage;
    tags.push({ label: weapon.damageType ? `${dice} ${getDamageTypeLabel(weapon.damageType)}` : dice });
  }

  const usesRange = weapon.attackType === 'ranged' || hasProperty(weapon, 'thrown');
  if (usesRange && weapon.range && Number(weapon.range.normal) > 0) {
    tags.push({ label: `Range ${weapon.range.normal}${Number(weapon.range.long) > 0 ? `/${weapon.range.long}` : ''}` });
  }

  for (const id of Array.isArray(weapon.properties) ? weapon.properties : []) {
    tags.push({ label: getPropertyLabel(id) });
  }

  if (weapon.save?.ability) tags.push({ label: `${weapon.save.ability.toUpperCase()} Save` });
  if (weapon.mastery) {
    const rule = findStandardMastery(weapon.mastery);
    tags.push({
      label: `Mastery: ${getMasteryLabel(weapon.mastery)}`,
      title: rule ? `${rule.name}: ${rule.description}` : undefined,
    });
  }

  return tags;
}

/**
 * Number of weapon kinds the character can master from class features alone.
 */
export function getAutoMasteryMax(classes, ruleset) {
  if (ruleset === '2014' || !Array.isArray(classes)) return 0;
  let best = 0;
  for (const entry of classes) {
    const table = MASTERY_TABLE[String(entry?.className || '').trim().toLowerCase()];
    if (!table) continue;
    const level = Math.max(1, Number(entry.level) || 1);
    for (const [minLevel, count] of table) {
      if (level >= minLevel) best = Math.max(best, count);
    }
  }
  return best;
}

/**
 * Mastery max after the sheet's manual override. The ruleset is stored on the
 * character (character.ruleset); pass it, since older sheets have no sheet.ruleset.
 */
export function getMasteryMax(sheet = {}, classes = [], ruleset = sheet.ruleset) {
  const override = sheet.weaponMastery?.maxOverride;
  if (typeof override === 'number' && override >= 0) return override;
  return getAutoMasteryMaxForSheet(sheet, classes, ruleset);
}

// The 2024 Weapon Master feat grants one mastery; the 2014 (PHB) feat grants proficiencies only.
const isWeaponMasterFeat2024 = (feat, ruleset) => {
  if (!/^weapon master$/i.test(String(feat?.name || '').trim())) return false;
  if (feat.source) return feat.source === 'XPHB';
  return ruleset !== '2014';
};

/**
 * Automatic mastery count: class features plus the 2024 Weapon Master feat.
 */
export function getAutoMasteryMaxForSheet(sheet = {}, classes = [], ruleset = sheet.ruleset) {
  if (ruleset === '2014') return 0;
  const feats = Array.isArray(sheet.feats) ? sheet.feats : [];
  const featBonus = feats.filter((feat) => isWeaponMasterFeat2024(feat, ruleset)).length;
  return getAutoMasteryMax(classes, ruleset) + featBonus;
}

/**
 * Whether mastery UI applies. Always: 2024 characters can gain it from feats, and
 * 2014 characters may use it as a house rule, setting their max by hand (auto max is 0).
 * Kept as a function so callers have one place to change if this gets a setting.
 */
// eslint-disable-next-line no-unused-vars
export function canMasterWeapons(sheet = {}, classes = [], ruleset = sheet.ruleset) {
  return true;
}

/**
 * The character's ruleset, wherever it was stored.
 */
export const getCharacterRuleset = (character) => character?.ruleset || character?.sheet?.ruleset;

/**
 * Whether a weapon kind is in the character's mastered kinds.
 */
export function isKindMastered(kind, sheet = {}) {
  if (typeof kind !== 'string' || !kind.trim()) return false;
  const wanted = kind.trim().toLowerCase();
  const kinds = Array.isArray(sheet.weaponMastery?.kinds) ? sheet.weaponMastery.kinds : [];
  return kinds.some((k) => typeof k === 'string' && k.trim().toLowerCase() === wanted);
}
