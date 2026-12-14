/**
 * D&D 5e (2014 & 2024) Language Selection Rules for Character Creation.
 *
 * 2024 Rules (PHB 2024, Step 2: Determine Origin):
 * - Every character automatically knows Common plus 2 chosen Standard Languages.
 * - Species and Backgrounds do not grant languages.
 * - Class features: Druid -> Druidic, Rogue -> Thieves' Cant +1 any. Ranger's Deft Explorer (+2) comes at level 2.
 *
 * 2014 Rules (PHB 2014, Ch. 2-4):
 * - Race/Subrace grants Common + racial languages (+1 choice for Human, Half-Elf, High Elf, etc.).
 * - Backgrounds grant 0, 1, or 2 additional languages of choice (Acolyte: 2, Sage: 2, Guild Artisan/Hermit/Noble/Outlander: 1).
 * - Class features: Druid -> Druidic, Rogue -> Thieves' Cant, Ranger (Favored Enemy) -> +1 language.
 */

export const STANDARD_LANGUAGES_2024 = [
  'Common Sign Language',
  'Draconic',
  'Dwarvish',
  'Elvish',
  'Giant',
  'Gnomish',
  'Goblin',
  'Halfling',
  'Orc',
];

// Selectable Rare Languages (2024); excludes secret class languages (Druidic, Thieves' Cant)
export const RARE_LANGUAGES_2024 = [
  'Abyssal',
  'Celestial',
  'Deep Speech',
  'Infernal',
  'Primordial',
  'Sylvan',
  'Undercommon',
];

export const STANDARD_LANGUAGES_2014 = [
  'Dwarvish',
  'Elvish',
  'Giant',
  'Gnomish',
  'Goblin',
  'Halfling',
  'Orc',
];

// Selectable Exotic Languages (2014); excludes secret class languages (Druidic, Thieves' Cant)
export const EXOTIC_LANGUAGES_2014 = [
  'Abyssal',
  'Celestial',
  'Draconic',
  'Deep Speech',
  'Infernal',
  'Primordial',
  'Sylvan',
  'Undercommon',
];

// 2014 PHB Background language pick counts
const BACKGROUND_LANGUAGE_PICKS_2014 = {
  acolyte: 2,
  sage: 2,
  'guild artisan': 1,
  hermit: 1,
  noble: 1,
  outlander: 1,
};

function getRaceLanguages2014(species, subrace) {
  const raceName = (species?.name || '').trim().toLowerCase();
  const subName = (subrace?.subraceName || subrace?.name || '').trim().toLowerCase();
  const fixed = [];
  let pickCount = 0;

  if (!raceName) {
    return { fixed, pickCount };
  }

  // Core PHB & common 2014 races
  if (raceName === 'human' || raceName.startsWith('human (')) {
    pickCount += 1;
  } else if (raceName === 'elf' || raceName.startsWith('elf (')) {
    fixed.push('Elvish');
    if (subName.includes('high')) {
      pickCount += 1;
    }
  } else if (raceName === 'eladrin' || raceName === 'sea elf' || raceName === 'shadar-kai' || raceName === 'astral elf') {
    fixed.push('Elvish');
  } else if (raceName === 'half-elf') {
    fixed.push('Elvish');
    pickCount += 1;
  } else if (raceName === 'dwarf' || raceName.startsWith('dwarf (')) {
    fixed.push('Dwarvish');
    if (subName.includes('duergar')) {
      fixed.push('Undercommon');
    }
  } else if (raceName === 'duergar') {
    fixed.push('Dwarvish', 'Undercommon');
  } else if (raceName === 'gnome' || raceName === 'gnome (deep)') {
    fixed.push('Gnomish');
    if (raceName === 'gnome (deep)' || subName.includes('deep') || subName.includes('svirfneblin')) {
      fixed.push('Undercommon');
    }
  } else if (raceName === 'deep gnome') {
    fixed.push('Gnomish', 'Undercommon');
  } else if (raceName === 'halfling') {
    fixed.push('Halfling');
  } else if (raceName === 'dragonborn') {
    fixed.push('Draconic');
  } else if (raceName.startsWith('dragonborn (')) {
    // Fizban's Chromatic/Gem/Metallic Dragonborn: Common + 1 of choice
    pickCount += 1;
  } else if (raceName === 'half-orc' || raceName === 'orc' || raceName.startsWith('orc (')) {
    fixed.push('Orc');
  } else if (raceName === 'tiefling') {
    fixed.push('Infernal');
  } else if (raceName === 'aasimar') {
    fixed.push('Celestial');
  } else if (raceName === 'aarakocra') {
    fixed.push('Aarakocra', 'Auran');
  } else if (raceName === 'bugbear' || raceName === 'goblin' || raceName === 'hobgoblin') {
    fixed.push('Goblin');
  } else if (raceName === 'centaur' || raceName === 'fairy' || raceName === 'satyr') {
    fixed.push('Sylvan');
  } else if (raceName === 'changeling') {
    pickCount += 2;
  } else if (raceName === 'custom lineage') {
    pickCount += 1;
  } else if (raceName === 'firbolg') {
    fixed.push('Elvish', 'Giant');
  } else if (raceName === 'genasi' || raceName === 'triton') {
    fixed.push('Primordial');
  } else if (raceName === 'gith' || raceName === 'githyanki' || raceName === 'githzerai') {
    fixed.push('Gith');
  } else if (raceName === 'goliath') {
    fixed.push('Giant');
  } else if (raceName === 'kenku') {
    fixed.push('Auran');
  } else if (raceName === 'kobold' || raceName === 'lizardfolk') {
    fixed.push('Draconic');
  } else if (raceName === 'tortle') {
    fixed.push('Aquan');
  } else if (raceName === 'yuan-ti' || raceName === 'yuan-ti pureblood') {
    fixed.push('Abyssal', 'Draconic');
  } else if (raceName === 'kalashtar') {
    fixed.push('Quori');
    pickCount += 1;
  } else if (raceName === 'loxodon') {
    fixed.push('Loxodon');
  } else if (raceName === 'minotaur' || raceName.startsWith('minotaur (')) {
    fixed.push('Minotaur');
  } else if (raceName === 'simic hybrid') {
    fixed.push('Elvish');
  } else if (raceName === 'vedalken') {
    fixed.push('Vedalken');
    pickCount += 1;
  } else if (raceName === 'grung') {
    fixed.push('Grung');
  } else if (raceName === 'locathah') {
    fixed.push('Aquan');
  } else if (raceName === 'leonin') {
    fixed.push('Leonin');
  } else if (raceName === 'verdan') {
    fixed.push('Goblin');
    pickCount += 1;
  } else {
    // MPMM / VRGtR / Spelljammer / Eberron fallback (Tabaxi, Warforged, Shifter, Dhampir, Harengon, Owlin, etc.):
    // Common + 1 language of choice
    pickCount += 1;
  }

  return { fixed, pickCount };
}

/**
 * Computes automatic languages, language pick budgets, and source explanations
 * for a Level 1 character in either 2024 or 2014 rules.
 */
export function getLanguageGrants({
  ruleset = '2024',
  selectedClass = null,
  selectedSpecies = null,
  selectedSubrace = null,
  selectedBackground = null,
} = {}) {
  const automatic = ['Common'];
  const automaticSources = [{ language: 'Common', source: ruleset === '2024' ? 'Origin' : 'Race' }];
  const pickSources = [];

  let standardPickCount = 0;
  let anyPickCount = 0;

  const addAutomatic = (lang, source) => {
    if (!lang || automatic.includes(lang)) return;
    automatic.push(lang);
    automaticSources.push({ language: lang, source });
  };

  if (ruleset === '2024') {
    standardPickCount += 2;
    pickSources.push({ label: 'Origin', count: 2, pool: 'standard' });
  } else {
    // 2014 Race / Subrace
    const { fixed, pickCount } = getRaceLanguages2014(selectedSpecies, selectedSubrace);
    const raceLabel = selectedSubrace?.name || selectedSpecies?.name || 'Race';
    for (const lang of fixed) {
      addAutomatic(lang, raceLabel);
    }
    if (pickCount > 0) {
      anyPickCount += pickCount;
      pickSources.push({ label: raceLabel, count: pickCount, pool: 'any' });
    }

    // 2014 Background
    const bgName = (selectedBackground?.name || '').trim().toLowerCase();
    const bgPicks = BACKGROUND_LANGUAGE_PICKS_2014[bgName] || 0;
    if (bgPicks > 0) {
      anyPickCount += bgPicks;
      pickSources.push({ label: selectedBackground.name, count: bgPicks, pool: 'any' });
    }
  }

  // Class language grants (both 2014 and 2024)
  const className = (selectedClass?.name || '').trim().toLowerCase();
  if (className === 'druid') {
    addAutomatic('Druidic', 'Druid');
  } else if (className === 'rogue') {
    addAutomatic("Thieves' Cant", 'Rogue');
    if (ruleset === '2024') {
      // 2024 Thieves' Cant: "you know Thieves' Cant and one other language of your choice"
      anyPickCount += 1;
      pickSources.push({ label: "Rogue (Thieves' Cant)", count: 1, pool: 'any' });
    }
  } else if (className === 'ranger' && ruleset !== '2024') {
    // 2024 Rangers get their two languages from Deft Explorer at level 2, not at creation
    anyPickCount += 1;
    pickSources.push({ label: 'Ranger (Favored Enemy)', count: 1, pool: 'any' });
  }

  return {
    automatic,
    automaticSources,
    pickSources,
    standardPickCount,
    anyPickCount,
    totalPickCount: standardPickCount + anyPickCount,
  };
}

/**
 * Merges automatic, standard-picked, and bonus-picked languages into a clean,
 * deduplicated list clamped to each pool's allowed count.
 */
export function resolveFinalLanguages({
  automatic = ['Common'],
  chosenStandard = [],
  chosenBonus = [],
  standardPickCount = 0,
  anyPickCount = 0,
} = {}) {
  const seen = new Set();
  const result = [];

  for (const lang of automatic) {
    if (lang && !seen.has(lang)) {
      seen.add(lang);
      result.push(lang);
    }
  }

  let stdAdded = 0;
  for (const lang of chosenStandard) {
    if (stdAdded >= standardPickCount) break;
    if (lang && !seen.has(lang)) {
      seen.add(lang);
      result.push(lang);
      stdAdded++;
    }
  }

  let bonusAdded = 0;
  for (const lang of chosenBonus) {
    if (bonusAdded >= anyPickCount) break;
    if (lang && !seen.has(lang)) {
      seen.add(lang);
      result.push(lang);
      bonusAdded++;
    }
  }

  return result;
}
