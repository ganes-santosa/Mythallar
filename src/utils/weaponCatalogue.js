/**
 * Weapon catalogue parsing for 5etools base items.
 * Dependency-free so scripts/fetch-items.mjs can import it.
 */

export const WEAPON_PROPERTIES = [
  { id: 'ammunition', abbr: 'A', label: 'Ammunition' },
  { id: 'ammunition', abbr: 'AF', label: 'Ammunition' },
  { id: 'burst-fire', abbr: 'BF', label: 'Burst Fire' },
  { id: 'finesse', abbr: 'F', label: 'Finesse' },
  { id: 'heavy', abbr: 'H', label: 'Heavy' },
  { id: 'light', abbr: 'L', label: 'Light' },
  { id: 'loading', abbr: 'LD', label: 'Loading' },
  { id: 'reach', abbr: 'R', label: 'Reach' },
  { id: 'reload', abbr: 'RLD', label: 'Reload' },
  { id: 'special', abbr: 'S', label: 'Special' },
  { id: 'thrown', abbr: 'T', label: 'Thrown' },
  { id: 'two-handed', abbr: '2H', label: 'Two-Handed' },
  { id: 'versatile', abbr: 'V', label: 'Versatile' },
];

export const DAMAGE_TYPES = [
  { id: 'acid', abbr: 'A', label: 'Acid', short: 'Acid' },
  { id: 'bludgeoning', abbr: 'B', label: 'Bludgeoning', short: 'Bldg' },
  { id: 'cold', abbr: 'C', label: 'Cold', short: 'Cold' },
  { id: 'fire', abbr: 'F', label: 'Fire', short: 'Fire' },
  { id: 'force', abbr: 'O', label: 'Force', short: 'Force' },
  { id: 'lightning', abbr: 'L', label: 'Lightning', short: 'Ltng' },
  { id: 'necrotic', abbr: 'N', label: 'Necrotic', short: 'Necr' },
  { id: 'piercing', abbr: 'P', label: 'Piercing', short: 'Prc' },
  { id: 'poison', abbr: 'I', label: 'Poison', short: 'Psn' },
  { id: 'psychic', abbr: 'Y', label: 'Psychic', short: 'Psy' },
  { id: 'radiant', abbr: 'R', label: 'Radiant', short: 'Rad' },
  { id: 'slashing', abbr: 'S', label: 'Slashing', short: 'Slsh' },
  { id: 'thunder', abbr: 'T', label: 'Thunder', short: 'Thun' },
];

const stripSource = (value) => (typeof value === 'string' ? value.split('|')[0].trim() : '');

function parseRange(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!match) return null;
  return { normal: Number(match[1]), long: Number(match[2]) };
}

/**
 * Parses a 5etools base item into weapon stats, or null when it is not a weapon.
 */
export function parseWeaponFromBase(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.weapon !== true && !raw.weaponCategory) return null;

  const typeCode = stripSource(raw.type).toUpperCase();
  const properties = [];
  for (const entry of Array.isArray(raw.property) ? raw.property : []) {
    const abbr = stripSource(typeof entry === 'string' ? entry : entry?.uid).toUpperCase();
    const prop = WEAPON_PROPERTIES.find((p) => p.abbr === abbr);
    if (prop && !properties.includes(prop.id)) properties.push(prop.id);
  }

  const damageType = DAMAGE_TYPES.find((d) => d.abbr === raw.dmgType)?.id || null;
  const masteryName = Array.isArray(raw.mastery) && raw.mastery.length > 0 ? stripSource(raw.mastery[0]) : '';
  const category = typeof raw.weaponCategory === 'string' ? raw.weaponCategory.toLowerCase() : 'simple';

  return {
    kind: raw.name,
    category,
    attackType: typeCode === 'R' ? 'ranged' : 'melee',
    damage: raw.dmg1 || null,
    versatileDamage: raw.dmg2 || null,
    damageType,
    range: parseRange(raw.range),
    properties,
    mastery: masteryName ? masteryName.toLowerCase() : null,
  };
}

/**
 * Parses a named magic weapon (e.g. Sword of Answering) into weapon stats.
 * Its own fields win; missing ones come from the base weapon its `baseItem` names.
 * Legacy items without mastery borrow it from the 2024 base weapon.
 */
export function parseNamedMagicWeapon(raw, baseItems = []) {
  if (!raw || typeof raw !== 'object' || raw._isBase) return null;
  // Generic variants (`+1 Weapon`) have neither and stay `weaponVariant` entries.
  if (!raw.baseItem && !raw.weaponCategory) return null;
  // A magic staff can be wielded as a quarterstaff.
  const baseRef = raw.baseItem || (raw.staff ? 'quarterstaff|xphb' : '');
  const [baseName = '', baseSource = ''] = String(baseRef)
    .split('|')
    .map((part) => part.trim().toLowerCase());
  const sameName = baseName
    ? (Array.isArray(baseItems) ? baseItems : []).filter((b) => String(b?.name || '').toLowerCase() === baseName)
    : [];
  const base = sameName.find((b) => String(b.source || '').toLowerCase() === baseSource) || sameName[0] || null;

  const parsed = parseWeaponFromBase({ ...(base || {}), ...raw });
  if (!parsed) return null;

  if (!parsed.mastery) {
    for (const candidate of sameName) {
      const mastery = parseWeaponFromBase(candidate)?.mastery;
      if (mastery) {
        parsed.mastery = mastery;
        break;
      }
    }
  }

  const baseItem = base?.name || null;
  return {
    ...parsed,
    kind: baseItem || raw.name,
    baseItem,
    magicBonus: Math.max(0, Math.min(3, parseVariantMagicBonus(raw))),
  };
}

/**
 * Reads the attack and damage bonus of a 5etools magic weapon variant.
 */
export function parseVariantMagicBonus(rawVariant) {
  const raw = rawVariant?.inherits?.bonusWeapon ?? rawVariant?.bonusWeapon;
  const value = parseInt(String(raw ?? '').replace(/\s/g, ''), 10);
  return Number.isNaN(value) ? 0 : value;
}

/**
 * Turns a plural starting-equipment name into the singular weapon name.
 */
export function singularizeWeaponName(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length > 3 && /s$/i.test(trimmed) && !/ss$/i.test(trimmed)) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}

/**
 * Finds a catalogue entry with weapon stats by name, tolerating plurals.
 */
export function findBaseWeapon(name, catalogue, { preferSource = 'XPHB' } = {}) {
  if (typeof name !== 'string' || !name.trim() || !Array.isArray(catalogue)) return null;
  const wanted = new Set([name.trim().toLowerCase(), singularizeWeaponName(name).toLowerCase()]);
  const matches = catalogue.filter(
    (entry) => entry?.weapon && typeof entry.name === 'string' && wanted.has(entry.name.toLowerCase())
  );
  if (matches.length === 0) return null;
  return matches.find((entry) => entry.source === preferSource) || matches[0];
}
