/**
 * 5etools item text that is not plain text yet:
 * - `{#itemEntry Name|Source}`: a reference to text shared by a family of items
 *   (Ring of Resistance, Ioun Stone...), kept in items-base.json `itemEntry` as a
 *   template with `{{item.field}}` holes filled from the item itself.
 * - `{=name}`: a value of a generic magic variant (+1 Weapon: `{=bonusWeapon}`).
 */

const REF = /^\{#itemEntry ([^|}]+)(?:\|([^}]+))?\}$/;
const titleCase = (text) => String(text).replace(/\b[a-z]/g, (c) => c.toUpperCase());
const asText = (value) => (Array.isArray(value) ? value.join(' or ') : value === undefined || value === null ? '' : String(value));

function fillTemplate(node, item) {
  if (typeof node === 'string') {
    return node.replace(/\{\{\s*(?:(\w+)\s+)?item\.(\w+)\s*\}\}/g, (_, helper, field) => {
      const text = asText(item[field]);
      // getFullImmRes: the 2024 books capitalise damage types
      return helper === 'getFullImmRes' ? titleCase(text) : text;
    });
  }
  if (Array.isArray(node)) return node.map((child) => fillTemplate(child, item));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, fillTemplate(value, item)]));
  }
  return node;
}

/**
 * Replaces `{#itemEntry ...}` references in an item's entries with the shared text.
 * A reference with no source uses the item's source, then DMG, then any match by name.
 * One that cannot be found is dropped, so the raw tag never reaches the description.
 */
export function resolveItemEntryRefs(entries, item = {}, itemEntries = []) {
  const result = [];
  for (const entry of Array.isArray(entries) ? entries : []) {
    const match = typeof entry === 'string' ? entry.trim().match(REF) : null;
    if (!match) {
      result.push(entry);
      continue;
    }
    const name = match[1].trim().toLowerCase();
    const named = itemEntries.filter((e) => String(e.name).toLowerCase() === name);
    const bySource = (source) => named.find((e) => String(e.source).toLowerCase() === String(source || '').toLowerCase());
    const template = (match[2] ? bySource(match[2]) : bySource(item.source) || bySource('DMG')) || named[0];
    if (template) result.push(...fillTemplate(template.entriesTemplate || [], item));
  }
  return result;
}

const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/**
 * Fills `{=name}` and `{=name/flags}` in a generic variant's text from `vars`.
 * Flags: `a` gives the article for the value instead of the value, `l` lowercases,
 * `t` title-cases, `u` uppercases. A value the variant does not have is left out.
 */
export function fillVariantVars(text, vars = {}) {
  return String(text)
    .replace(/\{=(\w+)(?:\/(\w+))?\}/g, (_, key, flags = '') => {
      let value = asText(vars[key]);
      if (!value) return '';
      if (flags.includes('a')) value = article(value);
      if (flags.includes('l')) value = value.toLowerCase();
      if (flags.includes('t')) value = titleCase(value);
      if (flags.includes('u')) value = value.toUpperCase();
      return value;
    })
    .replace(/ {2,}/g, ' ');
}

/** `fillVariantVars` over a whole entries tree. */
export function fillVariantEntries(node, vars) {
  if (typeof node === 'string') return fillVariantVars(node, vars);
  if (Array.isArray(node)) return node.map((child) => fillVariantEntries(child, vars));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, fillVariantEntries(value, vars)]));
  }
  return node;
}

const WEAPON_FLAGS = ['sword', 'weapon', 'axe', 'bow', 'crossbow', 'spear', 'polearm', 'mace', 'hammer', 'dagger', 'rapier'];
const AMMO_FLAGS = ['arrow', 'bolt', 'ammo', 'bulletSling', 'needleBlowgun'];
const TYPE_CODES = {
  LA: 'Armor', MA: 'Armor', HA: 'Armor', S: 'Shield', M: 'Weapon', R: 'Weapon',
  A: 'Ammunition', AF: 'Ammunition', RD: 'Rod', WD: 'Wand', RG: 'Ring',
};

/**
 * What kind of item a generic magic variant applies to, from its `requires`:
 * the 2014 books use flags (`{ weapon: true }`), the 2024 books type codes (`{ type: 'LA|XPHB' }`).
 */
export function variantBaseType(requires) {
  if (!requires) return undefined;
  for (const req of Array.isArray(requires) ? requires : [requires]) {
    if (!req) continue;
    if (WEAPON_FLAGS.some((flag) => req[flag])) return 'Weapon';
    if (AMMO_FLAGS.some((flag) => req[flag])) return 'Ammunition';
    if (req.armor) return 'Armor';
    if (req.shield) return 'Shield';
    if (req.rod) return 'Rod';
    if (req.staff) return 'Staff';
    if (req.wand) return 'Wand';
    if (req.ring) return 'Ring';
    const code = typeof req.type === 'string' ? req.type.split('|')[0] : '';
    if (TYPE_CODES[code]) return TYPE_CODES[code];
  }
  return undefined;
}

const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const copyKey = (name, source) => `${String(name || '').toLowerCase()}|${String(source || '').toLowerCase()}`;

function replaceText(node, regex, replacement) {
  if (typeof node === 'string') return node.replace(regex, replacement);
  if (Array.isArray(node)) return node.map((child) => replaceText(child, regex, replacement));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, replaceText(value, regex, replacement)]));
  }
  return node;
}

// One `_mod` step on an array field (entries, property)
function applyArrayMod(list, mod) {
  const items = asList(mod.items);
  switch (mod.mode) {
    case 'appendArr':
      return [...list, ...items];
    case 'prependArr':
      return [...items, ...list];
    case 'appendIfNotExistsArr':
      return [...list, ...items.filter((item) => !list.some((have) => JSON.stringify(have) === JSON.stringify(item)))];
    case 'insertArr': {
      const next = [...list];
      next.splice(Number(mod.index) || 0, 0, ...items);
      return next;
    }
    case 'removeArr': {
      const names = asList(mod.names).map((n) => String(n).toLowerCase());
      const exact = asList(mod.items).map((i) => JSON.stringify(i));
      return list.filter(
        (entry) => !(names.includes(String(entry?.name || '').toLowerCase()) || exact.includes(JSON.stringify(entry)))
      );
    }
    case 'replaceArr': {
      const target = mod.replace;
      const matches = (entry, index) => {
        if (typeof target === 'string') return entry === target || entry?.name === target;
        if (target && target.index !== undefined) return index === target.index;
        if (target?.regex) return typeof entry === 'string' && new RegExp(target.regex, target.flags || '').test(entry);
        return false;
      };
      const at = list.findIndex(matches);
      if (at < 0) return list;
      return [...list.slice(0, at), ...items, ...list.slice(at + 1)];
    }
    case 'replaceTxt':
      return replaceText(list, new RegExp(mod.replace, mod.flags || 'g'), mod.with ?? '');
    default:
      return list;
  }
}

/**
 * Writes out items defined as "a copy of another item, with changes" (`_copy` + `_mod`),
 * which otherwise have no description of their own. `pool` holds extra items a copy may
 * point at (base items). A copy whose source cannot be found is returned as it is.
 */
export function resolveItemCopies(items, pool = []) {
  const byKey = new Map();
  for (const item of [...pool, ...items]) {
    const key = copyKey(item?.name, item?.source);
    if (!byKey.has(key)) byKey.set(key, item);
  }
  const done = new Map();

  const resolve = (item, depth = 0) => {
    if (!item?._copy) return item;
    if (done.has(item)) return done.get(item);
    const source = byKey.get(copyKey(item._copy.name, item._copy.source));
    if (!source || source === item || depth > 8) return item;
    const base = resolve(source, depth + 1);
    const { _copy, ...own } = item;
    const merged = { ...structuredClone(base), ...own };
    delete merged._isBase;
    for (const [field, mods] of Object.entries(_copy._mod || {})) {
      for (const mod of asList(mods)) {
        if (mod === 'remove') {
          delete merged[field];
        } else if (mod && typeof mod === 'object') {
          merged[field] = applyArrayMod(asList(merged[field]), mod);
        }
      }
    }
    done.set(item, merged);
    return merged;
  };

  return items.map((item) => resolve(item));
}
