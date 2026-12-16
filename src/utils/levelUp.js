/**
 * Level-up engine: works out everything one level adds to a character and applies it,
 * so the Level Up modal can show a review before anything is saved.
 *
 * The app suggests, the player confirms: HP, features and resource uses follow the rules;
 * choices (ASI or feat, spells, ...) stay as checklist items.
 */

import { getAbilityModifier, getClassHitDie, getEffectiveAbilities, getProficiencyBonus } from './dndCalculations';
import { baseFeatureName, getFeatureResource } from './featureResources';
import { getLevelUpChecklist, getSubclassLevel } from './levelUpRules';
import { calculateMulticlassSpellSlots, getCharacterClasses } from './spellSlots';
import { normalizeHitDice } from './storage';
import { applySkillPicks, getEligibleSkills, getSkillChoiceRule } from './skillChoices';
import { isOptionListFeature, resolveFeatureOptions } from './featureOptions';
import { mergeProficiencyEntries } from './weaponProficiency';
import { getMulticlassProficiencies } from './multiclass';
import { buildFeatureEntry } from './featureEntries';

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

/**
 * Extra HP per level from what the character already has: Tough (+2), Dwarven Toughness (+1).
 * Shown as the editable Misc Bonus in the Level Up modal.
 */
export function getHpMiscBonus(sheet = {}, className = '') {
  const has = (list, name) =>
    (Array.isArray(list) ? list : []).some((x) => baseFeatureName(x?.name).toLowerCase() === name);
  let bonus = 0;
  if (has(sheet.feats, 'tough')) bonus += 2;
  if (has(sheet.trackedResources, 'dwarven toughness')) bonus += 1;
  // Draconic Resilience: +1 HP per Sorcerer level
  if (className === 'Sorcerer' && has(sheet.trackedResources, 'draconic resilience')) bonus += 1;
  return bonus;
}

const SCORE_CAP = 20;
const EPIC_BOON_SCORE_CAP = 30;

/** Trims ability increases so no score passes the cap (20; 30 for an Epic Boon). */
export function clampAbilityIncreases(statModifiers = {}, scores = {}, cap = SCORE_CAP) {
  const out = {};
  for (const [key, raw] of Object.entries(statModifiers || {})) {
    const room = Math.max(0, cap - (Number(scores[key]) || 10));
    const value = Math.min(Number(raw) || 0, room);
    if (value > 0) out[key] = value;
  }
  return out;
}

/** Class table rows that are choices or pointers, not features of their own. */
export function isPlaceholderFeature(name) {
  const n = String(name || '').trim().toLowerCase();
  if (!n) return true;
  if (n === 'ability score improvement' || n === 'epic boon' || n === 'spellcasting' || n === 'pact magic') return true;
  if (n === 'subclass feature' || / subclass$/.test(n)) return true;
  if (n.startsWith('optional rule:') || /\(cost:/.test(n)) return true;
  if (isOptionListFeature(n)) return true;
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

function abilityModsOf(sheet = {}, feats = sheet.feats || []) {
  const abilities = getEffectiveAbilities(sheet.abilities || {}, feats);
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

/**
 * Fields restored by Undo Level Up. Everything else (items, spells, other feats) is kept;
 * the feat taken this level is removed by id.
 */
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
      skills: sheet.skills,
      ...(sheet.proficiencies ? { proficiencies: sheet.proficiencies } : {}),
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
 * @param {object} [input.feat]      ASI or feat taken this level: { name, entry (catalogue), statModifiers }
 * @param {object} [input.skillPicks] skill keys picked per skill-choice feature: { Expertise: ['stealth', ...] }
 * @returns {{ next: object, summary: object }}
 */
export function planLevelUp({ character, classRecord = null, className, subclass = '', hpGain, feat = null, skillPicks = {}, optionPicks = {} }) {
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

  // Feat taken this level (ASI is a feat too); its ability increase counts from this level on
  const featName = String(feat?.name || '').trim();
  const feats = Array.isArray(sheet.feats) ? sheet.feats : [];
  let newFeat = null;
  let featResource = null;
  if (featName) {
    const entry = feat.entry || {};
    const scoreCap = /epic boon/i.test(String(entry.typeLine || '')) ? EPIC_BOON_SCORE_CAP : SCORE_CAP;
    const increases = clampAbilityIncreases(feat.statModifiers, getEffectiveAbilities(sheet.abilities || {}, feats), scoreCap);
    const note = entry.description || '';
    newFeat = {
      id: `feat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${feats.length}`,
      name: featName,
      source: entry.source || (ruleset === '2024' ? 'XPHB' : 'PHB'),
      typeLine: entry.typeLine || 'Feat',
      note,
      description: note,
      color: 'none',
      ...(Object.keys(increases).length > 0 ? { statModifiers: increases } : {}),
    };
    if (entry.trackedResource) {
      const max = Math.max(1, Number(entry.trackedResource.max) || 1);
      featResource = {
        id: newResourceId(0),
        linkedFeatId: newFeat.id,
        name: featName,
        tracked: true,
        max,
        current: max,
        resetOn: entry.trackedResource.resetOn || 'LR',
        note,
        color: 'none',
      };
    }
  }
  const nextFeats = newFeat ? [...feats, newFeat] : feats;
  const modsBefore = abilityModsOf(sheet);
  const abilityMods = abilityModsOf(sheet, nextFeats);
  const hitDie = classRecord?.hitDie || getClassHitDie(className);
  const gainInput = Number.isFinite(Number(hpGain)) && hpGain !== '' && hpGain !== null
    ? Math.max(1, Math.round(Number(hpGain)))
    : averageHpGain(hitDie, modsBefore.con);
  const gain = gainInput;

  const resourceOpts = (level) => ({
    className,
    classLevel: level,
    ruleset,
    abilityMods,
    classTable: classRecord?.table,
    proficiencyBonus: getProficiencyBonus(totalLevel),
  });
  const resourceOptsBefore = (level) => ({
    ...resourceOpts(level),
    abilityMods: modsBefore,
    proficiencyBonus: getProficiencyBonus(Math.max(1, totalLevel - 1)),
  });

  // 1. Existing resources whose uses follow the rules
  const resourceChanges = [];
  let resources = (Array.isArray(sheet.trackedResources) ? sheet.trackedResources : []).map((r) => {
    if (!r?.tracked || oldClassLevel === 0) return r;
    // A feature the table does not list is read from its own text, as it was when it was added
    const before = getFeatureResource(r.name, { ...resourceOptsBefore(oldClassLevel), description: r.note });
    const after = getFeatureResource(r.name, { ...resourceOpts(newClassLevel), description: r.note });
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
  const subclassGained = new Set(); // which of `gained` come from the subclass, for the origin line
  // Either/or features (Divine Order, Blessed Strikes): only the picked option is added
  const classGained = resolveFeatureOptions(
    (classRecord?.features || []).filter((f) => Number(f.level) === newClassLevel && !isPlaceholderFeature(f.name)),
    { className, ruleset, picks: optionPicks }
  );
  gained.push(...classGained.features);
  const optionGrants = classGained.grants;
  const subclassRecord = finalSubclass
    ? (classRecord?.subclasses || []).find((s) => s.name === finalSubclass || s.shortName === finalSubclass)
    : null;
  if (subclassRecord) {
    const newlyChosen = finalSubclass !== oldSubclass;
    const introNames = new Set([subclassRecord.name, subclassRecord.shortName].filter(Boolean).map((n) => n.toLowerCase()));
    for (const f of subclassRecord.features || []) {
      const lvl = Number(f.level);
      const due = newlyChosen ? lvl <= newClassLevel : lvl === newClassLevel;
      if (due && !introNames.has(String(f.name).toLowerCase()) && !isPlaceholderFeature(f.name)) {
        gained.push(f);
        subclassGained.add(f);
      }
    }
  }

  const newFeatures = [];
  const upgradedFeatures = [];
  const skillChoices = [];
  const appliedPicks = [];
  const pickedTitles = new Set();

  // A class added to an existing character gives its short multiclass list, not its starting proficiencies
  const isNewMulticlass = classIdx < 0 && classes.length > 0;
  const multiclassGrants = isNewMulticlass ? getMulticlassProficiencies(classRecord) : { armor: [], weapons: [], tools: [], skills: null };
  if (multiclassGrants.skills) {
    const rule = { kind: 'proficiency', count: multiclassGrants.skills.count, from: multiclassGrants.skills.from, keepEntry: false };
    const name = `${className} Skill Proficiency`;
    const eligible = getEligibleSkills(rule, sheet.skills || {});
    const fromList = rule.from ? ` from the ${className} list` : '';
    skillChoices.push({
      name,
      description: `Multiclassing into ${className} gives ${rule.count === 1 ? 'one skill' : `${rule.count} skills`}${fromList}.`,
      ...rule,
      eligible,
    });
    const picks = (skillPicks?.[name] || []).filter((k) => eligible.includes(k)).slice(0, rule.count);
    if (picks.length > 0) appliedPicks.push({ kind: rule.kind, skills: picks });
  }
  for (const f of gained) {
    const name = String(f.name || '').trim();
    const description = String(f.description || '').trim();

    // One-time skill choices (Expertise, Scholar, ...) go to the sheet's skills
    const skillRule = getSkillChoiceRule(name, { className, ruleset });
    if (skillRule) {
      const eligible = getEligibleSkills(skillRule, sheet.skills || {});
      skillChoices.push({ name, description, ...skillRule, eligible });
      const picks = (skillPicks?.[name] || []).filter((k) => eligible.includes(k)).slice(0, skillRule.count);
      if (picks.length > 0) {
        appliedPicks.push({ kind: skillRule.kind, skills: picks });
        pickedTitles.add(name.toLowerCase());
        if (!skillRule.keepEntry) continue;
      }
    }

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
    // The table first; a feature it does not list is read from its own text
    const uses = getFeatureResource(name, { ...resourceOpts(newClassLevel), description });
    const entry = buildFeatureEntry({
      id: newResourceId(resources.length),
      name,
      origin: subclassGained.has(f) ? 'subclass' : 'class',
      description,
      tracking:
        uses && uses.max > 0
          ? { tracked: true, max: uses.max, current: uses.max, resetOn: uses.resetOn || 'LR', autoMax: true }
          : null,
    });
    resources = [...resources, entry];
    newFeatures.push({ name, level: Number(f.level), description, tracked: entry.tracked, max: entry.max, resetOn: entry.resetOn });
  }

  // 3. Checklist: HP is done here, the subclass too when picked; the rest are choices
  const checklist = { ...(character.levelUpChecklist || {}) };
  const hpTaskId = `hp-${className}-${newClassLevel}`;
  checklist[hpTaskId] = true;
  const subclassTaskId = `subclass-${className}-${getSubclassLevel(className, ruleset)}`;
  if (String(subclass || '').trim()) checklist[subclassTaskId] = true;
  if (newFeat) checklist[`asi-${className}-${newClassLevel}`] = true;
  const levelTasks = getLevelUpChecklist({
    className,
    classLevel: newClassLevel,
    totalLevel,
    conMod: abilityMods.con,
    ruleset,
  });
  if (classRecord) {
    // Resource pools were updated above, so their reminders are done
    for (const t of levelTasks) {
      if (t.type === 'action' && t.category === 'Resources') checklist[t.id] = true;
    }
  }
  for (const t of levelTasks) {
    if (t.type === 'action' && pickedTitles.has(String(t.title).toLowerCase())) checklist[t.id] = true;
  }
  const choices = levelTasks.filter((t) => t.type === 'action' && !checklist[t.id]);

  // 4. Vitals
  const vitals = sheet.vitals || {};
  const hpFrom = Number(vitals.hpMax) || 0;
  // A higher CON modifier raises HP for every level, this one included
  const conBonus = (abilityMods.con - modsBefore.con) * totalLevel;
  // Tough taken this level: +2 for every level so far
  const featBonus = newFeat && baseFeatureName(newFeat.name).toLowerCase() === 'tough' ? 2 * totalLevel : 0;
  // Draconic Resilience gained this level: +1 for every Sorcerer level so far
  const featureBonus = className === 'Sorcerer' && gained.some((f) => baseFeatureName(f.name).toLowerCase() === 'draconic resilience')
    ? newClassLevel
    : 0;
  const hpAdded = gain + conBonus + featBonus + featureBonus;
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

  // Proficiencies from an either/or option (Protector, Warden) and from multiclassing
  const oldProficiencies = sheet.proficiencies || {};
  const grantedLists = {
    armor: [...optionGrants.armor, ...multiclassGrants.armor],
    weapons: [...optionGrants.weapons, ...multiclassGrants.weapons],
    tools: multiclassGrants.tools,
  };
  const nextProficiencies = { ...oldProficiencies };
  const multiclassAdded = [];
  for (const key of ['armor', 'weapons', 'tools']) {
    const before = Array.isArray(oldProficiencies[key]) ? oldProficiencies[key] : [];
    if (grantedLists[key].length === 0) continue;
    nextProficiencies[key] = mergeProficiencyEntries(before, grantedLists[key]);
    const had = new Set(before.map((e) => String(e).trim().toLowerCase()));
    multiclassAdded.push(...multiclassGrants[key].filter((e) => !had.has(e.toLowerCase())));
  }
  const grantsProficiencies = Object.values(grantedLists).some((list) => list.length > 0);

  const identity = { ...(sheet.identity || {}) };
  if ((classIdx === 0 || classes.length === 1) && classIdx >= 0 && finalSubclass) identity.subclass = finalSubclass;

  const next = {
    ...nextCharacterBase,
    levelUpChecklist: checklist,
    levelUpUndo: {
      ...takeUndoSnapshot(character, `${className} ${newClassLevel}`),
      ...(newFeat ? { addedFeatId: newFeat.id } : {}),
    },
    sheet: {
      ...sheet,
      identity,
      vitals: {
        ...vitals,
        hpMax: hpFrom + hpAdded,
        hpCurrent: (Number(vitals.hpCurrent) || 0) + hpAdded,
        hitDice,
      },
      trackedResources: featResource ? [...resources, featResource] : resources,
      ...(appliedPicks.length > 0 ? { skills: applySkillPicks(sheet.skills || {}, appliedPicks) } : {}),
      ...(grantsProficiencies ? { proficiencies: nextProficiencies } : {}),
      feats: nextFeats,
    },
  };

  const summary = {
    className,
    fromLevel: oldClassLevel,
    toLevel: newClassLevel,
    totalLevel,
    subclass: finalSubclass,
    hp: { gain, conBonus, featBonus, ...(featureBonus ? { featureBonus } : {}), from: hpFrom, to: hpFrom + hpAdded },
    feat: newFeat ? { name: newFeat.name, statModifiers: newFeat.statModifiers } : null,
    newFeatures,
    upgradedFeatures,
    skillChoices,
    optionChoices: classGained.groups,
    ...(isNewMulticlass ? { multiclass: { proficiencies: multiclassAdded } } : {}),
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
    sheet: {
      ...(character.sheet || {}),
      ...snap.sheet,
      ...(snap.addedFeatId && Array.isArray(character.sheet?.feats)
        ? { feats: character.sheet.feats.filter((f) => f?.id !== snap.addedFeatId) }
        : {}),
    },
  };
}
