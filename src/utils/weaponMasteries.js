/**
 * Standard 2024 D&D 5e Weapon Mastery properties and normalization helpers.
 */

export const STANDARD_WEAPON_MASTERIES = [
  {
    id: 'cleave',
    name: 'Cleave',
    description:
      'If you hit a creature with a melee attack roll using this weapon, you can make a melee attack roll with the weapon against a second creature within 5 feet of the first that is also within your reach. On a hit, the second creature takes the weapon\'s damage, but don\'t add your ability modifier to that damage unless that modifier is negative. You can make this extra attack only once per turn.',
  },
  {
    id: 'graze',
    name: 'Graze',
    description:
      'If your attack roll with this weapon misses a creature, you can deal damage to that creature equal to the ability modifier you used to make the attack roll. This damage is the same type dealt by the weapon, and the damage can be increased only by increasing the ability modifier.',
  },
  {
    id: 'nick',
    name: 'Nick',
    description:
      'When you make the extra attack of the Light property, you can make it as part of the Attack action instead of as a Bonus Action. You can make this extra attack only once per turn.',
  },
  {
    id: 'push',
    name: 'Push',
    description:
      'If you hit a creature with this weapon, you can push the creature up to 10 feet straight away from yourself if it is Large or smaller.',
  },
  {
    id: 'sap',
    name: 'Sap',
    description:
      'If you hit a creature with this weapon, that creature has Disadvantage on its next attack roll before the start of your next turn.',
  },
  {
    id: 'slow',
    name: 'Slow',
    description:
      'If you hit a creature with this weapon and deal damage to it, you can reduce its Speed by 10 feet until the start of your next turn. If the creature is hit more than once by weapons that have this property, the Speed reduction doesn\'t exceed 10 feet.',
  },
  {
    id: 'topple',
    name: 'Topple',
    description:
      'If you hit a creature with this weapon, you can force the creature to make a Constitution saving throw (DC 8 plus the ability modifier used to make the attack roll and your Proficiency Bonus). On a failed save, the creature has the Prone condition.',
  },
  {
    id: 'vex',
    name: 'Vex',
    description:
      'If you hit a creature with this weapon and deal damage to it, you have Advantage on your next attack roll against that creature before the end of your next turn.',
  },
];

/**
 * Finds a standard weapon mastery by name or id (case-insensitive).
 */
export function findStandardMastery(name) {
  if (typeof name !== 'string') return null;
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  return (
    STANDARD_WEAPON_MASTERIES.find(
      (m) => m.name.toLowerCase() === normalized || m.id.toLowerCase() === normalized
    ) || null
  );
}

/**
 * Normalizes a persisted weaponMasteries array into canonical mastery entries.
 */
export function normalizeWeaponMasteries(raw) {
  if (!Array.isArray(raw)) return [];
  const result = [];
  const usedIds = new Set();

  const makeUniqueId = (base) => {
    let candidate = base;
    let counter = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}_${counter}`;
      counter += 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  raw.forEach((entry, index) => {
    if (typeof entry === 'string') {
      const name = entry.trim();
      if (!name) return;
      const standard = findStandardMastery(name);
      const slug = (standard?.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).replace(/^_+|_+$/g, '');
      result.push({
        id: makeUniqueId(`wm_${slug || index}`),
        name: standard ? standard.name : name,
        weapons: '',
        note: standard ? standard.description : '',
        color: 'none',
      });
      return;
    }

    if (!entry || typeof entry !== 'object') return;
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (!name) return;

    const standard = findStandardMastery(name);
    const slug = (standard?.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).replace(/^_+|_+$/g, '');
    const id = typeof entry.id === 'string' && entry.id.trim()
      ? makeUniqueId(entry.id.trim())
      : makeUniqueId(`wm_${slug || index}`);
    const weapons = typeof entry.weapons === 'string' ? entry.weapons : '';
    const note = typeof entry.note === 'string'
      ? entry.note
      : (standard ? standard.description : '');
    const color = typeof entry.color === 'string' && entry.color.trim()
      ? entry.color.trim()
      : 'none';

    result.push({
      id,
      name,
      weapons,
      note,
      color,
    });
  });

  return result;
}
