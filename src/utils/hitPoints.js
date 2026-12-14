/**
 * Hit point changes by the rules (same in 2014 and 2024). `vitals` is sheet.vitals;
 * `effectiveMax` is the HP maximum including any Max HP buff.
 */

const DEAD = { successes: 0, failures: 3 };

/**
 * Damage: Temp HP absorbs first. Damage while at 0 HP is a death save failure.
 * Damage left over after reaching 0 that equals or exceeds the HP maximum is instant death.
 */
export function applyDamage(vitals = {}, amount, effectiveMax) {
  const dmg = Math.max(0, Number(amount) || 0);
  if (dmg === 0) return vitals;
  const temp = Math.max(0, Number(vitals.hpTemp) || 0);
  const current = Math.max(0, Number(vitals.hpCurrent) || 0);
  const max = Math.max(1, Number(effectiveMax) || 1);

  const absorbed = Math.min(temp, dmg);
  const through = dmg - absorbed;
  const next = { ...vitals, hpTemp: temp - absorbed, hpCurrent: Math.max(0, current - through) };
  if (through === 0) return next;

  const leftover = through - current;
  if (leftover >= max) {
    next.deathSaves = { ...DEAD };
  } else if (current === 0) {
    const saves = vitals.deathSaves || {};
    next.deathSaves = {
      successes: Number(saves.successes) || 0,
      failures: Math.min(3, (Number(saves.failures) || 0) + 1),
    };
  }
  return next;
}

/** Healing: never above the maximum, never touches Temp HP; any healing from 0 resets death saves. */
export function applyHealing(vitals = {}, amount, effectiveMax) {
  const heal = Math.max(0, Number(amount) || 0);
  if (heal === 0) return vitals;
  const current = Math.max(0, Number(vitals.hpCurrent) || 0);
  const max = Math.max(1, Number(effectiveMax) || 1);
  const next = { ...vitals, hpCurrent: Math.max(current, Math.min(max, current + heal)) };
  if (current === 0) next.deathSaves = { successes: 0, failures: 0 };
  return next;
}
