import { describe, it, expect } from 'vitest';
import { getFeatureResource, baseFeatureName, detectUsesFromText } from './featureResources';

const fighterTable = {
  columns: ['Second Wind', 'Weapon Mastery'],
  rows: Array.from({ length: 20 }, (_, i) => [String(i + 1 >= 10 ? 4 : i + 1 >= 4 ? 3 : 2), '3']),
};

describe('baseFeatureName', () => {
  it('drops the upgrade note in brackets', () => {
    expect(baseFeatureName('Indomitable (two uses)')).toBe('Indomitable');
    expect(baseFeatureName('Bardic Inspiration (d8)')).toBe('Bardic Inspiration');
    expect(baseFeatureName(' Action Surge ')).toBe('Action Surge');
  });
});

describe('getFeatureResource', () => {
  const at = (name, className, classLevel, extra = {}) =>
    getFeatureResource(name, { className, classLevel, ruleset: '2024', ...extra });

  it('reads the class table column when it has one', () => {
    expect(at('Second Wind', 'Fighter', 1, { classTable: fighterTable })).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Second Wind', 'Fighter', 10, { classTable: fighterTable })).toEqual({ max: 4, resetOn: 'LR' });
  });

  it('falls back to level steps without a class table', () => {
    expect(at('Second Wind', 'Fighter', 4)).toEqual({ max: 3, resetOn: 'LR' });
    expect(at('Rage', 'Barbarian', 1)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Rage', 'Barbarian', 12)).toEqual({ max: 5, resetOn: 'LR' });
  });

  it('follows class level steps for upgrades like Action Surge and Indomitable', () => {
    expect(at('Action Surge', 'Fighter', 2)).toEqual({ max: 1, resetOn: 'SR' });
    expect(at('Action Surge (two uses)', 'Fighter', 17, { ruleset: '2014' })).toEqual({ max: 2, resetOn: 'SR' });
    expect(at('Indomitable', 'Fighter', 13)).toEqual({ max: 2, resetOn: 'LR' });
  });

  it('uses ability modifiers with a minimum of 1', () => {
    expect(at('Bardic Inspiration', 'Bard', 1, { abilityMods: { cha: 3 } })).toEqual({ max: 3, resetOn: 'LR' });
    expect(at('Bardic Inspiration', 'Bard', 1, { abilityMods: { cha: -1 } })).toEqual({ max: 1, resetOn: 'LR' });
  });

  it('changes the reset when a later feature says so (Font of Inspiration)', () => {
    expect(at('Bardic Inspiration', 'Bard', 5, { abilityMods: { cha: 3 } })).toEqual({ max: 3, resetOn: 'SR' });
  });

  it('scales per level (Lay on Hands) and with class level (Focus Points)', () => {
    expect(at('Lay on Hands', 'Paladin', 3)).toEqual({ max: 15, resetOn: 'LR' });
    expect(at("Monk's Focus", 'Monk', 6)).toEqual({ max: 6, resetOn: 'SR' });
    expect(at('Ki', 'Monk', 6, { ruleset: '2014' })).toEqual({ max: 6, resetOn: 'SR' });
  });

  it('keeps the 2014 rules apart from 2024', () => {
    expect(at('Second Wind', 'Fighter', 1, { ruleset: '2014' })).toEqual({ max: 1, resetOn: 'SR' });
    expect(at('Wild Shape', 'Druid', 2, { ruleset: '2014' })).toEqual({ max: 2, resetOn: 'SR' });
    expect(at('Divine Sense', 'Paladin', 1, { ruleset: '2014', abilityMods: { cha: 2 } })).toEqual({ max: 3, resetOn: 'LR' });
    // 2024 Divine Sense spends Channel Divinity, so it isn't counted on its own
    expect(at('Divine Sense', 'Paladin', 3)).toBeNull();
  });

  it('only matches the class the feature belongs to', () => {
    expect(at('Channel Divinity', 'Cleric', 2)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Channel Divinity', 'Paladin', 3)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Channel Divinity', 'Paladin', 3, { ruleset: '2014' })).toEqual({ max: 1, resetOn: 'SR' });
    expect(at('Rage', 'Fighter', 1)).toBeNull();
  });

  it('returns null for features without limited uses', () => {
    expect(at('Extra Attack', 'Fighter', 5)).toBeNull();
    expect(at('Unarmored Defense', 'Barbarian', 1)).toBeNull();
  });

  it('matches the builder level-1 values', () => {
    expect(at('Innate Sorcery', 'Sorcerer', 1)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Arcane Recovery', 'Wizard', 1)).toEqual({ max: 1, resetOn: 'LR' });
    expect(at('Favored Enemy', 'Ranger', 1)).toEqual({ max: 2, resetOn: 'LR' });
    expect(at('Lay on Hands', 'Paladin', 1)).toEqual({ max: 5, resetOn: 'LR' });
  });
});

describe('subclass and late class resources', () => {
  const res = (name, className, classLevel, ruleset = '2024', abilityMods = {}) =>
    getFeatureResource(name, { className, classLevel, ruleset, abilityMods });

  it('Battle Master superiority dice', () => {
    expect(res('Combat Superiority', 'Fighter', 3)).toEqual({ max: 4, resetOn: 'SR' });
    expect(res('Combat Superiority', 'Fighter', 7, '2014').max).toBe(5);
    expect(res('Combat Superiority', 'Fighter', 15).max).toBe(6);
  });

  it('late class features', () => {
    expect(res('Mystic Arcanum (7th level)', 'Warlock', 13, '2014')).toEqual({ max: 2, resetOn: 'LR' });
    expect(res('Signature Spells', 'Wizard', 20)).toEqual({ max: 2, resetOn: 'SR' });
    expect(res('Divine Intervention', 'Cleric', 10, '2014')).toEqual({ max: 1, resetOn: 'LR' });
    expect(res('Cleansing Touch', 'Paladin', 14, '2014', { cha: 3 })).toEqual({ max: 3, resetOn: 'LR' });
    expect(res('Wild Resurgence', 'Druid', 5)).toEqual({ max: 1, resetOn: 'LR' });
    expect(res('Spell-Storing Item', 'Artificer', 11, '2014', { int: 4 })).toEqual({ max: 8, resetOn: 'LR' });
  });

  it('subclass features', () => {
    expect(res('Healing Light', 'Warlock', 5)).toEqual({ max: 6, resetOn: 'LR' });
    expect(res('Tides of Chaos', 'Sorcerer', 3)).toEqual({ max: 1, resetOn: 'LR' });
    expect(res('Natural Recovery', 'Druid', 2, '2014')).toEqual({ max: 1, resetOn: 'LR' });
    expect(res('War Priest', 'Cleric', 1, '2014', { wis: 3 })).toEqual({ max: 3, resetOn: 'LR' });
  });
});

describe('uses read from a feature\'s own text', () => {
  const lr = 'You regain all expended uses when you finish a Long Rest.';

  it('reads uses that follow an ability modifier or Proficiency Bonus', () => {
    expect(detectUsesFromText(`You can use this feature a number of times equal to your Wisdom modifier (minimum of once). ${lr}`)).toEqual({
      resetOn: 'LR',
      max: { ability: 'wis' },
    });
    expect(detectUsesFromText(`You can use it a number of times equal to your Proficiency Bonus, and you ${lr.toLowerCase()}`)).toEqual({
      resetOn: 'LR',
      max: { proficiency: true },
    });
  });

  it('reads a fixed number of uses', () => {
    expect(detectUsesFromText('You can use this feature twice. You regain all expended uses when you finish a Short or Long Rest.')).toEqual({
      resetOn: 'SR',
      max: { fixed: 2 },
    });
    expect(detectUsesFromText("Once you use this feature, you can't use it again until you finish a Short or Long Rest.")).toEqual({
      resetOn: 'SR',
      max: { fixed: 1 },
    });
    expect(detectUsesFromText('Once you use this feature to modify a spell, you must finish a Long Rest before you can do so again.')).toEqual({
      resetOn: 'LR',
      max: { fixed: 1 },
    });
    expect(detectUsesFromText('You can cast it without a spell slot. You regain the ability to cast it in this way when you finish a Long Rest.')).toEqual({
      resetOn: 'LR',
      max: { fixed: 1 },
    });
  });

  it('leaves passive features and rest-time choices alone', () => {
    expect(detectUsesFromText('You gain Darkvision out to 60 feet.')).toBeNull();
    expect(detectUsesFromText('When you finish a Long Rest, you can change your choice.')).toBeNull();
    expect(detectUsesFromText('Whenever you finish a Long Rest, you can create a new defender.')).toBeNull();
    expect(detectUsesFromText('')).toBeNull();
  });

  it('is used for a feature the table does not list, when its text is given', () => {
    const text = `You can use this feature a number of times equal to your Intelligence modifier (minimum of once). ${lr}`;
    const opts = { className: 'Wizard', classLevel: 3, ruleset: '2024', abilityMods: { int: 4 } };
    expect(getFeatureResource('Benign Transposition', opts)).toBeNull();
    expect(getFeatureResource('Benign Transposition', { ...opts, description: text })).toEqual({ max: 4, resetOn: 'LR' });
    // Proficiency Bonus: the character's, else worked out from the level
    const pb = `You can use it a number of times equal to your Proficiency Bonus. ${lr}`;
    expect(getFeatureResource('Call the Hunt', { ...opts, classLevel: 5, description: pb })).toEqual({ max: 3, resetOn: 'LR' });
    expect(getFeatureResource('Call the Hunt', { ...opts, description: pb, proficiencyBonus: 6 })).toEqual({ max: 6, resetOn: 'LR' });
  });

  it('never overrides the table', () => {
    const misleading = "Once you use this feature, you can't use it again until you finish a Long Rest.";
    expect(getFeatureResource('Arcane Recovery', { className: 'Wizard', classLevel: 1, ruleset: '2024', description: misleading })).toEqual({
      max: 1,
      resetOn: 'LR',
    });
    expect(getFeatureResource('Action Surge', { className: 'Fighter', classLevel: 17, ruleset: '2024', description: misleading })).toEqual({
      max: 2,
      resetOn: 'SR',
    });
  });
});
