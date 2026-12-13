/**
 * Weapon proficiency rules: which proficiency entries cover a weapon, and which
 * entries a feat or species trait grants from its text.
 */
import { singularizeWeaponName } from './weaponCatalogue';

const CATEGORIES = ['simple', 'martial', 'improvised'];

// Autocomplete groups for the Weapons proficiency input. Specific weapons come from the item catalogue.
export const WEAPON_PROFICIENCY_GROUPS = [
  { name: 'Simple Weapons', typeLine: 'Weapon Category' },
  { name: 'Martial Weapons', typeLine: 'Weapon Category' },
  { name: 'Improvised Weapons', typeLine: 'Tavern Brawler' },
  { name: 'Martial Weapons with the Finesse or Light Property', typeLine: 'Rogue (2024)' },
  { name: 'Martial Weapons with the Light Property', typeLine: 'Monk (2024)' },
  { name: 'Firearms', typeLine: 'Artificer' },
];

// Firearms aren't a weapon category: they're recognised by name or by their gun-only properties.
const FIREARM_NAME = /\b(pistol|musket|rifle|revolver|shotgun|blunderbuss|firearm)s?\b/i;
const FIREARM_PROPERTIES = ['reload', 'burst-fire'];
const isFirearm = (weapon) =>
  [weapon.kind, weapon.baseItem].some((name) => FIREARM_NAME.test(String(name || ''))) ||
  (Array.isArray(weapon.properties) && weapon.properties.some((p) => FIREARM_PROPERTIES.includes(p)));

// Standard weapon names, used to read species and feat grants such as Dwarven Combat Training.
const STANDARD_WEAPON_NAMES = [
  'Club', 'Dagger', 'Greatclub', 'Handaxe', 'Javelin', 'Light Hammer', 'Mace', 'Quarterstaff', 'Sickle', 'Spear',
  'Dart', 'Light Crossbow', 'Shortbow', 'Sling',
  'Battleaxe', 'Flail', 'Glaive', 'Greataxe', 'Greatsword', 'Halberd', 'Lance', 'Longsword', 'Maul', 'Morningstar',
  'Pike', 'Rapier', 'Scimitar', 'Shortsword', 'Trident', 'War Pick', 'Warhammer', 'Whip',
  'Blowgun', 'Hand Crossbow', 'Heavy Crossbow', 'Longbow', 'Musket', 'Pistol', 'Net',
];
const STANDARD_WEAPON_LOOKUP = new Map(STANDARD_WEAPON_NAMES.map((name) => [name.toLowerCase(), name]));

// "Martial weapons that have the Finesse or Light property", "Martial Weapons with the Light Property"
const CONDITIONAL_ENTRY = /^(simple|martial)\s+weapons?\s+(?:that\s+(?:have|has)|with)\s+(?:the\s+)?(.+?)\s+propert(?:y|ies)$/i;

const GRANT_PATTERN = /\b(?:proficiency|proficient)\s+with\s+([^.;:]+)/gi;

const normalizeName = (value) =>
  singularizeWeaponName(
    String(value || '')
      .toLowerCase()
      .replace(/\bweapons?\b/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  );

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Reads a proficiency entry as a category (optionally limited to weapons with
 * one of the listed properties) or a specific weapon kind.
 */
export function parseProficiencyEntry(entry) {
  const text = String(entry || '').trim().replace(/\s+/g, ' ');
  if (!text) return null;

  const conditional = text.match(CONDITIONAL_ENTRY);
  if (conditional) {
    const properties = conditional[2]
      .toLowerCase()
      .split(/\s*(?:,|\bor\b|\band\b)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    return { type: 'category', category: conditional[1].toLowerCase(), properties };
  }

  const name = normalizeName(text);
  if (!name) return null;
  if (CATEGORIES.includes(name)) return { type: 'category', category: name, properties: [] };
  if (name === 'firearm') return { type: 'firearm' };
  return { type: 'kind', kind: name };
}

/**
 * Whether one proficiency entry covers this weapon.
 */
export function matchesWeaponProficiency(weapon, entry) {
  const parsed = parseProficiencyEntry(entry);
  if (!weapon || !parsed) return false;

  if (parsed.type === 'firearm') return isFirearm(weapon);

  if (parsed.type === 'category') {
    if (String(weapon.category || '').toLowerCase() !== parsed.category) return false;
    if (parsed.properties.length === 0) return true;
    const props = Array.isArray(weapon.properties) ? weapon.properties : [];
    return parsed.properties.some((p) => props.includes(p));
  }

  const kinds = [weapon.kind, weapon.baseItem].map(normalizeName).filter(Boolean);
  return kinds.includes(parsed.kind);
}

/**
 * Weapon proficiencies granted by feat, species or class text, in Title Case.
 * Choices ("four weapons of your choice") are left for the player to enter.
 */
export function parseWeaponProficiencyGrants(text) {
  const found = [];
  const source = String(text || '');
  for (const match of source.matchAll(GRANT_PATTERN)) {
    const phrase = match[1].trim().replace(/^(?:all|the)\s+/i, '');

    const conditional = phrase.match(CONDITIONAL_ENTRY);
    if (conditional) {
      found.push(titleCase(phrase).replace(/\bThe\b/g, 'the').replace(/\bWith\b/g, 'with').replace(/\bOr\b/g, 'or'));
      continue;
    }

    const parts = phrase
      .split(/\s*,\s*|\s+and\s+/i)
      .map((p) => p.trim().replace(/^(?:(?:and|with|the)\s+)+/i, ''))
      .filter(Boolean);
    for (const part of parts) {
      const name = normalizeName(part);
      if (CATEGORIES.includes(name)) {
        found.push(`${titleCase(name)} Weapons`);
      } else if (name === 'firearm') {
        found.push('Firearms');
      } else if (STANDARD_WEAPON_LOOKUP.has(name)) {
        found.push(STANDARD_WEAPON_LOOKUP.get(name));
      }
    }
  }
  return mergeProficiencyEntries([], found);
}

/**
 * Weapon proficiencies the character's feats grant: [{ entry, source }].
 */
export function getFeatWeaponProficiencies(sheet = {}) {
  const feats = Array.isArray(sheet.feats) ? sheet.feats : [];
  const grants = [];
  for (const feat of feats) {
    for (const entry of parseWeaponProficiencyGrants(feat?.description)) {
      grants.push({ entry, source: String(feat.name || 'Feat') });
    }
  }
  return grants;
}

/**
 * Whether the character is proficient with this weapon, and what grants it.
 */
export function resolveWeaponProficiency(weapon, sheet = {}) {
  if (weapon?.proficient === 'yes') return { proficient: true, source: 'Set on Weapon' };
  if (weapon?.proficient === 'no') return { proficient: false, source: 'Set on Weapon' };
  if (!weapon) return { proficient: false, source: null };

  const manual = Array.isArray(sheet.proficiencies?.weapons) ? sheet.proficiencies.weapons : [];
  const fromList = manual.find((entry) => matchesWeaponProficiency(weapon, entry));
  if (fromList) return { proficient: true, source: String(fromList) };

  const fromFeat = getFeatWeaponProficiencies(sheet).find(({ entry }) => matchesWeaponProficiency(weapon, entry));
  if (fromFeat) return { proficient: true, source: fromFeat.source };

  return { proficient: false, source: null };
}

/**
 * Appends entries that aren't already in the list (case-insensitive).
 */
export function mergeProficiencyEntries(existing = [], additions = []) {
  const result = [...existing];
  const seen = new Set(result.map((e) => String(e).trim().toLowerCase()));
  for (const entry of additions) {
    const key = String(entry || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}
