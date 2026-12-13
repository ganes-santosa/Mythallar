import { describe, it, expect } from 'vitest';
import {
  STANDARD_WEAPON_MASTERIES,
  findStandardMastery,
  normalizeWeaponMasteries,
} from './weaponMasteries';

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

  it('finds standard masteries case-insensitively and normalizes saved entries', () => {
    expect(findStandardMastery('nick')?.name).toBe('Nick');
    expect(findStandardMastery('  VEX ')?.name).toBe('Vex');
    expect(findStandardMastery('Unknown')).toBeNull();
    expect(findStandardMastery('')).toBeNull();
    expect(normalizeWeaponMasteries([
      'Vex',
      { id: 'wm_1', name: 'Nick', weapons: 'Scimitar', note: 'Extra attack', color: 'amber' },
      null,
    ])).toEqual([
      expect.objectContaining({ name: 'Vex', weapons: '', color: 'none' }),
      { id: 'wm_1', name: 'Nick', weapons: 'Scimitar', note: 'Extra attack', color: 'amber' },
    ]);
    expect(normalizeWeaponMasteries(null)).toEqual([]);
    expect(normalizeWeaponMasteries(undefined)).toEqual([]);
  });

  it('resolves duplicate ID collisions and filters out whitespace-only entries', () => {
    const normalized = normalizeWeaponMasteries([
      'Vex',
      'Vex',
      '   ',
      { id: 'wm_dup', name: 'Nick', weapons: 'Dagger' },
      { id: 'wm_dup', name: 'Push', weapons: 'Pike' },
      { name: '   ' },
    ]);

    expect(normalized).toHaveLength(4);
    expect(normalized.map((m) => m.id)).toEqual(['wm_vex', 'wm_vex_2', 'wm_dup', 'wm_dup_2']);
    expect(normalized.map((m) => m.name)).toEqual(['Vex', 'Vex', 'Nick', 'Push']);
  });
});
