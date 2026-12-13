import { describe, it, expect } from 'vitest';
import {
  parseWeaponFromBase,
  parseVariantMagicBonus,
  singularizeWeaponName,
  findBaseWeapon,
  WEAPON_PROPERTIES,
  DAMAGE_TYPES,
} from './weaponCatalogue';

const RAPIER = { name: 'Rapier', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'martial', property: ['F|XPHB'], mastery: ['Vex|XPHB'], dmg1: '1d8', dmgType: 'P', weapon: true };
const LONGSWORD = { name: 'Longsword', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'martial', property: ['V|XPHB'], mastery: ['Sap|XPHB'], dmg1: '1d8', dmg2: '1d10', dmgType: 'S', weapon: true };
const LONGBOW = { name: 'Longbow', source: 'XPHB', type: 'R|XPHB', weaponCategory: 'martial', property: ['A|XPHB', 'H|XPHB', '2H|XPHB'], mastery: ['Slow|XPHB'], range: '150/600', dmg1: '1d8', dmgType: 'P', weapon: true };
const NET_2014 = { name: 'Net', source: 'PHB', type: 'R', weaponCategory: 'martial', property: ['S', 'T'], range: '5/15', weapon: true };
const DAGGER = { name: 'Dagger', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'simple', property: ['F|XPHB', 'L|XPHB', 'T|XPHB'], mastery: ['Nick|XPHB'], range: '20/60', dmg1: '1d4', dmgType: 'P', weapon: true };

describe('parseWeaponFromBase', () => {
  it('parses a finesse melee weapon', () => {
    expect(parseWeaponFromBase(RAPIER)).toEqual({
      kind: 'Rapier',
      category: 'martial',
      attackType: 'melee',
      damage: '1d8',
      versatileDamage: null,
      damageType: 'piercing',
      range: null,
      properties: ['finesse'],
      mastery: 'vex',
    });
  });

  it('parses versatile damage', () => {
    expect(parseWeaponFromBase(LONGSWORD)).toMatchObject({
      versatileDamage: '1d10',
      damageType: 'slashing',
      properties: ['versatile'],
      mastery: 'sap',
    });
  });

  it('parses ranged weapons with range and multiple properties', () => {
    expect(parseWeaponFromBase(LONGBOW)).toMatchObject({
      attackType: 'ranged',
      range: { normal: 150, long: 600 },
      properties: ['ammunition', 'heavy', 'two-handed'],
    });
  });

  it('keeps thrown range on melee weapons', () => {
    expect(parseWeaponFromBase(DAGGER)).toMatchObject({
      attackType: 'melee',
      range: { normal: 20, long: 60 },
      properties: ['finesse', 'light', 'thrown'],
      mastery: 'nick',
    });
  });

  it('handles 2014 weapons without damage or mastery', () => {
    expect(parseWeaponFromBase(NET_2014)).toMatchObject({
      damage: null,
      damageType: null,
      mastery: null,
      properties: ['special', 'thrown'],
      range: { normal: 5, long: 15 },
    });
  });

  it('returns null for non-weapons', () => {
    expect(parseWeaponFromBase({ name: 'Rope', type: 'G' })).toBeNull();
    expect(parseWeaponFromBase(null)).toBeNull();
  });
});

describe('weapon catalogue helpers', () => {
  it('exposes property and damage type tables', () => {
    expect(WEAPON_PROPERTIES.find((p) => p.abbr === '2H')).toMatchObject({ id: 'two-handed', label: 'Two-Handed' });
    expect(DAMAGE_TYPES.find((d) => d.abbr === 'P')).toMatchObject({ id: 'piercing', label: 'Piercing', short: 'Prc' });
  });

  it('reads magic bonus from variants', () => {
    expect(parseVariantMagicBonus({ inherits: { bonusWeapon: '+2' } })).toBe(2);
    expect(parseVariantMagicBonus({ bonusWeapon: '+1' })).toBe(1);
    expect(parseVariantMagicBonus({ inherits: {} })).toBe(0);
    expect(parseVariantMagicBonus(undefined)).toBe(0);
  });

  it('singularizes starting equipment names', () => {
    expect(singularizeWeaponName('Handaxes')).toBe('Handaxe');
    expect(singularizeWeaponName('Javelins')).toBe('Javelin');
    expect(singularizeWeaponName('Darts')).toBe('Dart');
    expect(singularizeWeaponName('Rapier')).toBe('Rapier');
    expect(singularizeWeaponName('Glass')).toBe('Glass');
  });

  it('finds base weapons preferring XPHB', () => {
    const catalogue = [
      { name: 'Handaxe', source: 'PHB', weapon: { kind: 'Handaxe', mastery: null } },
      { name: 'Handaxe', source: 'XPHB', weapon: { kind: 'Handaxe', mastery: 'vex' } },
      { name: 'Rope', source: 'XPHB' },
    ];
    expect(findBaseWeapon('handaxes', catalogue)?.source).toBe('XPHB');
    expect(findBaseWeapon('Handaxe', catalogue, { preferSource: 'PHB' })?.source).toBe('PHB');
    expect(findBaseWeapon('Rope', catalogue)).toBeNull();
    expect(findBaseWeapon('', catalogue)).toBeNull();
  });
});
