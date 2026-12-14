import { describe, it, expect } from 'vitest';
import {
  STANDARD_LANGUAGES_2024,
  RARE_LANGUAGES_2024,
  STANDARD_LANGUAGES_2014,
  EXOTIC_LANGUAGES_2014,
  getLanguageGrants,
  resolveFinalLanguages,
} from './languageRules';

describe('languageRules', () => {
  it('defines accurate 2024 and 2014 language pools without secret languages in selectable lists', () => {
    expect(STANDARD_LANGUAGES_2024).toContain('Common Sign Language');
    expect(STANDARD_LANGUAGES_2024).toContain('Draconic');
    expect(STANDARD_LANGUAGES_2024).not.toContain('Common');

    expect(STANDARD_LANGUAGES_2014).not.toContain('Common Sign Language');
    expect(STANDARD_LANGUAGES_2014).not.toContain('Draconic');
    expect(EXOTIC_LANGUAGES_2014).toContain('Draconic');

    // Secret class languages should not be freely pickable
    expect(RARE_LANGUAGES_2024).not.toContain('Druidic');
    expect(RARE_LANGUAGES_2024).not.toContain("Thieves' Cant");
    expect(EXOTIC_LANGUAGES_2014).not.toContain('Druidic');
    expect(EXOTIC_LANGUAGES_2014).not.toContain("Thieves' Cant");
  });

  it('grants Common + 2 Standard picks in 2024 regardless of species or background', () => {
    const grants = getLanguageGrants({
      ruleset: '2024',
      selectedClass: { name: 'Wizard' },
      selectedSpecies: { name: 'Elf' },
      selectedSubrace: { name: 'High Elf', subraceName: 'High' },
      selectedBackground: { name: 'Acolyte' },
    });

    expect(grants.automatic).toEqual(['Common']);
    expect(grants.standardPickCount).toBe(2);
    expect(grants.anyPickCount).toBe(0);
    expect(grants.totalPickCount).toBe(2);
  });

  it('adds class secret languages (Druid -> Druidic, Rogue -> Thieves Cant) and 2024 Ranger Deft Explorer (+2 any)', () => {
    const druid2024 = getLanguageGrants({
      ruleset: '2024',
      selectedClass: { name: 'Druid' },
      selectedSpecies: { name: 'Human' },
      selectedBackground: { name: 'Sage' },
    });
    expect(druid2024.automatic).toEqual(['Common', 'Druidic']);
    expect(druid2024.standardPickCount).toBe(2);
    expect(druid2024.anyPickCount).toBe(0);

    const rogue2024 = getLanguageGrants({
      ruleset: '2024',
      selectedClass: { name: 'Rogue' },
      selectedSpecies: { name: 'Human' },
      selectedBackground: { name: 'Criminal' },
    });
    expect(rogue2024.automatic).toEqual(['Common', "Thieves' Cant"]);
    // 2024 Thieves' Cant also teaches one other language
    expect(rogue2024.anyPickCount).toBe(1);

    const ranger2024 = getLanguageGrants({
      ruleset: '2024',
      selectedClass: { name: 'Ranger' },
      selectedSpecies: { name: 'Human' },
      selectedBackground: { name: 'Guide' },
    });
    expect(ranger2024.automatic).toEqual(['Common']);
    // Deft Explorer comes at level 2, so a new Ranger gets no extra languages
    expect(ranger2024.standardPickCount).toBe(2);
    expect(ranger2024.anyPickCount).toBe(0);
    expect(ranger2024.totalPickCount).toBe(2);
  });

  it('computes 2014 languages from race, subrace, background, and class', () => {
    // Dwarf + Soldier + Fighter -> Common, Dwarvish, 0 picks
    const dwarfSoldier = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Fighter' },
      selectedSpecies: { name: 'Dwarf' },
      selectedSubrace: { name: 'Mountain Dwarf', subraceName: 'Mountain' },
      selectedBackground: { name: 'Soldier' },
    });
    expect(dwarfSoldier.automatic).toEqual(['Common', 'Dwarvish']);
    expect(dwarfSoldier.standardPickCount).toBe(0);
    expect(dwarfSoldier.anyPickCount).toBe(0);

    // Human + Acolyte + Wizard -> Common + 1 (Human) + 2 (Acolyte) = 3 picks
    const humanAcolyte = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Wizard' },
      selectedSpecies: { name: 'Human' },
      selectedBackground: { name: 'Acolyte' },
    });
    expect(humanAcolyte.automatic).toEqual(['Common']);
    expect(humanAcolyte.anyPickCount).toBe(3);

    // High Elf + Sage + Wizard -> Common, Elvish + 1 (High Elf) + 2 (Sage) = 3 picks
    const highElfSage = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Wizard' },
      selectedSpecies: { name: 'Elf' },
      selectedSubrace: { name: 'High Elf', subraceName: 'High' },
      selectedBackground: { name: 'Sage' },
    });
    expect(highElfSage.automatic).toEqual(['Common', 'Elvish']);
    expect(highElfSage.anyPickCount).toBe(3);

    // Half-Elf + Noble + Rogue -> Common, Elvish, Thieves' Cant + 1 (Half-Elf) + 1 (Noble) = 2 picks
    const halfElfRogue = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Rogue' },
      selectedSpecies: { name: 'Half-Elf' },
      selectedBackground: { name: 'Noble' },
    });
    expect(halfElfRogue.automatic).toEqual(['Common', 'Elvish', "Thieves' Cant"]);
    expect(halfElfRogue.anyPickCount).toBe(2);

    // Wood Elf + Outlander + Ranger -> Common, Elvish + 1 (Outlander) + 1 (Favored Enemy) = 2 picks
    const woodElfRanger = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Ranger' },
      selectedSpecies: { name: 'Elf' },
      selectedSubrace: { name: 'Wood Elf', subraceName: 'Wood' },
      selectedBackground: { name: 'Outlander' },
    });
    expect(woodElfRanger.automatic).toEqual(['Common', 'Elvish']);
    expect(woodElfRanger.anyPickCount).toBe(2);

    // Duergar Dwarf -> Common, Dwarvish, Undercommon
    const duergar = getLanguageGrants({
      ruleset: '2014',
      selectedClass: { name: 'Fighter' },
      selectedSpecies: { name: 'Dwarf' },
      selectedSubrace: { name: 'Duergar', subraceName: 'Duergar' },
      selectedBackground: { name: 'Criminal' },
    });
    expect(duergar.automatic).toEqual(['Common', 'Dwarvish', 'Undercommon']);
  });

  it('deduplicates and clamps final languages in resolveFinalLanguages', () => {
    const result = resolveFinalLanguages({
      automatic: ['Common', 'Elvish'],
      chosenStandard: ['Elvish', 'Draconic', 'Dwarvish', 'Giant'],
      chosenBonus: ['Draconic', 'Sylvan', 'Celestial'],
      standardPickCount: 2,
      anyPickCount: 1,
    });
    expect(result).toEqual(['Common', 'Elvish', 'Draconic', 'Dwarvish', 'Sylvan']);
  });
});
