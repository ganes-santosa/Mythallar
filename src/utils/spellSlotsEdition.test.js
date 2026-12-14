import { describe, it, expect } from 'vitest';
import classesData from '../../public/data/classes.json';
import {
  calculateMulticlassSpellSlots,
  calculateDefaultMaxPrepared,
  calculateDefaultMaxCantrips,
  getEffectiveMaxPreparedInfo,
  getEffectiveMaxKnownInfo,
  getEffectiveMaxCantripsInfo,
  getMaxCastableSlotLevel,
  getSpellcastingAbilities,
  pickSlotForCast,
} from './spellSlots';

const char = (ruleset, classes, abilities = {}) => ({
  ruleset,
  className: classes[0].className,
  level: classes.reduce((n, c) => n + c.level, 0),
  classes,
  sheet: { abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...abilities }, feats: [] },
});
const shared = (c) => calculateMulticlassSpellSlots(c).sharedSlots;

describe('spell slots by edition', () => {
  it('gives 2024 Paladins and Rangers slots at level 1, 2014 at level 2', () => {
    expect(shared(char('2024', [{ className: 'Paladin', level: 1 }]))).toEqual({ 1: 2 });
    expect(shared(char('2024', [{ className: 'Ranger', level: 2 }]))).toEqual({ 1: 2 });
    expect(shared(char('2024', [{ className: 'Paladin', level: 5 }]))).toEqual({ 1: 4, 2: 2 });
    expect(shared(char('2014', [{ className: 'Paladin', level: 1 }]))).toEqual({});
    expect(shared(char('2014', [{ className: 'Paladin', level: 2 }]))).toEqual({ 1: 2 });
  });

  it('gives single-class Eldritch Knights and Arcane Tricksters their own table', () => {
    const ek = (level) => shared(char('2014', [{ className: 'Fighter', level, subclass: 'Eldritch Knight' }]));
    expect(ek(2)).toEqual({});
    expect(ek(3)).toEqual({ 1: 2 });
    expect(ek(4)).toEqual({ 1: 3 });
    expect(ek(7)).toEqual({ 1: 4, 2: 2 });
    expect(ek(13)).toEqual({ 1: 4, 2: 3, 3: 2 });
    expect(ek(20)).toEqual({ 1: 4, 2: 3, 3: 3, 4: 1 });
    expect(shared(char('2024', [{ className: 'Rogue', level: 3, subclass: 'Arcane Trickster' }]))).toEqual({ 1: 2 });
    expect(shared(char('2024', [{ className: 'Fighter', level: 5, subclass: 'Champion' }]))).toEqual({});
  });

  it('uses the class own table when only one class casts spells', () => {
    // Paladin 5 / Fighter 1 keeps the Paladin 5 slots
    expect(shared(char('2014', [{ className: 'Paladin', level: 5 }, { className: 'Fighter', level: 1 }]))).toEqual({ 1: 4, 2: 2 });
    expect(shared(char('2014', [{ className: 'Barbarian', level: 1 }, { className: 'Paladin', level: 3 }]))).toEqual({ 1: 3 });
    // Eldritch Knight 4 / Barbarian 1
    expect(
      shared(char('2014', [{ className: 'Fighter', level: 4, subclass: 'Eldritch Knight' }, { className: 'Barbarian', level: 1 }]))
    ).toEqual({ 1: 3 });
    // Warlock does not count as a second Spellcasting class
    const wp = calculateMulticlassSpellSlots(char('2014', [{ className: 'Warlock', level: 3 }, { className: 'Paladin', level: 5 }]));
    expect(wp.sharedSlots).toEqual({ 1: 4, 2: 2 });
    expect(wp.pactSlots).toEqual({ 2: 2 });
  });

  it('rounds half-caster levels down in 2014 and up in 2024 when multiclassing', () => {
    const mk = (r) => char(r, [{ className: 'Paladin', level: 3 }, { className: 'Wizard', level: 3 }]);
    expect(calculateMulticlassSpellSlots(mk('2014')).casterLevel).toBe(4);
    expect(calculateMulticlassSpellSlots(mk('2024')).casterLevel).toBe(5);
    expect(shared(char('2024', [{ className: 'Paladin', level: 1 }, { className: 'Sorcerer', level: 1 }]))).toEqual({ 1: 3 });
  });

  it('reports the highest castable level for third casters', () => {
    expect(getMaxCastableSlotLevel(char('2014', [{ className: 'Fighter', level: 7, subclass: 'Eldritch Knight' }]))).toBe(2);
  });
});

describe('prepared spells by edition', () => {
  it('2014 uses the real ability modifier', () => {
    const wiz = getEffectiveMaxPreparedInfo(char('2014', [{ className: 'Wizard', level: 5 }], { int: 20 }));
    expect(wiz.total).toBe(10);
    expect(wiz.breakdown[0].formula).toBe('Wizard: Level 5 + 5 INT');
    expect(getEffectiveMaxPreparedInfo(char('2014', [{ className: 'Cleric', level: 1 }], { wis: 12 })).total).toBe(2);
    expect(getEffectiveMaxPreparedInfo(char('2014', [{ className: 'Paladin', level: 4 }], { cha: 16 })).total).toBe(5);
    // minimum of one spell
    expect(getEffectiveMaxPreparedInfo(char('2014', [{ className: 'Cleric', level: 1 }], { wis: 6 })).total).toBe(1);
  });

  it('counts ability increases from feats', () => {
    const c = char('2014', [{ className: 'Wizard', level: 4 }], { int: 16 });
    c.sheet.feats = [{ name: 'Ability Score Improvement', statModifiers: { int: 2 } }];
    expect(getEffectiveMaxPreparedInfo(c).total).toBe(8);
  });

  it('2024 uses the class table and every caster prepares', () => {
    const prep = (cls, level) => getEffectiveMaxPreparedInfo(char('2024', [{ className: cls, level }], { int: 20, wis: 20, cha: 20 }));
    expect(prep('Sorcerer', 5).total).toBe(9);
    expect(prep('Ranger', 1).total).toBe(2);
    expect(prep('Paladin', 1).total).toBe(2);
    expect(prep('Wizard', 20).total).toBe(25);
    expect(prep('Warlock', 3).total).toBe(4);
    expect(prep('Bard', 1)).toEqual(expect.objectContaining({ total: 4, hasPreparedCaster: true }));
    expect(prep('Bard', 1).breakdown[0].formula).toBe('Bard: Level 1 (class table)');
    expect(getEffectiveMaxKnownInfo(char('2024', [{ className: 'Sorcerer', level: 5 }]))).toEqual(
      expect.objectContaining({ total: null, hasKnownCaster: false })
    );
  });

  it('matches every Prepared Spells column in the 2024 class data', () => {
    for (const cls of classesData.filter((c) => c.edition === '2024')) {
      const col = cls.table.columns.indexOf('Prepared Spells');
      if (col < 0) continue;
      for (let level = 1; level <= 20; level += 1) {
        expect(`${cls.name} ${level}: ${calculateDefaultMaxPrepared(cls.name, level, 0, { ruleset: '2024' })}`).toBe(
          `${cls.name} ${level}: ${parseInt(cls.table.rows[level - 1][col], 10)}`
        );
      }
    }
  });

  it('2014 keeps Known for Bard, Sorcerer, Ranger and Warlock', () => {
    expect(getEffectiveMaxKnownInfo(char('2014', [{ className: 'Sorcerer', level: 5 }])).total).toBe(6);
    expect(getEffectiveMaxPreparedInfo(char('2014', [{ className: 'Sorcerer', level: 5 }])).hasPreparedCaster).toBe(false);
  });

  it('covers Eldritch Knight and Arcane Trickster', () => {
    const ek14 = char('2014', [{ className: 'Fighter', level: 3, subclass: 'Eldritch Knight' }]);
    expect(getEffectiveMaxKnownInfo(ek14).total).toBe(3);
    expect(getEffectiveMaxCantripsInfo(ek14).total).toBe(2);
    const at24 = char('2024', [{ className: 'Rogue', level: 10, subclass: 'Arcane Trickster' }]);
    expect(getEffectiveMaxPreparedInfo(at24).total).toBe(7);
    expect(getEffectiveMaxCantripsInfo(at24).total).toBe(4);
    expect(calculateDefaultMaxCantrips('Fighter', 10)).toBeNull();
  });
});

describe('getSpellcastingAbilities', () => {
  it('lists one entry per casting class, in class order', () => {
    expect(
      getSpellcastingAbilities(char('2014', [{ className: 'Cleric', level: 1 }, { className: 'Wizard', level: 5 }, { className: 'Fighter', level: 1 }]))
    ).toEqual([
      { className: 'Cleric', ability: 'wis' },
      { className: 'Wizard', ability: 'int' },
    ]);
    expect(getSpellcastingAbilities(char('2014', [{ className: 'Fighter', level: 3, subclass: 'Eldritch Knight' }]))).toEqual([
      { className: 'Fighter', ability: 'int' },
    ]);
    expect(getSpellcastingAbilities(char('2014', [{ className: 'Barbarian', level: 3 }]))).toEqual([]);
  });
});

describe('pickSlotForCast', () => {
  it('uses the lowest free slot that fits, shared or pact', () => {
    const wizard = { ...char('2014', [{ className: 'Wizard', level: 5 }]), slotsUsed: { 1: 4 } };
    expect(pickSlotForCast(wizard, 1)).toEqual({ type: 'shared', level: 2 });
    expect(pickSlotForCast(wizard, 4)).toBeNull();
  });

  it('lets a Warlock cast with Pact slots', () => {
    const warlock = char('2014', [{ className: 'Warlock', level: 5 }]);
    expect(pickSlotForCast(warlock, 1)).toEqual({ type: 'pact', level: 3 });
    expect(pickSlotForCast({ ...warlock, pactSlotsUsed: 2 }, 1)).toBeNull();
    expect(pickSlotForCast(warlock, 4)).toBeNull();
  });

  it('prefers the Pact slot on a tie, since it comes back on a Short Rest', () => {
    const multi = char('2014', [{ className: 'Warlock', level: 1 }, { className: 'Sorcerer', level: 3 }]);
    expect(pickSlotForCast(multi, 1)).toEqual({ type: 'pact', level: 1 });
    expect(pickSlotForCast({ ...multi, pactSlotsUsed: 1 }, 1)).toEqual({ type: 'shared', level: 1 });
    expect(pickSlotForCast(multi, 2)).toEqual({ type: 'shared', level: 2 });
  });

  it('respects custom slot maximums', () => {
    const c = { ...char('2014', [{ className: 'Fighter', level: 5 }]), customSlots: { 1: 2 } };
    expect(pickSlotForCast(c, 1)).toEqual({ type: 'shared', level: 1 });
  });
});
