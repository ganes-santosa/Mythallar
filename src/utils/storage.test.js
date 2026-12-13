import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadCharacterProfiles,
  saveCharacterProfiles,
  createDefaultProfile,
  normalizeSpeeds,
  normalizeHitDice,
  recoverHitDiceOnLongRest,
  STORAGE_KEY,
  loadAppSettings,
  saveAppSettings,
  SETTINGS_KEY,
  loadDeletedIds,
  saveDeletedId,
  removeDeletedId,
  isDeletedId,
  normalizeItems,
  normalizeWeaponBlock,
} from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('generates a valid default character profile', () => {
    const char = createDefaultProfile('Gandalf');
    expect(char.name).toBe('Gandalf');
    expect(char.className).toBe('Wizard');
    expect(char.level).toBe(1);
    expect(char.spells).toEqual([]);
    expect(char.slotsUsed).toEqual({});
    expect(char.customSlots).toEqual({});
    expect(char.sheet).toBeDefined();
    expect(char.sheet.abilities.int).toBe(10);
    expect(char.sheet.abilities.saveProficiencies).toEqual(['int', 'wis']);
    expect(char.sheet.maxAttunement).toBe(3);
    expect(char.sheet.items).toEqual([]);
    expect(char.sheet.skills.stealth).toBe('none');
    expect(char.sheet.skillBonuses).toEqual({});
    expect(char.sheet.abilities.scoreBonuses).toEqual({});
    expect(char.sheet.abilities.saveBonuses).toEqual({});
    expect(char.sheet.senses.darkvision).toBe(0);
    expect(char.sheet.senses.bonuses).toEqual({});
    expect(char.sheet.vitals.speed).toBe(30);
    expect(char.sheet.vitals.speedNotes).toEqual({});
    expect(char.sheet.vitals.deathSaves).toEqual({ successes: 0, failures: 0 });
    expect(char.sheet.vitals.hpMaxBuff).toBe(0);
    expect(char.sheet.proficiencies.languages).toEqual(['Common']);
    expect(char.sheet.identity.race).toBe('');
    expect(char.sheet.weaponMastery).toEqual({ kinds: [], maxOverride: null });
    expect(char.sheet.weaponsPanel).toEqual({ hideUnequipped: false });
    expect(char.sheet).not.toHaveProperty('weaponMasteries');
    expect(char.sheet.notes).toEqual([]);
  });

  describe('weapon items', () => {
    it('normalizes weapon blocks with defaults and defaults equipped to true', () => {
      const items = normalizeItems([
        { id: 'i1', name: 'Rapier', category: 'gear', quantity: 1, weapon: { kind: 'Rapier', damage: '1d8', properties: ['finesse'], mastery: 'vex' } },
      ]);
      expect(items[0].equipped).toBe(true);
      expect(items[0].weapon).toEqual({
        baseItem: null,
        kind: 'Rapier',
        category: 'simple',
        attackType: 'melee',
        damage: '1d8',
        versatileDamage: '',
        damageType: 'bludgeoning',
        range: null,
        properties: ['finesse'],
        mastery: 'vex',
        magicBonus: 0,
        ability: 'auto',
        proficient: 'auto',
        miscToHit: 0,
        miscDamage: 0,
        save: null,
      });
    });

    it('keeps an explicit unequipped state and clamps magic bonus', () => {
      const [item] = normalizeItems([
        { id: 'i1', name: 'Dagger', equipped: false, weapon: { baseItem: 'Dagger', magicBonus: 9, range: { normal: 20, long: 60 } } },
      ]);
      expect(item.equipped).toBe(false);
      expect(item.weapon.kind).toBe('Dagger');
      expect(item.weapon.magicBonus).toBe(3);
      expect(item.weapon.range).toEqual({ normal: 20, long: 60 });
    });

    it('leaves the damage type empty for weapons that deal no damage, like a Net', () => {
      const [net] = normalizeItems([{ id: 'n1', name: 'Net', weapon: { kind: 'Net', category: 'martial', attackType: 'ranged', damage: '' } }]);
      expect(net.weapon.damageType).toBeNull();
      const [club] = normalizeItems([{ id: 'c1', name: 'Club', weapon: { kind: 'Club', damage: '1d4' } }]);
      expect(club.weapon.damageType).toBe('bludgeoning');
    });

    it('keeps a long range typed before the normal range', () => {
      const [item] = normalizeItems([{ id: 'i1', name: 'Bow', weapon: { range: { normal: 0, long: 320 } } }]);
      expect(item.weapon.range).toEqual({ normal: 0, long: 320 });
      const [empty] = normalizeItems([{ id: 'i2', name: 'Club', weapon: { range: { normal: 0, long: 0 } } }]);
      expect(empty.weapon.range).toBeNull();
    });

    it('leaves non-weapon items untouched and drops invalid weapon values', () => {
      const rope = { id: 'i2', name: 'Rope', category: 'gear', quantity: 1 };
      const [cleanRope, broken] = normalizeItems([rope, { id: 'i3', name: 'Stick', weapon: 'yes', equipped: true }]);
      expect(cleanRope).toEqual(rope);
      expect(broken).toEqual({ id: 'i3', name: 'Stick' });
      expect(normalizeWeaponBlock(null)).toBeNull();
      expect(normalizeItems(undefined)).toEqual([]);
    });
  });

  it('loads weapon fields: items, weaponMastery, weaponsPanel and ruleset, and drops weaponMasteries', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      profiles: [
        {
          id: 'char_old',
          name: 'Old Hero',
          className: 'Fighter',
          level: 2,
          sheet: { items: [{ id: 'i1', name: 'Rope', quantity: 1 }] },
        },
        {
          id: 'char_new',
          name: 'New Hero',
          className: 'Fighter',
          level: 2,
          sheet: {
            ruleset: '2024',
            items: [{ id: 'i2', name: 'Rapier', weapon: { kind: 'Rapier' } }],
            weaponMastery: { kinds: ['Rapier', 'rapier', '', 'Longbow'], maxOverride: 2.7 },
            weaponsPanel: { hideUnequipped: true },
            weaponMasteries: [{ id: 'wm_1', name: 'Nick' }],
          },
        },
      ],
      activeId: 'char_old',
    }));

    const [oldChar, newChar] = loadCharacterProfiles().profiles;
    expect(oldChar.sheet.items).toEqual([{ id: 'i1', name: 'Rope', quantity: 1 }]);
    expect(oldChar.sheet.weaponMastery).toEqual({ kinds: [], maxOverride: null });
    expect(oldChar.sheet.weaponsPanel).toEqual({ hideUnequipped: false });
    expect(oldChar.sheet).not.toHaveProperty('ruleset');

    expect(newChar.sheet.ruleset).toBe('2024');
    expect(newChar.sheet.items[0].equipped).toBe(true);
    expect(newChar.sheet.items[0].weapon.kind).toBe('Rapier');
    expect(newChar.sheet.weaponMastery).toEqual({ kinds: ['Rapier', 'Longbow'], maxOverride: 2 });
    expect(newChar.sheet.weaponsPanel).toEqual({ hideUnequipped: true });
    expect(newChar.sheet).not.toHaveProperty('weaponMasteries');
  });

  it('normalizes missing vitals.speedNotes while preserving existing values on load', () => {
    const profileMissing = {
      id: 'char_old',
      name: 'Old Hero',
      className: 'Fighter',
      level: 2,
      sheet: {
        vitals: { hpCurrent: 18, hpMax: 18 },
      },
    };
    const profileWithData = {
      id: 'char_modern',
      name: 'Modern Hero',
      className: 'Rogue',
      level: 3,
      sheet: {
        vitals: {
          hpCurrent: 21,
          hpMax: 21,
          speeds: { walk: 30, fly: 30 },
          speedNotes: { fly: 'Cannot wear heavy armor.' },
        },
      },
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      profiles: [profileMissing, profileWithData],
      activeId: 'char_modern',
    }));

    const loaded = loadCharacterProfiles();
    expect(loaded.profiles[0].sheet.vitals.speedNotes).toEqual({});
    expect(loaded.profiles[1].sheet.vitals.speedNotes).toEqual({
      fly: 'Cannot wear heavy armor.',
    });
  });

  it('falls back non-plain-object vitals.speedNotes (null, array) to {} on load', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      profiles: [
        {
          id: 'char_null_notes',
          name: 'Null Notes',
          className: 'Fighter',
          level: 1,
          sheet: { vitals: { hpCurrent: 10, hpMax: 10, speedNotes: null } },
        },
        {
          id: 'char_array_notes',
          name: 'Array Notes',
          className: 'Fighter',
          level: 1,
          sheet: { vitals: { hpCurrent: 10, hpMax: 10, speedNotes: ['bad'] } },
        },
      ],
      activeId: 'char_null_notes',
    }));

    const loaded = loadCharacterProfiles();
    expect(loaded.profiles[0].sheet.vitals.speedNotes).toEqual({});
    expect(loaded.profiles[1].sheet.vitals.speedNotes).toEqual({});
  });

  it('populates default sheet data when loading legacy profiles lacking sheet property', () => {
    const legacyProfile = {
      id: 'char_legacy',
      name: 'Old Timer',
      className: 'Sorcerer',
      level: 3,
      spells: [],
      slotsUsed: {},
      customSlots: {},
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      profiles: [legacyProfile],
      activeId: 'char_legacy',
    }));

    const loaded = loadCharacterProfiles();
    expect(loaded.profiles[0].sheet).toBeDefined();
    expect(loaded.profiles[0].sheet.abilities.saveProficiencies).toEqual(['con', 'cha']);
    expect(loaded.profiles[0].sheet.vitals.hpCurrent).toBe(10);
  });

  it('returns empty profiles and null activeId when localStorage is empty', () => {
    const data = loadCharacterProfiles();
    expect(data.profiles).toEqual([]);
    expect(data.activeId).toBeNull();
  });

  it('saves and reloads profiles accurately', () => {
    const char = createDefaultProfile('Elminster');
    char.level = 5;
    saveCharacterProfiles({ profiles: [char], activeId: char.id });

    const loaded = loadCharacterProfiles();
    expect(loaded.profiles.length).toBe(1);
    expect(loaded.profiles[0].name).toBe('Elminster');
    expect(loaded.profiles[0].level).toBe(5);
    expect(loaded.activeId).toBe(char.id);
  });

  it('recovers with fallback when localStorage JSON is corrupted', () => {
    localStorage.setItem(STORAGE_KEY, '{invalid-json');
    const data = loadCharacterProfiles();
    expect(data.profiles).toEqual([]);
    expect(data.activeId).toBeNull();
  });

  it('loads and saves app settings including skipCopying option', () => {
    // Default when empty
    expect(loadAppSettings()).toEqual({ skipCopying: false });

    saveAppSettings({ skipCopying: true });
    expect(loadAppSettings()).toEqual({ skipCopying: true });

    // Fallback on invalid JSON
    localStorage.setItem(SETTINGS_KEY, 'invalid-json');
    expect(loadAppSettings()).toEqual({ skipCopying: false });
  });

  it('normalizes legacy vitals.speed into speeds object with walk', () => {
    const legacyVitals = { speed: 30 };
    const normalized = normalizeSpeeds(legacyVitals);
    expect(normalized).toEqual({ walk: 30 });
  });

  it('preserves existing vitals.speeds object with secondary modes', () => {
    const modernVitals = { speeds: { walk: 30, fly: 60 } };
    const normalized = normalizeSpeeds(modernVitals);
    expect(normalized).toEqual({ walk: 30, fly: 60 });
  });

  describe('normalizeHitDice', () => {
    it('normalizes single class character hit dice based on level and class', () => {
      const char = { className: 'Rogue', level: 5 };
      const vitals = {};
      const result = normalizeHitDice(vitals, char);
      expect(result.max).toBe(5);
      expect(result.current).toBe(5);
      expect(result.die).toBe('d8');
      expect(result.pools).toEqual({
        d8: { current: 5, max: 5, classNames: ['Rogue'] },
      });
    });

    it('normalizes multiclass character hit dice with separate pools', () => {
      const char = {
        className: 'Rogue',
        level: 5,
        classes: [
          { className: 'Rogue', level: 3 },
          { className: 'Fighter', level: 2 },
        ],
      };
      const vitals = {};
      const result = normalizeHitDice(vitals, char);
      expect(result.max).toBe(5);
      expect(result.current).toBe(5);
      expect(result.pools.d8).toEqual({ current: 3, max: 3, classNames: ['Rogue'] });
      expect(result.pools.d10).toEqual({ current: 2, max: 2, classNames: ['Fighter'] });
    });

    it('preserves spent hit dice across normalization', () => {
      const char = { className: 'Wizard', level: 4 };
      const vitals = {
        hitDice: {
          current: 2, // 2 spent out of 4
          max: 4,
          die: 'd6',
          pools: {
            d6: { current: 2, max: 4, classNames: ['Wizard'] },
          },
        },
      };
      const result = normalizeHitDice(vitals, char);
      expect(result.max).toBe(4);
      expect(result.current).toBe(2);
      expect(result.pools.d6.current).toBe(2);
      expect(result.pools.d6.max).toBe(4);
    });

    it('normalizes legacy vitals with static max:1 to character level', () => {
      const char = { className: 'Barbarian', level: 6 };
      const legacyVitals = {
        hitDice: { current: 1, max: 1, die: 'd6' }, // legacy default
      };
      const result = normalizeHitDice(legacyVitals, char);
      expect(result.max).toBe(6);
      expect(result.current).toBe(6);
      expect(result.die).toBe('d12');
      expect(result.pools.d12.max).toBe(6);
    });
  });

  describe('recoverHitDiceOnLongRest', () => {
    it('recovers half total level hit dice (minimum 1) on long rest', () => {
      // Level 5 character: Math.max(1, Math.floor(5 / 2)) = 2 dice recovered
      const hitDice = {
        current: 1,
        max: 5,
        die: 'd8',
        pools: {
          d8: { current: 1, max: 5, classNames: ['Rogue'] },
        },
      };
      const result = recoverHitDiceOnLongRest(hitDice, 5);
      expect(result.current).toBe(3);
      expect(result.pools.d8.current).toBe(3);
    });

    it('guarantees minimum 1 die recovered for level 1 character', () => {
      const hitDice = {
        current: 0,
        max: 1,
        die: 'd6',
        pools: {
          d6: { current: 0, max: 1, classNames: ['Wizard'] },
        },
      };
      const result = recoverHitDiceOnLongRest(hitDice, 1);
      expect(result.current).toBe(1);
      expect(result.pools.d6.current).toBe(1);
    });

    it('recovers larger die first for multiclass character', () => {
      // Level 5: Barbarian 3 (d12) / Rogue 2 (d8). 2 dice recovered.
      // Both pools empty: should recover 2 d12s first.
      const hitDice = {
        current: 0,
        max: 5,
        die: 'd12',
        pools: {
          d8: { current: 0, max: 2, classNames: ['Rogue'] },
          d12: { current: 0, max: 3, classNames: ['Barbarian'] },
        },
      };
      const result = recoverHitDiceOnLongRest(hitDice, 5);
      expect(result.current).toBe(2);
      expect(result.pools.d12.current).toBe(2);
      expect(result.pools.d8.current).toBe(0);
    });

    it('does not exceed maximum hit dice capacity', () => {
      const hitDice = {
        current: 4,
        max: 5,
        die: 'd10',
        pools: {
          d10: { current: 4, max: 5, classNames: ['Fighter'] },
        },
      };
      // Can only recover 1 to hit max 5, even if budget is 2
      const result = recoverHitDiceOnLongRest(hitDice, 5);
      expect(result.current).toBe(5);
      expect(result.pools.d10.current).toBe(5);
    });
  });

  describe('deletedIds tracking', () => {
    it('returns empty object when no deleted ids exist', () => {
      expect(loadDeletedIds()).toEqual({});
    });

    it('saves deleted ID with timestamp and checks isDeletedId', () => {
      saveDeletedId('char-1', 1000);
      expect(loadDeletedIds()).toEqual({ 'char-1': 1000 });

      // Older timestamp or equal is considered deleted
      expect(isDeletedId('char-1', 500)).toBe(true);
      expect(isDeletedId('char-1', 1000)).toBe(true);
      expect(isDeletedId('char-1', '1970-01-01T00:00:01.000Z')).toBe(true);

      // Newer timestamp is NOT considered deleted (resurrected with update)
      expect(isDeletedId('char-1', 1500)).toBe(false);

      // Non-deleted ID returns false
      expect(isDeletedId('char-2', 500)).toBe(false);
    });

    it('allows removing a deleted ID', () => {
      saveDeletedId('char-1');
      expect(isDeletedId('char-1')).toBe(true);
      removeDeletedId('char-1');
      expect(isDeletedId('char-1')).toBe(false);
    });
  });
});
