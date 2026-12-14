import { describe, it, expect } from 'vitest';
import { checkMulticlassRequirements, getMulticlassRequirementText, getMulticlassProficiencies } from './multiclass';

const abilities = (over = {}) => ({ str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10, ...over });

describe('getMulticlassRequirementText', () => {
  it('names the scores a class needs', () => {
    expect(getMulticlassRequirementText('Wizard')).toBe('INT 13');
    expect(getMulticlassRequirementText('Paladin')).toBe('STR 13 and CHA 13');
    expect(getMulticlassRequirementText('Fighter')).toBe('STR 13 or DEX 13');
    expect(getMulticlassRequirementText('Homebrew')).toBe('');
  });
});

describe('checkMulticlassRequirements', () => {
  it('passes when the new class and every current class reach 13', () => {
    const result = checkMulticlassRequirements({
      classes: [{ className: 'Fighter', level: 2 }],
      newClassName: 'Wizard',
      abilities: abilities({ dex: 14, int: 13 }),
    });
    expect(result.met).toBe(true);
    expect(result.unmet).toEqual([]);
  });

  it('lists the new class when its score is short', () => {
    const result = checkMulticlassRequirements({
      classes: [{ className: 'Fighter', level: 2 }],
      newClassName: 'Monk',
      abilities: abilities({ str: 16, dex: 14, wis: 12 }),
    });
    expect(result.met).toBe(false);
    expect(result.unmet).toEqual([{ className: 'Monk', needs: 'DEX 13 and WIS 13', have: 'WIS 12' }]);
  });

  it('lists a current class that falls short too', () => {
    const result = checkMulticlassRequirements({
      classes: [{ className: 'Fighter', level: 2 }],
      newClassName: 'Wizard',
      abilities: abilities({ str: 12, dex: 12, int: 15 }),
    });
    expect(result.unmet).toEqual([{ className: 'Fighter', needs: 'STR 13 or DEX 13', have: 'STR 12, DEX 12' }]);
  });

  it('has nothing to say about classes it does not know', () => {
    expect(checkMulticlassRequirements({ classes: [], newClassName: 'Homebrew', abilities: abilities() }).met).toBe(true);
  });
});

describe('getMulticlassProficiencies', () => {
  it('reads the class record in sheet wording', () => {
    const record = {
      multiclass: {
        armor: ['light', 'medium', 'shield'],
        weapons: ['martial'],
        tools: ["thieves' tools", 'Choose one Musical Instrument'],
        skills: { count: 1, from: ['stealth', 'sleightOfHand'] },
      },
    };
    expect(getMulticlassProficiencies(record)).toEqual({
      armor: ['Light Armor', 'Medium Armor', 'Shield'],
      weapons: ['Martial Weapons'],
      tools: ["Thieves' Tools", 'Musical Instrument (Your Choice)'],
      skills: { count: 1, from: ['stealth', 'sleightOfHand'] },
    });
  });

  it('is empty without data', () => {
    expect(getMulticlassProficiencies(null)).toEqual({ armor: [], weapons: [], tools: [], skills: null });
    expect(getMulticlassProficiencies({ multiclass: {} })).toEqual({ armor: [], weapons: [], tools: [], skills: null });
  });
});
