import { describe, it, expect } from 'vitest';
import {
  parseWeaponFromBase,
  parseNamedMagicWeapon,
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

describe('parseNamedMagicWeapon', () => {
  const GREATSWORD_PHB = { name: 'Greatsword', source: 'PHB', type: 'M', weaponCategory: 'martial', property: ['H', '2H'], dmg1: '2d6', dmgType: 'S', weapon: true };
  const GREATSWORD_XPHB = { ...GREATSWORD_PHB, source: 'XPHB', type: 'M|XPHB', property: ['H|XPHB', '2H|XPHB'], mastery: ['Graze|XPHB'] };
  const BASES = [LONGSWORD, GREATSWORD_PHB, GREATSWORD_XPHB, { name: 'Breastplate', source: 'XPHB', type: 'MA|XPHB', armor: true }];

  it('takes stats, base weapon and bonus from a named magic weapon', () => {
    const swordOfAnswering = { name: 'Sword of Answering', source: 'XDMG', baseItem: 'longsword|xphb', type: 'M|XPHB', weaponCategory: 'martial', property: ['V|XPHB'], mastery: ['Sap|XPHB'], dmg1: '1d8', dmgType: 'S', dmg2: '1d10', bonusWeapon: '+3' };
    expect(parseNamedMagicWeapon(swordOfAnswering, BASES)).toEqual({
      kind: 'Longsword',
      baseItem: 'Longsword',
      category: 'martial',
      attackType: 'melee',
      damage: '1d8',
      versatileDamage: '1d10',
      damageType: 'slashing',
      range: null,
      properties: ['versatile'],
      mastery: 'sap',
      magicBonus: 3,
    });
  });

  it('borrows mastery from the 2024 base weapon for legacy items', () => {
    const blackrazor = { name: 'Blackrazor', source: 'DMG', baseItem: 'greatsword|phb', type: 'M', weaponCategory: 'martial', property: ['H', '2H'], dmg1: '2d6', dmgType: 'S', bonusWeapon: '+3' };
    expect(parseNamedMagicWeapon(blackrazor, BASES)).toMatchObject({
      kind: 'Greatsword',
      baseItem: 'Greatsword',
      damage: '2d6',
      properties: ['heavy', 'two-handed'],
      mastery: 'graze',
      magicBonus: 3,
    });
  });

  it('defaults the bonus to 0 and fills missing stats from the base weapon', () => {
    const plain = { name: 'Flame Tongue Longsword', source: 'X', baseItem: 'longsword|xphb', type: 'M|XPHB' };
    expect(parseNamedMagicWeapon(plain, BASES)).toMatchObject({ baseItem: 'Longsword', damage: '1d8', mastery: 'sap', magicBonus: 0 });
  });

  it('treats magic staves without a base item as quarterstaffs', () => {
    const quarterstaff = { name: 'Quarterstaff', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'simple', property: ['V|XPHB'], mastery: ['Topple|XPHB'], dmg1: '1d6', dmg2: '1d8', dmgType: 'B', weapon: true };
    const blackstaff = { name: 'Blackstaff', source: 'WDH', weaponCategory: 'simple', property: ['V'], dmg1: '1d6', dmgType: 'B', dmg2: '1d8', bonusWeapon: '+2', staff: true };
    expect(parseNamedMagicWeapon(blackstaff, [...BASES, quarterstaff])).toMatchObject({
      kind: 'Quarterstaff',
      baseItem: 'Quarterstaff',
      mastery: 'topple',
      magicBonus: 2,
    });
  });

  it('keeps one-off weapons as their own kind', () => {
    const ironBall = { name: 'Iron Ball', source: 'X', type: 'R', weaponCategory: 'simple', property: ['T'], dmg1: '1d4', dmgType: 'B' };
    expect(parseNamedMagicWeapon(ironBall, BASES)).toMatchObject({ kind: 'Iron Ball', baseItem: null, magicBonus: 0 });
  });

  it('returns null for base items, armor and non-weapons', () => {
    expect(parseNamedMagicWeapon({ ...LONGSWORD, _isBase: true }, BASES)).toBeNull();
    expect(parseNamedMagicWeapon({ name: 'Adamantine Breastplate', baseItem: 'breastplate|xphb', type: 'MA|XPHB' }, BASES)).toBeNull();
    expect(parseNamedMagicWeapon({ name: 'Bag of Holding', type: 'W' }, BASES)).toBeNull();
    // Generic variants (`+1 Weapon`) only carry a weapon flag; they keep `weaponVariant` instead.
    expect(parseNamedMagicWeapon({ name: '+1 Weapon', type: 'Weapon', weapon: true, _magicBonus: 1 }, BASES)).toBeNull();
  });
});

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
