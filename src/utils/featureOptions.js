/**
 * Class features where the player picks one option. The class data lists each option as its own
 * row beside the parent feature; only the picked one belongs on the sheet.
 */

const OPTION_GROUPS = [
  {
    className: 'Cleric',
    ruleset: '2024',
    parent: 'Divine Order',
    options: ['Protector', 'Thaumaturge'],
    grants: { Protector: { armor: ['Heavy Armor'], weapons: ['Martial Weapons'] } },
  },
  { className: 'Cleric', ruleset: '2024', parent: 'Blessed Strikes', options: ['Divine Strike', 'Potent Spellcasting'] },
  {
    className: 'Druid',
    ruleset: '2024',
    parent: 'Primal Order',
    options: ['Magician', 'Warden'],
    grants: { Warden: { armor: ['Medium Armor'], weapons: ['Martial Weapons'] } },
  },
  { className: 'Druid', ruleset: '2024', parent: 'Elemental Fury', options: ['Potent Spellcasting', 'Primal Strike'] },
];

const lower = (s) => String(s || '').trim().toLowerCase();

/** Rows that only list what a choice offers ("Metamagic Options"); the choice itself has its own row. */
export function isOptionListFeature(name) {
  const n = lower(name);
  return / options$/.test(n) || n === 'infusions known';
}

function groupsFor({ className, ruleset } = {}) {
  const edition = ruleset === '2024' ? '2024' : '2014';
  return OPTION_GROUPS.filter((g) => g.className === className && g.ruleset === edition);
}

/**
 * Folds option rows into their parent feature.
 * - Picked: one entry "Parent: Option" with the option's text, plus any training it grants.
 * - Not picked: the parent alone, its text listing the options.
 * Returns { features, groups: [{ parent, description, options: [{ name, description }], picked }], grants }.
 */
export function resolveFeatureOptions(features = [], { className, ruleset, picks = {} } = {}) {
  const list = Array.isArray(features) ? features : [];
  const grants = { armor: [], weapons: [] };
  const groups = [];
  const dropped = new Set();
  const replaced = new Map();

  for (const group of groupsFor({ className, ruleset })) {
    const parent = list.find((f) => lower(f?.name) === lower(group.parent));
    if (!parent) continue;
    const options = group.options
      .map((name) => list.find((f) => f !== parent && lower(f?.name) === lower(name)))
      .filter(Boolean);
    if (options.length === 0) continue;
    for (const o of options) dropped.add(o);

    const wanted = lower(picks?.[group.parent]);
    const picked = wanted ? options.find((o) => lower(o.name) === wanted) : null;
    groups.push({
      parent: group.parent,
      description: String(parent.description || '').trim(),
      options: options.map((o) => ({ name: o.name, description: String(o.description || '').trim() })),
      picked: picked ? picked.name : null,
    });

    if (picked) {
      replaced.set(parent, { ...parent, name: `${group.parent}: ${picked.name}`, description: picked.description });
      const g = group.grants?.[picked.name];
      if (g) {
        grants.armor.push(...(g.armor || []));
        grants.weapons.push(...(g.weapons || []));
      }
    } else {
      const lines = options.map((o) => `${o.name}: ${String(o.description || '').trim()}`);
      replaced.set(parent, {
        ...parent,
        description: [String(parent.description || '').trim(), ...lines].filter(Boolean).join('\n\n'),
      });
    }
  }

  return {
    features: list.filter((f) => !dropped.has(f)).map((f) => replaced.get(f) || f),
    groups,
    grants,
  };
}
