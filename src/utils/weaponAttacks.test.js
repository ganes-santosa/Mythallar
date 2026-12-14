import { describe, it, expect } from 'vitest';
import {
  resolveAttackAbility,
  isWeaponProficient,
  formatDamage,
  formatWeaponRange,
  computeWeaponAttack,
  computeUnarmedStrike,
  getAutoMasteryMax,
  getAutoMasteryMaxForSheet,
  getMasteryMax,
  canMasterWeapons,
  isKindMastered,
  getWeaponTags,
} from './weaponAttacks';

const RAPIER = { kind: 'Rapier', category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: '', damageType: 'piercing', range: null, properties: ['finesse'], mastery: 'vex', magicBonus: 0, ability: 'auto', proficient: 'auto', miscToHit: 0, miscDamage: 0, save: null };
const LONGSWORD = { ...RAPIER, kind: 'Longsword', damage: '1d8', versatileDamage: '1d10', damageType: 'slashing', properties: ['versatile'], mastery: 'sap' };
const SHORTBOW = { ...RAPIER, kind: 'Shortbow', category: 'simple', attackType: 'ranged', damage: '1d6', range: { normal: 80, long: 320 }, properties: ['ammunition', 'two-handed'], mastery: 'vex' };
const HANDAXE = { ...RAPIER, kind: 'Handaxe', category: 'simple', damage: '1d6', damageType: 'slashing', range: { normal: 20, long: 60 }, properties: ['light', 'thrown'], mastery: 'vex' };
const GLAIVE = { ...RAPIER, kind: 'Glaive', damage: '1d10', damageType: 'slashing', properties: ['heavy', 'reach', 'two-handed'], mastery: 'graze' };

const makeSheet = (overrides = {}) => ({
  abilities: { str: 16, dex: 12, con: 10, int: 10, wis: 10, cha: 10, scoreBonuses: {} },
  feats: [],
  proficiencies: { weapons: ['Simple Weapons', 'Martial Weapons'] },
  weaponMastery: { kinds: [], maxOverride: null },
  ...overrides,
});

describe('resolveAttackAbility', () => {
  const abilities = { str: 16, dex: 12 };
  it('uses STR for melee and DEX for ranged', () => {
    expect(resolveAttackAbility(LONGSWORD, abilities)).toBe('str');
    expect(resolveAttackAbility(SHORTBOW, abilities)).toBe('dex');
  });
  it('picks the higher of STR and DEX for finesse', () => {
    expect(resolveAttackAbility(RAPIER, { str: 16, dex: 12 })).toBe('str');
    expect(resolveAttackAbility(RAPIER, { str: 10, dex: 18 })).toBe('dex');
  });
  it('keeps STR for thrown melee weapons without finesse', () => {
    expect(resolveAttackAbility(HANDAXE, { str: 10, dex: 18 })).toBe('str');
  });
  it('honours an explicit ability override', () => {
    expect(resolveAttackAbility({ ...LONGSWORD, ability: 'cha' }, abilities)).toBe('cha');
  });
});

describe('isWeaponProficient', () => {
  it('matches simple and martial categories in any wording', () => {
    expect(isWeaponProficient(HANDAXE, ['Simple Weapons'])).toBe(true);
    expect(isWeaponProficient(RAPIER, ['martial'])).toBe(true);
    expect(isWeaponProficient(LONGSWORD, ['Simple Weapons'])).toBe(false);
  });
  it('matches specific weapon kinds, singular or plural', () => {
    expect(isWeaponProficient(RAPIER, ['Rapiers'])).toBe(true);
    expect(isWeaponProficient(RAPIER, ['rapier'])).toBe(true);
    expect(isWeaponProficient(LONGSWORD, ['Rapiers'])).toBe(false);
  });
  it('treats improvised weapons as proficient only with an Improvised Weapons entry', () => {
    const chairLeg = { ...HANDAXE, category: 'improvised', kind: 'Chair Leg' };
    expect(isWeaponProficient(chairLeg, ['Simple Weapons', 'Martial Weapons'])).toBe(false);
    expect(isWeaponProficient(chairLeg, ['Improvised Weapons'])).toBe(true);
  });
  it('honours yes and no overrides', () => {
    expect(isWeaponProficient({ ...LONGSWORD, proficient: 'yes' }, [])).toBe(true);
    expect(isWeaponProficient({ ...RAPIER, proficient: 'no' }, ['martial'])).toBe(false);
  });
});

describe('formatDamage', () => {
  it('formats positive, zero and negative bonuses', () => {
    expect(formatDamage('1d8', 3)).toBe('1d8+3');
    expect(formatDamage('1d8', 0)).toBe('1d8');
    expect(formatDamage('1d8', -1)).toBe('1d8-1');
  });
  it('returns an em dash when there are no dice', () => {
    expect(formatDamage(null, 3)).toBe('—');
    expect(formatDamage('', 0)).toBe('—');
  });
});

describe('formatWeaponRange', () => {
  it('formats melee reach', () => {
    expect(formatWeaponRange(RAPIER)).toEqual({ primary: '5 ft.', secondary: 'Reach' });
    expect(formatWeaponRange(GLAIVE)).toEqual({ primary: '10 ft.', secondary: 'Reach' });
  });
  it('formats ranged and thrown distances', () => {
    expect(formatWeaponRange(SHORTBOW)).toEqual({ primary: '80', secondary: '(320)' });
    expect(formatWeaponRange(HANDAXE)).toEqual({ primary: '20', secondary: '(60)' });
  });
});

describe('computeWeaponAttack', () => {
  it('adds ability, proficiency, magic and misc bonuses to hit and damage', () => {
    const item = { name: 'Longsword, +1', weapon: { ...LONGSWORD, magicBonus: 1, miscToHit: 1, miscDamage: 2 } };
    const result = computeWeaponAttack(item, makeSheet(), 1);
    expect(result.toHit).toBe(3 + 2 + 1 + 1);
    expect(result.saveDc).toBeNull();
    expect(result.damage).toBe('1d8+6');
    expect(result.versatileDamage).toBe('1d10+6');
    expect(result.damageType).toBe('slashing');
    expect(result.ability).toBe('str');
    expect(result.proficient).toBe(true);
  });

  it('drops proficiency when not proficient', () => {
    const item = { name: 'Longsword', weapon: LONGSWORD };
    const result = computeWeaponAttack(item, makeSheet({ proficiencies: { weapons: ['Simple Weapons'] } }), 1);
    expect(result.toHit).toBe(3);
    expect(result.proficient).toBe(false);
  });

  it('applies the 2024 Rogue conditional proficiency and reports its source', () => {
    const item = { name: 'Rapier', weapon: RAPIER };
    const sheet = makeSheet({ proficiencies: { weapons: ['Simple Weapons', 'Martial Weapons That Have the Finesse or Light Property'] } });
    const result = computeWeaponAttack(item, sheet, 1);
    expect(result.proficient).toBe(true);
    expect(result.proficiencySource).toBe('Martial Weapons That Have the Finesse or Light Property');
  });

  it('applies improvised weapon proficiency from Tavern Brawler', () => {
    const item = { name: 'Chair Leg', weapon: { ...HANDAXE, category: 'improvised', kind: 'Chair Leg' } };
    const sheet = makeSheet({ feats: [{ name: 'Tavern Brawler', description: 'You have proficiency with improvised weapons.' }] });
    const result = computeWeaponAttack(item, sheet, 1);
    expect(result.proficient).toBe(true);
    expect(result.proficiencySource).toBe('Tavern Brawler');
    expect(result.toHit).toBe(3 + 2);
  });

  it('includes feat ability bonuses', () => {
    const item = { name: 'Longsword', weapon: LONGSWORD };
    const sheet = makeSheet({ feats: [{ name: 'Strength Feat', statModifiers: { str: 2 } }] });
    expect(computeWeaponAttack(item, sheet, 1).toHit).toBe(4 + 2);
  });

  it('uses a save DC instead of an attack roll when save is set', () => {
    const item = { name: 'Net', weapon: { ...SHORTBOW, damage: null, save: { ability: 'dex' } } };
    const sheet = makeSheet({ abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10, scoreBonuses: {} } });
    const result = computeWeaponAttack(item, sheet, 5);
    expect(result.toHit).toBeNull();
    expect(result.saveDc).toBe(8 + 2 + 3);
    expect(result.damage).toBe('—');
  });

  it('returns null for items without weapon data', () => {
    expect(computeWeaponAttack({ name: 'Rope' }, makeSheet(), 1)).toBeNull();
  });
});

describe('computeUnarmedStrike', () => {
  it('uses STR plus proficiency to hit and 1 + STR for damage', () => {
    const result = computeUnarmedStrike(makeSheet(), 1);
    expect(result.toHit).toBe(3 + 2);
    expect(result.damage).toBe('4');
    expect(result.damageType).toBe('bludgeoning');
    expect(result.range).toEqual({ primary: '5 ft.', secondary: 'Reach' });
  });
  it('never shows negative damage', () => {
    const sheet = makeSheet({ abilities: { str: 6, dex: 10, con: 10, int: 10, wis: 10, cha: 10, scoreBonuses: {} } });
    expect(computeUnarmedStrike(sheet, 1).damage).toBe('0');
  });
});

describe('getWeaponTags', () => {
  const labels = (weapon) => getWeaponTags(weapon).map((t) => t.label);

  it('lists a catalogue weapon as tags, one per property', () => {
    expect(labels(RAPIER)).toEqual(['Martial Melee', '1d8 Piercing', 'Finesse', 'Mastery: Vex']);
    expect(labels(SHORTBOW)).toEqual(['Simple Ranged', '1d6 Piercing', 'Range 80/320', 'Ammunition', 'Two-Handed', 'Mastery: Vex']);
  });
  it('includes versatile damage, magic bonus and save', () => {
    expect(labels({ ...LONGSWORD, magicBonus: 1 })).toEqual(['Martial Melee', '+1', '1d8 / 1d10 Slashing', 'Versatile', 'Mastery: Sap']);
    expect(labels({ ...SHORTBOW, damage: '', mastery: null, properties: [], save: { ability: 'dex' } })).toEqual(['Simple Ranged', 'Range 80/320', 'DEX Save']);
  });
  it('puts the mastery rules text on the mastery tag', () => {
    const mastery = getWeaponTags(RAPIER).find((t) => t.label === 'Mastery: Vex');
    expect(mastery.title).toMatch(/^Vex: If you hit/);
  });
  it('returns no tags without a weapon', () => {
    expect(getWeaponTags(null)).toEqual([]);
  });
});

describe('weapon mastery counts', () => {
  it('follows the 2024 class tables', () => {
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 1 }])).toBe(3);
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 4 }])).toBe(4);
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 10 }])).toBe(5);
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 16 }])).toBe(6);
    expect(getAutoMasteryMax([{ className: 'Barbarian', level: 4 }])).toBe(3);
    expect(getAutoMasteryMax([{ className: 'Barbarian', level: 10 }])).toBe(4);
    expect(getAutoMasteryMax([{ className: 'Paladin', level: 20 }])).toBe(2);
    expect(getAutoMasteryMax([{ className: 'Wizard', level: 20 }])).toBe(0);
  });
  it('takes the highest class value for multiclass characters', () => {
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 5 }, { className: 'Rogue', level: 3 }])).toBe(4);
  });
  it('returns 0 for 2014 characters and handles bad input', () => {
    expect(getAutoMasteryMax([{ className: 'Fighter', level: 5 }], '2014')).toBe(0);
    expect(getAutoMasteryMax(undefined)).toBe(0);
  });
  it('lets the sheet override the automatic count', () => {
    const classes = [{ className: 'Fighter', level: 1 }];
    expect(getMasteryMax(makeSheet(), classes)).toBe(3);
    expect(getMasteryMax(makeSheet({ weaponMastery: { kinds: [], maxOverride: 1 } }), classes)).toBe(1);
    expect(getMasteryMax(makeSheet({ weaponMastery: { kinds: [], maxOverride: 0 } }), classes)).toBe(0);
  });
  it('applies mastery UI to every character, 2014 ones included as a house rule', () => {
    const wizard = [{ className: 'Wizard', level: 5 }];
    expect(canMasterWeapons(makeSheet(), [{ className: 'Fighter', level: 1 }])).toBe(true);
    expect(canMasterWeapons(makeSheet(), wizard)).toBe(true);
    expect(canMasterWeapons(makeSheet(), wizard, '2014')).toBe(true);
    // 2014 characters start at 0 and set their max by hand
    expect(getMasteryMax(makeSheet(), [{ className: 'Fighter', level: 5 }], '2014')).toBe(0);
    expect(getMasteryMax(makeSheet({ weaponMastery: { kinds: [], maxOverride: 2 } }), wizard, '2014')).toBe(2);
  });
  it('adds one mastery for the 2024 Weapon Master feat', () => {
    const wizard = [{ className: 'Wizard', level: 5 }];
    const feats = [{ name: 'Weapon Master', source: 'XPHB' }];
    expect(getMasteryMax(makeSheet({ feats }), wizard)).toBe(1);
    expect(getMasteryMax(makeSheet({ feats }), [{ className: 'Fighter', level: 1 }])).toBe(4);
    expect(getAutoMasteryMaxForSheet(makeSheet({ feats }), wizard)).toBe(1);
    // The 2014 feat grants proficiencies, not mastery
    expect(getMasteryMax(makeSheet({ feats }), wizard, '2014')).toBe(0);
    expect(getMasteryMax(makeSheet({ feats: [{ name: 'Weapon Master', source: 'PHB' }] }), wizard)).toBe(0);
  });
  it('checks mastered kinds case-insensitively', () => {
    const sheet = makeSheet({ weaponMastery: { kinds: ['Rapier'], maxOverride: null } });
    expect(isKindMastered('rapier', sheet)).toBe(true);
    expect(isKindMastered('Longsword', sheet)).toBe(false);
    expect(isKindMastered('', sheet)).toBe(false);
  });
});
