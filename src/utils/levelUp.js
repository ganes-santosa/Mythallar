/**
 * Level-up engine: works out everything one level adds to a character and applies it,
 * so the Level Up modal can show a review before anything is saved.
 *
 * The app suggests, the player confirms: HP, features and resource uses follow the rules;
 * choices (ASI or feat, spells, ...) stay as checklist items.
 */

import { getAbilityModifier, getClassHitDie, getEffectiveAbilities } from './dndCalculations';
import { baseFeatureName, getFeatureResource } from './featureResources';
import { getLevelUpChecklist, getSubclassLevel } from './levelUpRules';
import { calculateMulticlassSpellSlots, getCharacterClasses } from './spellSlots';
import { normalizeHitDice } from './storage';

const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const SUBCLASS_CHOICE_NAMES = [
  'primal path',
  'bard college',
  'divine domain',
  'druid circle',
  'martial archetype',
  'monastic tradition',
  'sacred oath',
  'ranger archetype',
  'roguish archetype',
  'sorcerous origin',
  'otherworldly patron',
  'arcane tradition',
  'artificer specialist',
  'path',
];

/** Fixed hit point gain for a level: half the die plus one, plus CON (minimum 1). */
export function averageHpGain(hitDie, conMod = 0) {
  const sides = typeof hitDie === 'string' ? parseInt(hitDie.replace(/\D/g, ''), 10) || 8 : Number(hitDie) || 8;
  return Math.max(1, Math.floor(sides / 2) + 1 + (Number(conMod) || 0));
}

/** Class table rows that are choices or pointers, not features of their own. */
export function isPlaceholderFeature(name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return true;
  if (n === 'ability score improvement' || n === 'epic boon' || n === 'spellcasting' || n === 'pact magic') return true;
  if (n === 'subclass feature' || / subclass$/.test(n)) return true;
  if (n.startsWith('optional rule:') || /\(cost:/.test(n)) return true;
  const withoutFeature = n.replace(/ feature$/, '');
  return SUBCLASS_CHOICE_NAMES.includes(withoutFeature);
}

/** Key that matches a feature with its later upgrades ("Wild Shape Improvement", "Metamagic (2)"). */
function featureKey(name) {
  return baseFeatureName(name)
    .replace(/\s+improvements?$/i, '')
    .trim()
    .toLowerCase();
}

function abilityModsOf(sheet = {}) {
  const abilities = getEffectiveAbilities(sheet.abilities || {}, sheet.feats || []);
  const mods = {};
  for (const key of ABILITIES) mods[key] = getAbilityModifier(abilities[key]);
  return mods;
}

function slotSummary(character) {
  const { sharedSlots = {}, pactSlots = {} } = calculateMulticlassSpellSlots(character) || {};
  return { shared: { ...sharedSlots }, pact: { ...pactSlots } };
}

function newResourceId(index) {
  return `res_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${index}`;
}

/** Fields restored by Undo Level Up. Everything else (feats, items, spells) is kept. */
function takeUndoSnapshot(character, label) {
  const sheet = character.sheet || {};
  return {
    label,
    className: character.className,
    level: character.level,
    classes: character.classes,
    levelUpChecklist: character.levelUpChecklist,
    sheet: {
      vitals: sheet.vitals,
      trackedResources: sheet.trackedResources,
      identity: sheet.identity,
      notes: sheet.notes,
    },
  };
}

/**
 * Works out one level up.
 *
 * @param {object} input
 * @param {object} input.character   the character before the level up
 * @param {object} [input.classRecord] class entry from classes.json (features, table, subclasses)
 * @param {string} input.className   class gaining the level (existing or a new multiclass)
 * @param {string} [input.subclass]  subclass chosen in the modal, if any
 * @param {number} [input.hpGain]    hit points gained (defaults to the fixed average)
 * @returns {{ next: object, summary: object }}
 */
export function planLevelUp({ character, classRecord = null, className, subclass = '', hpGain }) {
  const ruleset = character?.ruleset || '2024';
  const sheet = character?.sheet || {};
  const classes = getCharacterClasses(character);
  const classIdx = classes.findIndex((c) => c.className === className);
  const oldClassLevel = classIdx >= 0 ? classes[classIdx].level : 0;
  const newClassLevel = oldClassLevel + 1;
  const oldSubclass = classIdx >= 0 ? classes[classIdx].subclass || '' : '';
  const finalSubclass = String(subclass || '').trim() || oldSubclass;

  const nextClasses =
    classIdx >= 0
      ? classes.map((c, i) => (i === classIdx ? { ...c, level: newClassLevel, ...(finalSubclass ? { subclass: finalSubclass } : {}) } : c))
      : [...classes, { className, level: 1, ...(finalSubclass ? { subclass: finalSubclass } : {}) }];
  const totalLevel = nextClasses.reduce((sum, c) => sum + c.level, 0);

  const abilityMods = abilityModsOf(sheet);
  const hitDie = classRecord?.hitDie || getClassHitDie(className);
  const gain = Number.isFinite(Number(hpGain)) && hpGain !== '' && hpGain !== null
    ? Math.max(1, Math.round(Number(hpGain)))
    : averageHpGain(hitDie, abilityMods.con);

  const resourceOpts = (level) => ({
    className,
    classLevel: level,
    ruleset,
    abilityMods,
    classTable: classRecord?.table,
  });

  // 1. Existing resources whose uses follow the rules
  const resourceChanges = [];
  let resources = (Array.isArray(sheet.trackedResources) ? sheet.trackedResources : []).map((r) => {
    if (!r?.tracked || oldClassLevel === 0) return r;
    const before = getFeatureResource(r.name, resourceOpts(oldClassLevel));
    const after = getFeatureResource(r.name, resourceOpts(newClassLevel));
    if (!before || !after) return r;
    const oldMax = Number(r.max) || 0;
    const follows = r.autoMax || oldMax === before.max;
    if (!follows) return r;
    const updated = { ...r };
    if (after.max !== oldMax) {
      const spent = Math.max(0, oldMax - (Number(r.current) || 0));
      updated.max = after.max;
      updated.current = Math.max(0, after.max - spent);
      resourceChanges.push({ name: r.name, from: oldMax, to: after.max });
    }
    if (after.resetOn && after.resetOn !== r.resetOn && (r.autoMax || r.resetOn === before.resetOn)) {
      updated.resetOn = after.resetOn;
    }
    return updated;
  });

  // 2. New class and subclass features
  const gained = [];
  for (const f of classRecord?.features || []) {
    if (Number(f.level) === newClassLevel && !isPlaceholderFeature(f.name)) gained.push(f);
  }
  const subclassRecord = finalSubclass
    ? (classRecord?.subclasses || []).find((s) => s.name === finalSubclass || s.shortName === finalSubclass)
    : null;
  if (subclassRecord) {
    const newlyChosen = finalSubclass !== oldSubclass;
    const introNames = new Set([subclassRecord.name, subclassRecord.shortName].filter(Boolean).map((n) => n.toLowerCase()));
    for (const f of subclassRecord.features || []) {
      const lvl = Number(f.level);
      const due = newlyChosen ? lvl <= newClassLevel : lvl === newClassLevel;
      if (due && !introNames.has(String(f.name).toLowerCase()) && !isPlaceholderFeature(f.name)) gained.push(f);
    }
  }

  const newFeatures = [];
  const upgradedFeatures = [];
  for (const f of gained) {
    const name = String(f.name || '').trim();
    const description = String(f.description || '').trim();
    const key = featureKey(name);
    const existingIdx = resources.findIndex((r) => featureKey(r?.name) === key);
    if (existingIdx >= 0) {
      const existing = resources[existingIdx];
      const addition = `Level ${newClassLevel}: ${description}`;
      resources = resources.map((r, i) =>
        i === existingIdx ? { ...r, note: existing.note ? `${existing.note}\n\n${addition}` : addition } : r
      );
      upgradedFeatures.push({ name: existing.name, level: Number(f.level), description });
      continue;
    }
    const uses = getFeatureResource(name, resourceOpts(newClassLevel));
    const entry = {
      id: newResourceId(resources.length),
      name,
      ...(uses && uses.max > 0
        ? { tracked: true, max: uses.max, current: uses.max, resetOn: uses.resetOn || 'LR', autoMax: true }
        : { tracked: false }),
      note: description,
      color: 'none',
    };
    resources = [...resources, entry];
    newFeatures.push({ name, level: Number(f.level), description, tracked: entry.tracked, max: entry.max, resetOn: entry.resetOn });
  }

  // 3. Checklist: HP is done here, the subclass too when picked; the rest are choices
  const checklist = { ...(character.levelUpChecklist || {}) };
  const hpTaskId = `hp-${className}-${newClassLevel}`;
  checklist[hpTaskId] = true;
  const subclassTaskId = `subclass-${className}-${getSubclassLevel(className, ruleset)}`;
  if (String(subclass || '').trim()) checklist[subclassTaskId] = true;
  const choices = getLevelUpChecklist({
    className,
    classLevel: newClassLevel,
    totalLevel,
    conMod: abilityMods.con,
    ruleset,
  }).filter((t) => t.type === 'action' && !checklist[t.id]);

  // 4. Vitals
  const vitals = sheet.vitals || {};
  const hpFrom = Number(vitals.hpMax) || 0;
  const nextCharacterBase = {
    ...character,
    className: nextClasses[0].className,
    level: totalLevel,
    classes: nextClasses,
  };
  const hitDice = normalizeHitDice(vitals, nextCharacterBase);
  const dieKey = typeof hitDie === 'number' ? `d${hitDie}` : String(hitDie);
  const pool = hitDice.pools?.[dieKey];
  if (pool && pool.current < pool.max) {
    pool.current += 1;
    hitDice.current = Math.min(hitDice.max, hitDice.current + 1);
  }

  const identity = { ...(sheet.identity || {}) };
  if ((classIdx === 0 || classes.length === 1) && classIdx >= 0 && finalSubclass) identity.subclass = finalSubclass;

  const next = {
    ...nextCharacterBase,
    levelUpChecklist: checklist,
    levelUpUndo: takeUndoSnapshot(character, `${className} ${newClassLevel}`),
    sheet: {
      ...sheet,
      identity,
      vitals: {
        ...vitals,
        hpMax: hpFrom + gain,
        hpCurrent: (Number(vitals.hpCurrent) || 0) + gain,
        hitDice,
      },
      trackedResources: resources,
    },
  };

  const summary = {
    className,
    fromLevel: oldClassLevel,
    toLevel: newClassLevel,
    totalLevel,
    subclass: finalSubclass,
    hp: { gain, from: hpFrom, to: hpFrom + gain },
    newFeatures,
    upgradedFeatures,
    resourceChanges,
    choices,
    slots: { before: slotSummary(character), after: slotSummary(next) },
  };

  return { next, summary };
}

/** Restores the character as it was before its last level up (one level of undo). */
export function undoLevelUp(character) {
  const snap = character?.levelUpUndo;
  if (!snap) return character;
  const { levelUpUndo: _drop, ...rest } = character;
  return {
    ...rest,
    className: snap.className,
    level: snap.level,
    classes: snap.classes,
    levelUpChecklist: snap.levelUpChecklist,
    sheet: { ...(character.sheet || {}), ...snap.sheet },
  };
}
