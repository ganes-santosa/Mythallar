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
  isWeaponItemMastered,
  toggleWeaponItemMastery,
  getWeaponTags,
  getMasteryEligibility,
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

  it('explains damage with a breakdown of every bonus', () => {
    const item = { name: 'Longsword, +1', weapon: { ...LONGSWORD, magicBonus: 1 } };
    expect(computeWeaponAttack(item, makeSheet(), 1).damageNote).toBe('1d8 + 3 STR + 1 Magic');
    // A +0 modifier still shows, so it's clear it was counted
    const weak = makeSheet({ abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, scoreBonuses: {} } });
    expect(computeWeaponAttack({ name: 'Longsword', weapon: LONGSWORD }, weak, 1).damageNote).toBe('1d8 + 0 STR');
  });
});

describe('fighting style feats', () => {
  const withStyle = (name) => makeSheet({ feats: [{ name }] });

  it('Dueling adds +2 damage to one-handed melee weapons, but not two-handed or versatile two-handed use', () => {
    const sheet = withStyle('Dueling');
    const longsword = computeWeaponAttack({ name: 'Longsword', weapon: LONGSWORD }, sheet, 1);
    expect(longsword.damage).toBe('1d8+5');
    expect(longsword.versatileDamage).toBe('1d10+3');
    expect(longsword.damageNote).toBe('1d8 + 3 STR + 2 Dueling (no other weapon in hand)');
    expect(longsword.toHit).toBe(3 + 2);

    const glaive = computeWeaponAttack({ name: 'Glaive', weapon: GLAIVE }, sheet, 1);
    expect(glaive.damage).toBe('1d10+3');
    expect(computeWeaponAttack({ name: 'Shortbow', weapon: SHORTBOW }, sheet, 1).damage).toBe('1d6+1');
  });

  it('matches the style however the feat is named', () => {
    expect(computeWeaponAttack({ name: 'Rapier', weapon: RAPIER }, withStyle('Fighting Style: Dueling'), 1).damage).toBe('1d8+5');
    expect(computeWeaponAttack({ name: 'Rapier', weapon: RAPIER }, withStyle(' dueling '), 1).damage).toBe('1d8+5');
  });

  it('Archery adds +2 to hit with ranged weapons only', () => {
    const sheet = withStyle('Archery');
    const bow = computeWeaponAttack({ name: 'Shortbow', weapon: SHORTBOW }, sheet, 1);
    expect(bow.toHit).toBe(1 + 2 + 2);
    expect(bow.toHitNote).toBe('+1 DEX + 2 Proficiency + 2 Archery');
    expect(bow.damage).toBe('1d6+1');
    expect(computeWeaponAttack({ name: 'Longsword', weapon: LONGSWORD }, sheet, 1).toHit).toBe(3 + 2);
  });

  it('Thrown Weapon Fighting adds +2 damage when a thrown weapon is thrown', () => {
    const sheet = withStyle('Thrown Weapon Fighting');
    const handaxe = computeWeaponAttack({ name: 'Handaxe', weapon: HANDAXE }, sheet, 1);
    // A melee weapon you can throw: the melee hit stays, the thrown hit gets its own line
    expect(handaxe.damage).toBe('1d6+3');
    expect(handaxe.thrownDamage).toBe('1d6+5');
    expect(handaxe.thrownNote).toBe('1d6 + 3 STR + 2 Thrown Weapon Fighting');
    // A ranged weapon with Thrown (Dart) is always thrown
    const dart = { ...SHORTBOW, kind: 'Dart', damage: '1d4', properties: ['finesse', 'thrown'] };
    const dartAttack = computeWeaponAttack({ name: 'Dart', weapon: dart }, sheet, 1);
    expect(dartAttack.damage).toBe('1d4+5');
    expect(dartAttack.thrownDamage).toBeNull();
  });

  it('keeps Dueling on a melee weapon that is thrown (still one weapon in one hand)', () => {
    const handaxe = computeWeaponAttack({ name: 'Handaxe', weapon: HANDAXE }, withStyle('Dueling'), 1);
    expect(handaxe.damage).toBe('1d6+5');
    expect(handaxe.thrownDamage).toBeNull();
    // A ranged weapon with Thrown (Dart) is not a melee weapon, so no Dueling
    const dart = { ...SHORTBOW, kind: 'Dart', damage: '1d4', properties: ['finesse', 'thrown'] };
    expect(computeWeaponAttack({ name: 'Dart', weapon: dart }, withStyle('Dueling'), 1).damage).toBe('1d4+3');
  });

  it('has no thrown line when throwing changes nothing', () => {
    expect(computeWeaponAttack({ name: 'Handaxe', weapon: HANDAXE }, makeSheet(), 1).thrownDamage).toBeNull();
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

  it('explains the damage', () => {
    expect(computeUnarmedStrike(makeSheet(), 1).damageNote).toBe('1 + 3 STR');
  });

  describe('Monk Martial Arts', () => {
    const dexMonk = makeSheet({ abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10, scoreBonuses: {} } });
    const monk = (level, ruleset = '2024', extra = []) => ({ classes: [{ className: 'Monk', level }, ...extra], ruleset });

    it('uses the Martial Arts die and the better of STR or DEX (2024)', () => {
      const result = computeUnarmedStrike(dexMonk, 1, monk(1));
      expect(result.damage).toBe('1d6+3');
      expect(result.toHit).toBe(3 + 2);
      expect(result.ability).toBe('dex');
      expect(result.damageNote).toBe('1d6 Martial Arts + 3 DEX');
      // A stronger monk keeps STR
      expect(computeUnarmedStrike(makeSheet(), 1, monk(1)).ability).toBe('str');
    });

    it('grows the die with Monk level, counting only Monk levels', () => {
      expect(computeUnarmedStrike(dexMonk, 5, monk(5)).damage).toBe('1d8+3');
      expect(computeUnarmedStrike(dexMonk, 11, monk(11)).damage).toBe('1d10+3');
      expect(computeUnarmedStrike(dexMonk, 17, monk(17)).damage).toBe('1d12+3');
      expect(computeUnarmedStrike(dexMonk, 6, monk(4, '2024', [{ className: 'Fighter', level: 2 }])).damage).toBe('1d6+3');
    });

    it('uses the 2014 dice for 2014 characters', () => {
      expect(computeUnarmedStrike(dexMonk, 1, monk(1, '2014')).damage).toBe('1d4+3');
      expect(computeUnarmedStrike(dexMonk, 17, monk(17, '2014')).damage).toBe('1d10+3');
    });

    it('leaves non-Monks with 1 + STR', () => {
      expect(computeUnarmedStrike(dexMonk, 1, { classes: [{ className: 'Fighter', level: 1 }] }).damage).toBe('1');
    });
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
  it('leaves out the mastery tag when asked', () => {
    expect(getWeaponTags(RAPIER, { omitMastery: true }).map((t) => t.label)).toEqual(['Martial Melee', '1d8 Piercing', 'Finesse']);
  });
});

describe('isWeaponItemMastered', () => {
  const sheet = makeSheet({ weaponMastery: { kinds: ['Quarterstaff'], maxOverride: null } });
  it('matches the weapon kind, then base item, then name', () => {
    expect(isWeaponItemMastered({ name: 'Staff of Power', weapon: { ...RAPIER, kind: 'Quarterstaff' } }, sheet)).toBe(true);
    expect(isWeaponItemMastered({ name: 'Staff', weapon: { ...RAPIER, kind: '', baseItem: 'Quarterstaff' } }, sheet)).toBe(true);
    expect(isWeaponItemMastered({ name: 'Quarterstaff', weapon: { ...RAPIER, kind: '' } }, sheet)).toBe(true);
    expect(isWeaponItemMastered({ name: 'Rapier', weapon: RAPIER }, sheet)).toBe(false);
  });
  it('is false for items without a weapon block', () => {
    expect(isWeaponItemMastered({ name: 'Quarterstaff' }, sheet)).toBe(false);
  });
});

describe('toggleWeaponItemMastery', () => {
  const staff = { name: 'Staff of Power', weapon: { ...RAPIER, kind: 'Quarterstaff' } };
  it('adds the item kind, keeping the max override', () => {
    expect(toggleWeaponItemMastery({ kinds: ['Dagger'], maxOverride: 2 }, staff)).toEqual({ kinds: ['Dagger', 'Quarterstaff'], maxOverride: 2 });
    expect(toggleWeaponItemMastery(undefined, staff)).toEqual({ kinds: ['Quarterstaff'], maxOverride: null });
  });
  it('removes the kind case-insensitively when already mastered', () => {
    expect(toggleWeaponItemMastery({ kinds: ['quarterstaff ', 'Dagger'], maxOverride: null }, staff)).toEqual({ kinds: ['Dagger'], maxOverride: null });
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

describe('Monk weapons (Martial Arts)', () => {
  const monkSheet = makeSheet({ abilities: { str: 10, dex: 16, con: 10, int: 10, wis: 14, cha: 10, scoreBonuses: {} } });
  const DAGGER = { ...RAPIER, kind: 'Dagger', category: 'simple', damage: '1d4', properties: ['finesse', 'light', 'thrown'], range: { normal: 20, long: 60 } };
  const QUARTERSTAFF = { ...RAPIER, kind: 'Quarterstaff', category: 'simple', damage: '1d6', versatileDamage: '1d8', damageType: 'bludgeoning', properties: ['versatile'] };
  const SHORTSWORD = { ...RAPIER, kind: 'Shortsword', damage: '1d6', properties: ['finesse', 'light'] };
  const SCIMITAR_NO_FINESSE = { ...RAPIER, kind: 'Handaxe', damage: '1d6', properties: ['light'] };
  const GREATCLUB = { ...RAPIER, kind: 'Greatclub', category: 'simple', damage: '1d8', properties: ['two-handed'] };
  const monk = (level, ruleset = '2024') => ({ classes: [{ className: 'Monk', level }], ruleset });
  const attack = (weapon, opts, sheet = monkSheet) => computeWeaponAttack({ name: weapon.kind, weapon }, sheet, opts.classes[0].level, opts);

  it('uses DEX and the Martial Arts die when it beats the weapon die', () => {
    const staff = attack(QUARTERSTAFF, monk(1));
    expect(staff.ability).toBe('dex');
    expect(staff.toHit).toBe(5);
    expect(staff.damage).toBe('1d6+3');
    const dagger = attack(DAGGER, monk(1));
    expect(dagger.damage).toBe('1d6+3');
    expect(dagger.damageNote).toBe('1d6 Martial Arts + 3 DEX');
    const staff5 = attack(QUARTERSTAFF, monk(5));
    expect(staff5.damage).toBe('1d8+3');
    expect(staff5.versatileDamage).toBe('1d8+3');
  });

  it('2024: simple melee weapons and light martial melee weapons count', () => {
    expect(attack(SCIMITAR_NO_FINESSE, monk(1)).ability).toBe('dex');
    expect(attack(LONGSWORD, monk(1)).ability).toBe('str');
    expect(attack(GREATCLUB, monk(1)).ability).toBe('dex');
    expect(attack(SHORTBOW, monk(1)).damage).toBe('1d6+3');
  });

  it('2014: shortswords and simple melee weapons that are not two-handed or heavy count', () => {
    expect(attack({ ...SHORTSWORD, properties: ['light'] }, monk(1, '2014')).ability).toBe('dex');
    expect(attack(GREATCLUB, monk(1, '2014')).ability).toBe('str');
    expect(attack(SCIMITAR_NO_FINESSE, monk(1, '2014')).ability).toBe('str');
    // 1d4 Martial Arts does not beat a 1d6 staff
    expect(attack(QUARTERSTAFF, monk(1, '2014')).damageNote).toBe('1d6 + 3 DEX');
  });

  it('leaves other classes and a hand-set ability alone', () => {
    expect(computeWeaponAttack({ name: 'Quarterstaff', weapon: QUARTERSTAFF }, monkSheet, 1, { classes: [{ className: 'Wizard', level: 1 }] }).ability).toBe('str');
    expect(attack({ ...QUARTERSTAFF, ability: 'str' }, monk(1)).ability).toBe('str');
  });
});

describe('unarmed strike feats', () => {
  const sheetWith = (...names) => makeSheet({ feats: names.map((name) => ({ name })) });

  it('Tavern Brawler rolls 1d4', () => {
    const u = computeUnarmedStrike(sheetWith('Tavern Brawler'), 1);
    expect(u.damage).toBe('1d4+3');
    expect(u.damageNote).toBe('1d4 Tavern Brawler + 3 STR');
  });

  it('Unarmed Fighting rolls 1d8 with empty hands, 1d6 otherwise', () => {
    const u = computeUnarmedStrike(sheetWith('Fighting Style: Unarmed Fighting'), 1);
    expect(u.damage).toBe('1d8+3');
    expect(u.damageNote).toBe('1d8 Unarmed Fighting + 3 STR');
    expect(u.altDamage).toEqual({ text: '1d6+3', label: 'Holding a Weapon or Shield' });
  });

  it('uses the best die a Monk has', () => {
    const u = computeUnarmedStrike(sheetWith('Tavern Brawler'), 5, { classes: [{ className: 'Monk', level: 5 }], ruleset: '2024' });
    expect(u.damage).toBe('1d8+3');
    expect(u.altDamage).toBeUndefined();
  });
});

describe('getMasteryEligibility', () => {
  const item = (weapon) => ({ id: 'i', name: weapon.kind, weapon });
  const fighter = [{ className: 'Fighter', level: 1 }];
  const barbarian = [{ className: 'Barbarian', level: 1 }];

  it('lets a Fighter master any Simple or Martial weapon', () => {
    expect(getMasteryEligibility(item(SHORTBOW), makeSheet(), fighter, '2024')).toEqual({ eligible: true, reason: null });
    expect(getMasteryEligibility(item(GLAIVE), makeSheet(), fighter, '2024').eligible).toBe(true);
  });

  it('keeps a Barbarian to melee weapons', () => {
    expect(getMasteryEligibility(item(HANDAXE), makeSheet(), barbarian, '2024').eligible).toBe(true);
    expect(getMasteryEligibility(item(SHORTBOW), makeSheet(), barbarian, '2024')).toEqual({
      eligible: false,
      reason: 'Barbarians master Simple or Martial Melee weapons',
    });
  });

  it('lifts the melee limit when another class or the Weapon Master feat also grants mastery', () => {
    const both = [...barbarian, { className: 'Ranger', level: 1 }];
    expect(getMasteryEligibility(item(SHORTBOW), makeSheet(), both, '2024').eligible).toBe(true);
    const withFeat = makeSheet({ feats: [{ name: 'Weapon Master', source: 'XPHB' }] });
    expect(getMasteryEligibility(item(SHORTBOW), withFeat, barbarian, '2024').eligible).toBe(true);
  });

  it('needs proficiency with the weapon', () => {
    const rogueSheet = makeSheet({ proficiencies: { weapons: ['Simple Weapons', 'Martial Weapons with the Finesse or Light Property'] } });
    const rogue = [{ className: 'Rogue', level: 1 }];
    expect(getMasteryEligibility(item(RAPIER), rogueSheet, rogue, '2024').eligible).toBe(true);
    expect(getMasteryEligibility(item(GLAIVE), rogueSheet, rogue, '2024')).toEqual({
      eligible: false,
      reason: 'Mastery needs proficiency with the weapon',
    });
  });

  it('only covers Simple and Martial weapons', () => {
    const chair = { ...RAPIER, kind: 'Chair Leg', category: 'improvised' };
    expect(getMasteryEligibility(item(chair), makeSheet(), fighter, '2024')).toEqual({
      eligible: false,
      reason: 'Only Simple or Martial weapons can be mastered',
    });
  });

  it('stays out of the way for 2014 characters and characters with no mastery source', () => {
    expect(getMasteryEligibility(item(SHORTBOW), makeSheet({ proficiencies: { weapons: [] } }), barbarian, '2014').eligible).toBe(true);
    expect(getMasteryEligibility(item(GLAIVE), makeSheet({ proficiencies: { weapons: [] } }), [{ className: 'Wizard', level: 3 }], '2024').eligible).toBe(true);
  });
});
