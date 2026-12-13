import { describe, it, expect } from 'vitest';
import {
  WEAPON_PROFICIENCY_GROUPS,
  matchesWeaponProficiency,
  parseWeaponProficiencyGrants,
  getFeatWeaponProficiencies,
  resolveWeaponProficiency,
  mergeProficiencyEntries,
} from './weaponProficiency';

const RAPIER = { kind: 'Rapier', category: 'martial', properties: ['finesse'], proficient: 'auto' };
const SCIMITAR = { kind: 'Scimitar', category: 'martial', properties: ['finesse', 'light'], proficient: 'auto' };
const LONGSWORD = { kind: 'Longsword', category: 'martial', properties: ['versatile'], proficient: 'auto' };
const HANDAXE = { kind: 'Handaxe', category: 'simple', properties: ['light', 'thrown'], proficient: 'auto' };
const CHAIR_LEG = { kind: 'Chair Leg', category: 'improvised', properties: [], proficient: 'auto' };

describe('matchesWeaponProficiency', () => {
  it('matches categories in any wording', () => {
    expect(matchesWeaponProficiency(HANDAXE, 'Simple Weapons')).toBe(true);
    expect(matchesWeaponProficiency(RAPIER, 'martial')).toBe(true);
    expect(matchesWeaponProficiency(LONGSWORD, 'Simple Weapons')).toBe(false);
  });

  it('matches specific weapons, singular or plural', () => {
    expect(matchesWeaponProficiency(RAPIER, 'Rapiers')).toBe(true);
    expect(matchesWeaponProficiency(LONGSWORD, 'Rapier')).toBe(false);
  });

  it('matches the 2024 Rogue conditional entry on Finesse or Light martial weapons', () => {
    const entry = 'Martial Weapons That Have the Finesse or Light Property';
    expect(matchesWeaponProficiency(RAPIER, entry)).toBe(true);
    expect(matchesWeaponProficiency(SCIMITAR, entry)).toBe(true);
    expect(matchesWeaponProficiency(LONGSWORD, entry)).toBe(false);
    expect(matchesWeaponProficiency(HANDAXE, entry)).toBe(false);
  });

  it('matches the 2024 Monk conditional entry on Light martial weapons only', () => {
    const entry = 'martial weapons that have the light property';
    expect(matchesWeaponProficiency(SCIMITAR, entry)).toBe(true);
    expect(matchesWeaponProficiency(RAPIER, entry)).toBe(false);
  });

  it('accepts the "with the ... Property" phrasing from the suggestions', () => {
    expect(matchesWeaponProficiency(SCIMITAR, 'Martial Weapons with the Light Property')).toBe(true);
  });

  it('matches the Artificer firearms entry on guns only', () => {
    const musket = { kind: 'Musket', category: 'martial', properties: ['ammunition', 'loading', 'two-handed'] };
    const laserRifle = { kind: 'Laser Rifle', category: 'martial', properties: ['ammunition', 'reload', 'two-handed'] };
    const longbow = { kind: 'Longbow', category: 'martial', properties: ['ammunition', 'heavy', 'two-handed'] };
    expect(matchesWeaponProficiency(musket, 'firearms')).toBe(true);
    expect(matchesWeaponProficiency(laserRifle, 'Firearms')).toBe(true);
    expect(matchesWeaponProficiency(longbow, 'Firearms')).toBe(false);
  });

  it('matches improvised weapons only through an Improvised Weapons entry', () => {
    expect(matchesWeaponProficiency(CHAIR_LEG, 'Simple Weapons')).toBe(false);
    expect(matchesWeaponProficiency(CHAIR_LEG, 'Improvised Weapons')).toBe(true);
  });
});

describe('parseWeaponProficiencyGrants', () => {
  it('reads category grants from feat text', () => {
    expect(parseWeaponProficiencyGrants('Improvised Weaponry: You have proficiency with improvised weapons.')).toEqual(['Improvised Weapons']);
    expect(parseWeaponProficiencyGrants('You are proficient with improvised weapons.')).toEqual(['Improvised Weapons']);
    expect(parseWeaponProficiencyGrants('You gain proficiency with Martial weapons.')).toEqual(['Martial Weapons']);
  });

  it('reads named weapons from species training', () => {
    expect(parseWeaponProficiencyGrants('You have proficiency with the battleaxe, handaxe, light hammer, and warhammer.')).toEqual([
      'Battleaxe',
      'Handaxe',
      'Light Hammer',
      'Warhammer',
    ]);
    expect(parseWeaponProficiencyGrants('You have proficiency with the longsword, shortsword, shortbow, and longbow.')).toEqual([
      'Longsword',
      'Shortsword',
      'Shortbow',
      'Longbow',
    ]);
  });

  it('reads weapons listed after armor in the same sentence', () => {
    expect(
      parseWeaponProficiencyGrants('You are proficient with light and medium armor and with shortsword, longsword, and greatsword.')
    ).toEqual(['Shortsword', 'Longsword', 'Greatsword']);
  });

  it('reads a firearms grant', () => {
    expect(parseWeaponProficiencyGrants('You have proficiency with all firearms and ignore the loading property.')).toEqual([
      'Firearms',
    ]);
  });

  it('ignores choices, skills and tools', () => {
    expect(parseWeaponProficiencyGrants('You gain proficiency with four weapons of your choice.')).toEqual([]);
    expect(parseWeaponProficiencyGrants('You gain proficiency in one skill of your choice and with one weapon or tool of your choice.')).toEqual([]);
    expect(parseWeaponProficiencyGrants("You gain proficiency with Smith's Tools.")).toEqual([]);
    expect(parseWeaponProficiencyGrants('')).toEqual([]);
  });
});

describe('getFeatWeaponProficiencies', () => {
  it('lists grants with the feat that gives them', () => {
    const sheet = {
      feats: [
        { name: 'Tavern Brawler', description: 'Improvised Weaponry: You have proficiency with improvised weapons.' },
        { name: 'Alert', description: 'You gain a bonus to Initiative.' },
      ],
    };
    expect(getFeatWeaponProficiencies(sheet)).toEqual([{ entry: 'Improvised Weapons', source: 'Tavern Brawler' }]);
  });
});

describe('resolveWeaponProficiency', () => {
  const sheet = {
    proficiencies: { weapons: ['Simple Weapons'] },
    feats: [{ name: 'Tavern Brawler', description: 'You have proficiency with improvised weapons.' }],
  };

  it('reports the entry that grants proficiency', () => {
    expect(resolveWeaponProficiency(HANDAXE, sheet)).toEqual({ proficient: true, source: 'Simple Weapons' });
  });

  it('reports feat grants with the feat name', () => {
    expect(resolveWeaponProficiency(CHAIR_LEG, sheet)).toEqual({ proficient: true, source: 'Tavern Brawler' });
  });

  it('reports no proficiency', () => {
    expect(resolveWeaponProficiency(LONGSWORD, sheet)).toEqual({ proficient: false, source: null });
  });

  it('honours manual overrides', () => {
    expect(resolveWeaponProficiency({ ...LONGSWORD, proficient: 'yes' }, sheet)).toEqual({ proficient: true, source: 'Set on Weapon' });
    expect(resolveWeaponProficiency({ ...HANDAXE, proficient: 'no' }, sheet)).toEqual({ proficient: false, source: 'Set on Weapon' });
  });
});

describe('mergeProficiencyEntries', () => {
  it('adds new entries and skips ones already present in any casing', () => {
    expect(mergeProficiencyEntries(['Simple Weapons', 'Handaxe'], ['handaxe', 'Warhammer'])).toEqual([
      'Simple Weapons',
      'Handaxe',
      'Warhammer',
    ]);
  });
});

describe('WEAPON_PROFICIENCY_GROUPS', () => {
  it('offers the categories and the 2024 class groups as suggestions', () => {
    const names = WEAPON_PROFICIENCY_GROUPS.map((g) => g.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'Simple Weapons',
        'Martial Weapons',
        'Improvised Weapons',
        'Martial Weapons with the Finesse or Light Property',
        'Martial Weapons with the Light Property',
        'Firearms',
      ])
    );
  });
});
