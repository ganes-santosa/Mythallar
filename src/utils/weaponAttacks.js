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
  // Finesse lets any weapon, ranged ones like the Dart included, use the better of STR or DEX.
  if (hasProperty(weapon, 'finesse')) {
    const str = Number(effectiveAbilities.str) || 10;
    const dex = Number(effectiveAbilities.dex) || 10;
    return dex > str ? 'dex' : 'str';
  }
  if (weapon?.attackType === 'ranged') return 'dex';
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

// Fighting styles are feats in the 2024 rules. Matches "Dueling" or "Fighting Style: Dueling".
function hasFightingStyle(sheet, style) {
  const feats = Array.isArray(sheet.feats) ? sheet.feats : [];
  const wanted = style.toLowerCase();
  return feats.some((feat) => {
    const name = String((typeof feat === 'string' ? feat : feat?.name) || '').trim().toLowerCase();
    return name === wanted || name.endsWith(`: ${wanted}`);
  });
}

const STYLE_BONUS = 2;
const DUELING_NOTE = 'Dueling (no other weapon in hand)';

const signed = (value, isFirst) => {
  if (isFirst) return value < 0 ? `-${Math.abs(value)}` : `+${value}`;
  return value < 0 ? ` - ${Math.abs(value)}` : ` + ${value}`;
};

const shownParts = (parts) => parts.filter((part) => part.always || part.value !== 0);

/**
 * "1d8 + 3 STR + 2 Dueling": the dice, then every bonus with its source.
 * The ability modifier always shows, even at +0, so it's clear it was counted.
 */
function describeRoll(base, parts) {
  return shownParts(parts).reduce((text, part) => `${text}${signed(part.value, false)} ${part.label}`, base);
}

/**
 * "+1 DEX + 2 Proficiency + 2 Archery": what goes into an attack roll.
 */
function describeBonus(parts) {
  return shownParts(parts)
    .map((part, i) => `${signed(part.value, i === 0)} ${part.label}`)
    .join('');
}

const sumParts = (parts) => parts.reduce((total, part) => total + part.value, 0);

// Monk Martial Arts die by Monk level: [minimum level, die].
const MARTIAL_ARTS_DICE = {
  2024: [[17, '1d12'], [11, '1d10'], [5, '1d8'], [1, '1d6']],
  2014: [[17, '1d10'], [11, '1d8'], [5, '1d6'], [1, '1d4']],
};

const monkLevelOf = (classes = []) =>
  (Array.isArray(classes) ? classes : [])
    .filter((c) => String(c?.className || '').trim().toLowerCase() === 'monk')
    .reduce((total, c) => total + (Number(c.level) || 0), 0);

const martialArtsDie = (monkLevel, ruleset) =>
  monkLevel > 0 ? MARTIAL_ARTS_DICE[ruleset === '2014' ? 2014 : 2024].find(([minLevel]) => monkLevel >= minLevel)[1] : null;

// Average of "XdY" dice, to tell which die is better. Anything else counts as 0.
const diceAverage = (dice) => {
  const m = String(dice || '').trim().match(/^(\d+)d(\d+)$/i);
  return m ? (Number(m[1]) * (Number(m[2]) + 1)) / 2 : 0;
};

/**
 * Monk weapons. 2024: Simple Melee weapons and Martial Melee weapons with Light.
 * 2014: shortswords and Simple Melee weapons that are not Two-Handed or Heavy.
 */
export function isMonkWeapon(weapon, ruleset) {
  if (!weapon || weapon.attackType === 'ranged') return false;
  const simple = (weapon.category || 'simple') === 'simple';
  if (ruleset === '2014') {
    const kind = String(weapon.kind || weapon.baseItem || '').trim().toLowerCase();
    if (kind === 'shortsword') return true;
    return simple && !hasProperty(weapon, 'two-handed') && !hasProperty(weapon, 'heavy');
  }
  return simple || hasProperty(weapon, 'light');
}

/**
 * Computes the Weapons table values for an inventory item with a weapon block.
 * Fighting style feats count: Archery (+2 to hit, ranged weapons), Dueling (+2 damage,
 * one-handed melee) and Thrown Weapon Fighting (+2 damage when thrown).
 * Monks (pass `classes`) use the better of STR or DEX with Monk weapons, and their
 * Martial Arts die when it beats the weapon's.
 */
export function computeWeaponAttack(item, sheet = {}, totalLevel = 1, { classes = [], ruleset = sheet.ruleset } = {}) {
  const weapon = item?.weapon;
  if (!weapon || typeof weapon !== 'object') return null;

  const abilities = getEffectiveAbilities(sheet.abilities || {}, sheet.feats || []);
  const pb = getProficiencyBonus(totalLevel);
  const magicBonus = Number(weapon.magicBonus) || 0;
  const miscToHit = Number(weapon.miscToHit) || 0;
  const miscDamage = Number(weapon.miscDamage) || 0;
  const { proficient, source: proficiencySource } = resolveWeaponProficiency(weapon, sheet);

  const saveAbility = weapon.save?.ability && ABILITY_IDS.includes(weapon.save.ability) ? weapon.save.ability : null;
  const monkDie = !saveAbility && isMonkWeapon(weapon, ruleset) ? martialArtsDie(monkLevelOf(classes), ruleset) : null;
  const handSetAbility = weapon.ability && ABILITY_IDS.includes(weapon.ability);
  let ability = saveAbility || resolveAttackAbility(weapon, abilities);
  // Martial Arts: DEX instead of STR with Monk weapons, when it is better
  if (monkDie && !handSetAbility && (Number(abilities.dex) || 10) > (Number(abilities.str) || 10)) ability = 'dex';
  const mod = getAbilityModifier(abilities[ability]);
  // The Martial Arts die replaces the weapon's die when it is the better roll
  const withMonkDie = (dice) =>
    monkDie && dice && diceAverage(monkDie) > diceAverage(dice) ? { dice: monkDie, label: `${monkDie} Martial Arts` } : { dice, label: dice };
  const mainDie = withMonkDie(weapon.damage);
  const versatileDie = withMonkDie(weapon.versatileDamage);
  const abilityLabel = ability.toUpperCase();

  const isRanged = weapon.attackType === 'ranged';
  const isThrown = hasProperty(weapon, 'thrown');
  const archery = !saveAbility && isRanged && hasFightingStyle(sheet, 'archery') ? STYLE_BONUS : 0;
  const dueling = !isRanged && !hasProperty(weapon, 'two-handed') && hasFightingStyle(sheet, 'dueling') ? STYLE_BONUS : 0;
  const thrownStyle = isThrown && hasFightingStyle(sheet, 'thrown weapon fighting') ? STYLE_BONUS : 0;

  // Save-based attacks (Net, Alchemist's Fire) don't add the ability modifier to damage.
  const sharedDamage = [
    ...(saveAbility ? [] : [{ label: abilityLabel, value: mod, always: true }]),
    { label: 'Magic', value: magicBonus },
    { label: 'Misc', value: miscDamage },
  ];
  const duelingPart = { label: DUELING_NOTE, value: dueling };
  const thrownPart = { label: 'Thrown Weapon Fighting', value: thrownStyle };

  // The row's main attack. A ranged weapon with Thrown (Dart) is always thrown.
  const mainParts = isRanged ? [...sharedDamage, thrownPart] : [...sharedDamage, duelingPart];
  // Versatile in two hands loses Dueling. A thrown melee weapon is still one melee weapon in one
  // hand, so it keeps Dueling and adds the thrown style.
  const versatileParts = sharedDamage;
  const thrownParts = [...sharedDamage, duelingPart, thrownPart];

  const damage = formatDamage(mainDie.dice, sumParts(mainParts));
  const thrown = !isRanged && isThrown && weapon.damage ? formatDamage(mainDie.dice, sumParts(thrownParts)) : null;
  // Only when throwing changes the number
  const showThrown = Boolean(thrown) && thrown !== damage;

  const toHitParts = [
    { label: abilityLabel, value: mod, always: true },
    { label: 'Proficiency', value: proficient ? pb : 0 },
    { label: 'Magic', value: magicBonus },
    { label: 'Misc', value: miscToHit },
    { label: 'Archery', value: archery },
  ];

  return {
    toHit: saveAbility ? null : sumParts(toHitParts),
    toHitNote: saveAbility ? null : describeBonus(toHitParts),
    saveDc: saveAbility ? 8 + mod + pb : null,
    damage,
    damageNote: weapon.damage ? describeRoll(mainDie.label, mainParts) : null,
    versatileDamage: weapon.versatileDamage ? formatDamage(versatileDie.dice, sumParts(versatileParts)) : null,
    versatileNote: weapon.versatileDamage ? describeRoll(versatileDie.label, versatileParts) : null,
    thrownDamage: showThrown ? thrown : null,
    thrownNote: showThrown ? describeRoll(mainDie.label, thrownParts) : null,
    damageType: weapon.damageType || null,
    range: formatWeaponRange(weapon),
    ability,
    proficient,
    proficiencySource,
  };
}

/**
 * Unarmed Strike: STR + PB to hit, 1 + STR modifier bludgeoning damage.
 * Monks (Martial Arts) roll their Martial Arts die instead and use the better of STR or DEX.
 * Tavern Brawler rolls 1d4; Unarmed Fighting 1d8 with empty hands (1d6 otherwise). The best die wins.
 */
export function computeUnarmedStrike(sheet = {}, totalLevel = 1, { classes = [], ruleset = sheet.ruleset } = {}) {
  const abilities = getEffectiveAbilities(sheet.abilities || {}, sheet.feats || []);
  const pb = getProficiencyBonus(totalLevel);
  const monkLevel = monkLevelOf(classes);
  const strMod = getAbilityModifier(abilities.str);
  const dexMod = getAbilityModifier(abilities.dex);
  const ability = monkLevel > 0 && dexMod > strMod ? 'dex' : 'str';
  const mod = ability === 'dex' ? dexMod : strMod;
  const abilityParts = [{ label: ability.toUpperCase(), value: mod, always: true }];

  const dieSources = [
    monkLevel > 0 && { die: martialArtsDie(monkLevel, ruleset), label: 'Martial Arts' },
    hasFightingStyle(sheet, 'unarmed fighting') && { die: '1d8', label: 'Unarmed Fighting', armedDie: '1d6' },
    hasFightingStyle(sheet, 'tavern brawler') && { die: '1d4', label: 'Tavern Brawler' },
  ].filter(Boolean);
  // First entry wins a tie, so a Monk's own die is named before a feat's
  const best = dieSources.reduce((top, s) => (!top || diceAverage(s.die) > diceAverage(top.die) ? s : top), null);

  let damage;
  let damageNote;
  let altDamage;
  if (best) {
    damage = formatDamage(best.die, mod);
    damageNote = describeRoll(`${best.die} ${best.label}`, abilityParts);
    if (best.armedDie) altDamage = { text: formatDamage(best.armedDie, mod), label: 'Holding a Weapon or Shield' };
  } else {
    damage = String(Math.max(0, 1 + mod));
    damageNote = describeRoll('1', abilityParts);
  }

  return {
    toHit: mod + pb,
    toHitNote: describeBonus([...abilityParts, { label: 'Proficiency', value: pb }]),
    saveDc: null,
    damage,
    damageNote,
    ...(altDamage ? { altDamage } : {}),
    versatileDamage: null,
    thrownDamage: null,
    damageType: 'bludgeoning',
    range: { primary: '5 ft.', secondary: 'Reach' },
    ability,
    proficient: true,
  };
}

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

export const getPropertyLabel = (id) => WEAPON_PROPERTIES.find((p) => p.id === id)?.label || titleCase(id);
export const getDamageTypeLabel = (id) => DAMAGE_TYPES.find((d) => d.id === id)?.label || titleCase(id);
export const getMasteryLabel = (id) => findStandardMastery(id)?.name || titleCase(id);

/**
 * Weapon stats as tag chips: `{ label, title? }`, e.g. `Martial Melee`, `1d8 Piercing`, `Finesse`, `Mastery: Vex`.
 * The mastery tag's title carries the mastery rules text. `omitMastery` leaves it out
 * (a mastered weapon shows its rules in a section instead).
 */
export function getWeaponTags(weapon, { omitMastery = false } = {}) {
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
  if (weapon.mastery && !omitMastery) {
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

const MELEE_ONLY_MASTERY_CLASSES = ['barbarian'];

/**
 * Whether the rules let this character master an inventory weapon's kind (2024):
 * a Simple or Martial weapon they are proficient with, and melee only when
 * Barbarian is their one source of mastery. The UI treats this as advice, not a block.
 * 2014 characters (house rule) and characters with no mastery source are left alone.
 * @returns {{ eligible: boolean, reason: string|null }}
 */
export function getMasteryEligibility(item, sheet = {}, classes = [], ruleset = sheet.ruleset) {
  const ok = { eligible: true, reason: null };
  const weapon = item?.weapon;
  if (!weapon || ruleset === '2014') return ok;

  const sources = (Array.isArray(classes) ? classes : [])
    .map((c) => String(c?.className || '').trim().toLowerCase())
    .filter((name) => MASTERY_TABLE[name]);
  const hasFeat = (Array.isArray(sheet.feats) ? sheet.feats : []).some((feat) => isWeaponMasterFeat2024(feat, ruleset));
  if (sources.length === 0 && !hasFeat) return ok;

  const category = String(weapon.category || '').toLowerCase();
  if (category && category !== 'simple' && category !== 'martial') {
    return { eligible: false, reason: 'Only Simple or Martial weapons can be mastered' };
  }
  if (!resolveWeaponProficiency(weapon, sheet).proficient) {
    return { eligible: false, reason: 'Mastery needs proficiency with the weapon' };
  }
  const meleeOnly = !hasFeat && sources.every((name) => MELEE_ONLY_MASTERY_CLASSES.includes(name));
  if (meleeOnly && weapon.attackType === 'ranged') {
    return { eligible: false, reason: 'Barbarians master Simple or Martial Melee weapons' };
  }
  return ok;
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

/**
 * The weapon kind an item counts as for mastery: its kind, else its base item, else its name.
 */
export const weaponKindOf = (item) => item?.weapon?.kind || item?.weapon?.baseItem || item?.name;

/**
 * Whether an inventory weapon's kind is in the character's mastered kinds.
 */
export function isWeaponItemMastered(item, sheet = {}) {
  if (!item?.weapon) return false;
  return isKindMastered(weaponKindOf(item), sheet);
}

/**
 * The next `weaponMastery` after mastering or unmastering an inventory weapon's kind.
 */
export function toggleWeaponItemMastery(weaponMastery, item) {
  const kinds = Array.isArray(weaponMastery?.kinds) ? weaponMastery.kinds : [];
  const kind = weaponKindOf(item);
  const wanted = String(kind).trim().toLowerCase();
  const nextKinds = isKindMastered(kind, { weaponMastery })
    ? kinds.filter((k) => String(k).trim().toLowerCase() !== wanted)
    : [...kinds, kind];
  return { kinds: nextKinds, maxOverride: weaponMastery?.maxOverride ?? null };
}
