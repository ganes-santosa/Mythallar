import { describe, it, expect } from 'vitest';
import { applyLongRest, applyShortRest, describeExhaustion } from './rests';
import { applyDamage, applyHealing } from './hitPoints';

const fighter = (ruleset, overrides = {}) => ({
  id: 'c',
  ruleset,
  className: 'Fighter',
  level: 8,
  classes: [{ className: 'Fighter', level: 8 }],
  slotsUsed: { 1: 2 },
  pactSlotsUsed: 1,
  arcaneRecoveryUsed: true,
  sheet: {
    abilities: { con: 14 },
    vitals: {
      hpMax: 60,
      hpMaxBuff: 0,
      hpCurrent: 20,
      hpTemp: 5,
      exhaustion: 2,
      deathSaves: { successes: 1, failures: 2 },
      hitDice: { current: 0, max: 8, die: 'd10', pools: { d10: { current: 0, max: 8, classNames: ['Fighter'] } } },
    },
    trackedResources: [
      { id: 'a', name: 'Second Wind', tracked: true, max: 3, current: 0, resetOn: 'LR' },
      { id: 'b', name: 'Action Surge', tracked: true, max: 1, current: 0, resetOn: 'SR' },
      { id: 'c', name: 'Lucky', tracked: true, max: 3, current: 1, resetOn: 'LR' },
      { id: 'd', name: 'Fighting Style', tracked: false },
    ],
  },
  ...overrides,
});

describe('applyLongRest', () => {
  it('2014 regains half the hit dice (minimum 1)', () => {
    const { next } = applyLongRest(fighter('2014'));
    expect(next.sheet.vitals.hitDice.pools.d10.current).toBe(4);
  });

  it('2024 regains all hit dice', () => {
    const { next } = applyLongRest(fighter('2024'));
    expect(next.sheet.vitals.hitDice.pools.d10.current).toBe(8);
    expect(next.sheet.vitals.hitDice.current).toBe(8);
  });

  it('restores HP, slots and resources, clears temp HP and death saves, and lowers exhaustion by 1', () => {
    const { next, changes } = applyLongRest(fighter('2024'));
    expect(next.sheet.vitals).toEqual(
      expect.objectContaining({ hpCurrent: 60, hpTemp: 0, exhaustion: 1, deathSaves: { successes: 0, failures: 0 } })
    );
    expect(next.slotsUsed).toEqual({});
    expect(next.pactSlotsUsed).toBe(0);
    expect(next.arcaneRecoveryUsed).toBe(false);
    expect(next.sheet.trackedResources.map((r) => r.current)).toEqual([3, 1, 3, undefined]);
    expect(changes).toEqual(['+40 HP', '+8 Hit Dice', 'Spell Slots', 'Second Wind, Action Surge, Lucky', 'Exhaustion 2 → 1']);
  });

  it('reports nothing to restore on a fresh character', () => {
    const rested = applyLongRest(fighter('2024')).next;
    expect(applyLongRest(rested).changes.filter((c) => !c.startsWith('Exhaustion'))).toEqual([]);
  });
});

describe('applyShortRest', () => {
  it('resets Short Rest resources and gives back one use of 2024 partial-recharge features', () => {
    const { next, changes } = applyShortRest(fighter('2024'));
    const byName = Object.fromEntries(next.sheet.trackedResources.map((r) => [r.name, r.current]));
    expect(byName['Action Surge']).toBe(1);
    expect(byName['Second Wind']).toBe(1);
    expect(byName.Lucky).toBe(1);
    expect(changes).toEqual(['Action Surge', 'Second Wind +1']);
  });

  it('2014 Second Wind is a Short Rest feature, not a partial recharge', () => {
    const c = fighter('2014');
    c.sheet.trackedResources[0] = { id: 'a', name: 'Second Wind', tracked: true, max: 1, current: 0, resetOn: 'SR' };
    expect(applyShortRest(c).next.sheet.trackedResources[0].current).toBe(1);
  });

  it('applies staged HP, hit dice and Arcane Recovery, and restores Pact slots', () => {
    const warlockWizard = fighter('2014', {
      className: 'Warlock',
      classes: [{ className: 'Warlock', level: 3 }, { className: 'Wizard', level: 5 }],
      slotsUsed: { 1: 3, 2: 2 },
      pactSlotsUsed: 2,
      arcaneRecoveryUsed: false,
    });
    const hitDice = { current: 5, max: 8, pools: {} };
    const { next, changes } = applyShortRest(warlockWizard, { hpCurrent: 33, hitDice, stagedRecovery: { 2: 1, 1: 1 } });
    expect(next.sheet.vitals.hpCurrent).toBe(33);
    expect(next.sheet.vitals.hitDice).toBe(hitDice);
    expect(next.slotsUsed).toEqual({ 1: 2, 2: 1 });
    expect(next.pactSlotsUsed).toBe(0);
    expect(next.arcaneRecoveryUsed).toBe(true);
    expect(changes).toEqual(expect.arrayContaining(['+13 HP', 'Pact Slots', 'Arcane Recovery']));
  });

  it('clears other slots only for a pure Warlock', () => {
    const pure = fighter('2014', { className: 'Warlock', classes: [{ className: 'Warlock', level: 5 }], slotsUsed: { 1: 1 } });
    expect(applyShortRest(pure).next.slotsUsed).toEqual({});
    expect(applyShortRest(fighter('2014')).next.slotsUsed).toEqual({ 1: 2 });
  });
});

describe('describeExhaustion', () => {
  it('2024: -2 to d20 Tests and -5 ft Speed per level', () => {
    expect(describeExhaustion(0, '2024')).toBe('');
    expect(describeExhaustion(3, '2024')).toBe('−6 to D20 Tests, −15 ft Speed');
    expect(describeExhaustion(6, '2024')).toBe('Death');
  });

  it('2014: the cumulative table', () => {
    expect(describeExhaustion(1, '2014')).toBe('Disadvantage on ability checks');
    expect(describeExhaustion(3, '2014')).toBe(
      'Disadvantage on ability checks, attack rolls and saving throws; Speed halved'
    );
    expect(describeExhaustion(6, '2014')).toBe('Death');
  });
});

describe('hit points', () => {
  const vitals = { hpCurrent: 10, hpTemp: 4, deathSaves: { successes: 1, failures: 1 } };

  it('damage eats temp HP first', () => {
    expect(applyDamage(vitals, 3, 20)).toEqual(expect.objectContaining({ hpTemp: 1, hpCurrent: 10 }));
    expect(applyDamage(vitals, 9, 20)).toEqual(expect.objectContaining({ hpTemp: 0, hpCurrent: 5 }));
  });

  it('damage at 0 HP is a death save failure', () => {
    const down = { hpCurrent: 0, hpTemp: 0, deathSaves: { successes: 2, failures: 1 } };
    expect(applyDamage(down, 3, 20).deathSaves).toEqual({ successes: 2, failures: 2 });
    expect(applyDamage({ ...down, deathSaves: { successes: 0, failures: 3 } }, 3, 20).deathSaves.failures).toBe(3);
  });

  it('massive damage is instant death', () => {
    // 10 HP, 30 damage: 20 left over, at least the HP max of 20
    expect(applyDamage({ hpCurrent: 10, hpTemp: 0 }, 30, 20)).toEqual(
      expect.objectContaining({ hpCurrent: 0, deathSaves: { successes: 0, failures: 3 } })
    );
    expect(applyDamage({ hpCurrent: 10, hpTemp: 0 }, 29, 20).deathSaves).toBeUndefined();
    expect(applyDamage({ hpCurrent: 0, hpTemp: 0 }, 20, 20).deathSaves.failures).toBe(3);
  });

  it('healing from 0 resets death saves and caps at the max', () => {
    const down = { hpCurrent: 0, hpTemp: 2, deathSaves: { successes: 1, failures: 2 } };
    expect(applyHealing(down, 5, 20)).toEqual(
      expect.objectContaining({ hpCurrent: 5, hpTemp: 2, deathSaves: { successes: 0, failures: 0 } })
    );
    expect(applyHealing({ hpCurrent: 18, deathSaves: { successes: 1, failures: 0 } }, 5, 20)).toEqual(
      expect.objectContaining({ hpCurrent: 20, deathSaves: { successes: 1, failures: 0 } })
    );
  });
});
