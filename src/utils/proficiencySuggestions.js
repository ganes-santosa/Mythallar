/**
 * Autocomplete lists for the Proficiencies & Training inputs.
 */
import { WEAPON_PROFICIENCY_GROUPS } from './weaponProficiency';
import {
  STANDARD_LANGUAGES_2024,
  RARE_LANGUAGES_2024,
  STANDARD_LANGUAGES_2014,
  EXOTIC_LANGUAGES_2014,
} from './languageRules';

const ARMOR_TRAINING = [
  { name: 'Light Armor', typeLine: 'Armor Training' },
  { name: 'Medium Armor', typeLine: 'Armor Training' },
  { name: 'Heavy Armor', typeLine: 'Armor Training' },
  { name: 'Shields', typeLine: 'Armor Training' },
];

const TOOL_TYPES = ["Artisan's Tools", 'Instrument', 'Gaming Set', 'Tool'];

const SECRET_LANGUAGES = ['Druidic', "Thieves' Cant"];

const uniqueByName = (entries) => {
  const seen = new Set();
  return entries.filter((entry) => {
    const key = entry.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const byName = (a, b) => a.name.localeCompare(b.name);

/**
 * Builds { armor, weapons, tools, languages } suggestion lists of { name, typeLine }.
 */
export function buildProficiencySuggestions(itemsCatalogue = []) {
  const catalogue = Array.isArray(itemsCatalogue) ? itemsCatalogue : [];

  const baseWeapons = uniqueByName(
    catalogue
      .filter((entry) => entry?.weapon && entry.weapon.magicBonus === undefined && entry.name)
      .map((entry) => ({
        name: entry.name,
        typeLine: entry.weapon.category === 'martial' ? 'Martial Weapon' : entry.weapon.category === 'simple' ? 'Simple Weapon' : 'Weapon',
      }))
  ).sort(byName);

  const tools = uniqueByName(
    catalogue
      .filter((entry) => entry?.name && entry.category === 'gear' && TOOL_TYPES.includes(entry.typeLine))
      .map((entry) => ({ name: entry.name, typeLine: entry.typeLine }))
  ).sort(byName);

  const languages = uniqueByName(
    [
      'Common',
      ...STANDARD_LANGUAGES_2024,
      ...STANDARD_LANGUAGES_2014,
      ...RARE_LANGUAGES_2024,
      ...EXOTIC_LANGUAGES_2014,
      ...SECRET_LANGUAGES,
    ].map((name) => ({ name, typeLine: 'Language' }))
  );

  return {
    armor: ARMOR_TRAINING,
    weapons: uniqueByName([...WEAPON_PROFICIENCY_GROUPS, ...baseWeapons]),
    tools,
    languages,
  };
}

/**
 * Suggestions matching the typed text, prefix matches first, without entries already listed.
 */
export function filterProficiencySuggestions(query, suggestions = [], existing = [], limit = 8) {
  const wanted = String(query || '').trim().toLowerCase();
  if (!wanted) return [];
  const owned = new Set(existing.map((e) => String(e).trim().toLowerCase()));

  const starts = [];
  const contains = [];
  for (const suggestion of suggestions) {
    const name = suggestion.name.toLowerCase();
    if (owned.has(name)) continue;
    if (name.startsWith(wanted)) starts.push(suggestion);
    else if (name.includes(wanted)) contains.push(suggestion);
  }
  return [...starts, ...contains].slice(0, limit);
}
