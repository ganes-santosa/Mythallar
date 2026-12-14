/**
 * Catalogue entries often exist once per edition (Longsword PHB and XPHB). Suggestion lists
 * should offer the one that matches the character's rules.
 */
const EDITION_SOURCES = {
  2024: ['XPHB', 'XDMG'],
  2014: ['PHB', 'DMG'],
};

/** One entry per name, from the character's edition when there is one. No edition: unchanged. */
export function preferEdition(items, ruleset) {
  const wanted = EDITION_SOURCES[ruleset];
  if (!wanted || !Array.isArray(items)) return items;
  const byName = new Map();
  for (const item of items) {
    if (!item?.name) continue;
    const key = item.name.toLowerCase();
    const kept = byName.get(key);
    if (!kept || (!wanted.includes(kept.source) && wanted.includes(item.source))) byName.set(key, item);
  }
  // Keep the first position of each name so the list order stays stable
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item?.name) continue;
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(byName.get(key));
  }
  return out;
}
