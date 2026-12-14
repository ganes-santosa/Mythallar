/**
 * Short and Long Rest by the rules. Both return the updated character and a list of what
 * changed, so the app can tell the player (and offer Undo).
 */
import { isResourceTracked } from './dndCalculations';
import { getShortRestRegain } from './featureResources';
import { getCharacterClasses, getTotalCharacterLevel } from './spellSlots';
import { normalizeHitDice, recoverHitDiceOnLongRest } from './storage';

const is2024 = (character) => character?.ruleset === '2024';

function effectiveMaxHp(vitals = {}) {
  const base = Number.isFinite(vitals.hpMax) ? vitals.hpMax : 10;
  const buff = Number.isFinite(vitals.hpMaxBuff) ? vitals.hpMaxBuff : 0;
  return Math.max(1, base + buff);
}

function nameList(names, noun = 'Features') {
  return names.length > 3 ? `${names.length} ${noun}` : names.join(', ');
}

/** What a level of Exhaustion does, per edition (shown next to the Exhaustion tracker). */
export function describeExhaustion(level, ruleset) {
  const n = Math.max(0, Math.min(6, Number(level) || 0));
  if (n === 0) return '';
  if (n === 6) return 'Death';
  if (ruleset === '2024') return `−${2 * n} to D20 Tests, −${5 * n} ft Speed`;
  const parts = [
    n >= 3 ? 'Disadvantage on ability checks, attack rolls and saving throws' : 'Disadvantage on ability checks',
  ];
  if (n >= 5) parts.push('Speed 0');
  else if (n >= 2) parts.push('Speed halved');
  if (n >= 4) parts.push('HP max halved');
  return parts.join('; ');
}

/**
 * Long Rest: HP to full, Temp HP and death saves cleared, hit dice back (2014: half the total,
 * minimum 1; 2024: all), every slot, Short and Long Rest features, Exhaustion down by 1.
 */
export function applyLongRest(character) {
  if (!character) return { next: character, changes: [] };
  const changes = [];
  let sheet = character.sheet;

  if (sheet) {
    sheet = { ...sheet };
    if (sheet.vitals) {
      const vitals = sheet.vitals;
      const max = effectiveMaxHp(vitals);
      const hpBefore = Number(vitals.hpCurrent) || 0;
      if (max > hpBefore) changes.push(`+${max - hpBefore} HP`);

      const before = normalizeHitDice(vitals, character);
      const hitDice = is2024(character)
        ? recoverHitDiceOnLongRest(before, Infinity)
        : recoverHitDiceOnLongRest(before, getTotalCharacterLevel(character));
      const diceBack = (hitDice.current || 0) - (before.current || 0);
      if (diceBack > 0) changes.push(`+${diceBack} Hit Dice`);

      sheet.vitals = {
        ...vitals,
        hpCurrent: max,
        hpTemp: 0,
        deathSaves: { successes: 0, failures: 0 },
        hitDice,
      };
    }
  }

  const slotsSpent =
    Object.values(character.slotsUsed || {}).some((n) => Number(n) > 0) ||
    Number(character.pactSlotsUsed) > 0 ||
    Boolean(character.arcaneRecoveryUsed);
  if (slotsSpent) changes.push('Spell Slots');

  if (sheet && Array.isArray(sheet.trackedResources)) {
    const restored = [];
    sheet.trackedResources = sheet.trackedResources.map((res) => {
      if (!isResourceTracked(res) || (res.resetOn !== 'LR' && res.resetOn !== 'SR')) return res;
      const max = res.max ?? 0;
      if ((res.current ?? 0) < max) restored.push(res.name);
      return { ...res, current: max };
    });
    if (restored.length > 0) changes.push(nameList(restored));
  }

  if (sheet?.vitals) {
    const exhaustion = Number(sheet.vitals.exhaustion) || 0;
    if (exhaustion > 0) {
      sheet.vitals = { ...sheet.vitals, exhaustion: exhaustion - 1 };
      changes.push(`Exhaustion ${exhaustion} → ${exhaustion - 1}`);
    }
  }

  return {
    next: { ...character, sheet, slotsUsed: {}, pactSlotsUsed: 0, arcaneRecoveryUsed: false },
    changes,
  };
}

/**
 * Short Rest: applies the HP and hit dice staged in the Short Rest modal and any Arcane Recovery
 * picks, restores Pact slots and Short Rest features, and gives back one use of features that
 * partly recharge (2024 Rage, Second Wind, Channel Divinity, Wild Shape).
 *
 * @param {object} payload { hpCurrent, hitDice, stagedRecovery: { slotLevel: count } }
 */
export function applyShortRest(character, payload = {}) {
  if (!character) return { next: character, changes: [] };
  const changes = [];
  const classes = getCharacterClasses(character);
  const stagedRecovery = payload.stagedRecovery || {};

  const vitals = character.sheet?.vitals || {};
  if (payload.hpCurrent !== undefined) {
    const gained = Number(payload.hpCurrent) - (Number(vitals.hpCurrent) || 0);
    if (gained > 0) changes.push(`+${gained} HP`);
  }

  let slotsUsed = { ...(character.slotsUsed || {}) };
  let arcaneRecoveryUsed = character.arcaneRecoveryUsed;
  let recoveredAny = false;
  for (const [lvl, count] of Object.entries(stagedRecovery)) {
    const level = Number(lvl);
    const n = Number(count) || 0;
    if (Number.isNaN(level) || n <= 0) continue;
    const left = Math.max(0, (slotsUsed[level] || 0) - n);
    if (left === 0) delete slotsUsed[level];
    else slotsUsed[level] = left;
    recoveredAny = true;
  }

  let pactSlotsUsed = character.pactSlotsUsed || 0;
  if (classes.some((c) => c.className === 'Warlock')) {
    if (pactSlotsUsed > 0) changes.push('Pact Slots');
    pactSlotsUsed = 0;
    // Only Pact slots return; a Warlock multiclass keeps its other slots spent
    if (classes.every((c) => c.className === 'Warlock')) slotsUsed = {};
  }
  if (recoveredAny) {
    arcaneRecoveryUsed = true;
    changes.push('Arcane Recovery');
  }

  let trackedResources = character.sheet?.trackedResources;
  if (Array.isArray(trackedResources)) {
    const restored = [];
    const partial = [];
    trackedResources = trackedResources.map((res) => {
      if (!isResourceTracked(res)) return res;
      const max = res.max ?? 0;
      const current = res.current ?? 0;
      if (res.resetOn === 'SR') {
        if (current < max) restored.push(res.name);
        return { ...res, current: max };
      }
      if (res.resetOn !== 'LR' || current >= max) return res;
      const regain =
        Number(res.srRegain) ||
        Math.max(0, ...classes.map((c) => getShortRestRegain(res.name, { className: c.className, ruleset: character.ruleset })));
      if (regain <= 0) return res;
      const gained = Math.min(max - current, regain);
      partial.push(`${res.name} +${gained}`);
      return { ...res, current: current + gained };
    });
    if (restored.length > 0) changes.push(nameList(restored));
    changes.push(...partial);
  }

  const next = {
    ...character,
    slotsUsed,
    pactSlotsUsed,
    arcaneRecoveryUsed,
    ...(character.sheet
      ? {
          sheet: {
            ...character.sheet,
            vitals: {
              ...vitals,
              ...(payload.hpCurrent !== undefined ? { hpCurrent: payload.hpCurrent } : {}),
              ...(payload.hitDice ? { hitDice: payload.hitDice } : {}),
            },
            ...(Array.isArray(trackedResources) ? { trackedResources } : {}),
          },
        }
      : {}),
  };
  return { next, changes };
}
