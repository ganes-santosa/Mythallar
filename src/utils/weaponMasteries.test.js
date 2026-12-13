import { describe, it, expect } from 'vitest';
import {
  STANDARD_WEAPON_MASTERIES,
  findStandardMastery,
} from './weaponMasteries';
import * as weaponMasteriesModule from './weaponMasteries';

describe('weaponMasteries', () => {
  it('exposes all 8 standard 2024 weapon masteries with descriptions', () => {
    expect(STANDARD_WEAPON_MASTERIES.map((m) => m.name)).toEqual([
      'Cleave', 'Graze', 'Nick', 'Push', 'Sap', 'Slow', 'Topple', 'Vex',
    ]);
    for (const m of STANDARD_WEAPON_MASTERIES) {
      expect(typeof m.id).toBe('string');
      expect(m.id.length).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(20);
    }
  });

  it('finds standard masteries case-insensitively', () => {
    expect(findStandardMastery('nick')?.name).toBe('Nick');
    expect(findStandardMastery('  VEX ')?.name).toBe('Vex');
    expect(findStandardMastery('Unknown')).toBeNull();
    expect(findStandardMastery('')).toBeNull();
  });

  it('no longer exports the removed Features masteries normalizer', () => {
    expect(weaponMasteriesModule.normalizeWeaponMasteries).toBeUndefined();
  });
});
