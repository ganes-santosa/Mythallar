let cachedFeats = null;
let inflightPromise = null;

/**
 * Loads static 5etools feats catalogue on demand.
 * Cached in memory after first fetch.
 * Returns empty array on fetch failure so user can still type custom feats freely.
 */
export async function loadFeatsCatalogue() {
  if (cachedFeats) return cachedFeats;
  if (inflightPromise) return inflightPromise;

  const fetchUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/data/feats.json`
      : '/data/feats.json';

  inflightPromise = fetch(fetchUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      cachedFeats = Array.isArray(data) ? data : [];
      return cachedFeats;
    })
    .catch((err) => {
      if (typeof process === 'undefined' || process.env?.NODE_ENV !== 'test') {
        console.warn('Could not load feats catalogue:', err);
      }
      cachedFeats = [];
      return cachedFeats;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

/**
 * Synchronous getter for already-cached feats.
 */
export function getCachedFeatsCatalogue() {
  return cachedFeats || [];
}

/**
 * Clears memory cache (useful in tests).
 */
export function resetFeatsCatalogueCache() {
  cachedFeats = null;
  inflightPromise = null;
}

/**
 * Simple prefix + contains matcher for feats.
 * Prioritizes exact match, then startsWith, then includes, capped at `limit`.
 */
// ponytail: prefix + contains substring matcher covers 99% feat searches without heavy fuzzy index; add Fuse.js when user requests typo tolerance.
export function matchFeatSuggestions(query, feats, limit = 8) {
  if (!query || typeof query !== 'string') return [];
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length < 2) return [];

  const starts = [];
  const contains = [];

  for (const feat of feats) {
    if (!feat?.name) continue;
    const lower = feat.name.toLowerCase();
    if (lower === trimmed) {
      starts.unshift(feat);
    } else if (lower.startsWith(trimmed)) {
      starts.push(feat);
    } else if (lower.includes(trimmed)) {
      contains.push(feat);
    }
    if (starts.length >= limit) break;
  }

  return [...starts, ...contains].slice(0, limit);
}

/**
 * Resolves a feat name (or object) against the feats catalogue, preferring the active ruleset source
 * ('XPHB' for 2024, 'PHB' for 2014). Also matches parameterized names like "Magic Initiate (Wizard)"
 * to base catalogue entries like "Magic Initiate".
 */
export function findCatalogFeat(featNameOrObj, feats = [], ruleset = '2024') {
  if (!featNameOrObj) return null;
  if (typeof featNameOrObj === 'object' && featNameOrObj.name) {
    // If already a rich catalog entry with description or trackedResource, return it or enrich it
    if (featNameOrObj.description || featNameOrObj.trackedResource) return featNameOrObj;
    featNameOrObj = featNameOrObj.name;
  }
  if (typeof featNameOrObj !== 'string' || !Array.isArray(feats) || feats.length === 0) return null;

  const trimmed = featNameOrObj.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const baseLower = lower.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const preferredSource = ruleset === '2024' ? 'XPHB' : 'PHB';

  const exactMatches = feats.filter((f) => f?.name?.toLowerCase() === lower);
  if (exactMatches.length > 0) {
    return exactMatches.find((f) => f.source === preferredSource) || exactMatches[0];
  }

  if (baseLower && baseLower !== lower) {
    const baseMatches = feats.filter((f) => f?.name?.toLowerCase() === baseLower);
    if (baseMatches.length > 0) {
      return baseMatches.find((f) => f.source === preferredSource) || baseMatches[0];
    }
  }

  return null;
}

/**
 * Returns true if a single trait grants a starting feat choice
 * (e.g. Variant Human / Custom Lineage "Feat", 2024 Human "Versatile").
 */
export function traitGrantsFeat(trait) {
  if (!trait) return false;
  return (
    /^feat$/i.test(trait.name?.trim() || '') ||
    /\bgain (?:one|an|a) (?:origin )?feat of your choice\b/i.test(trait.description || '')
  );
}

/**
 * Returns the active traits for a species + subrace selection.
 * For Human, picking a subrace/lineage (e.g. Mark of Passage, Variant Human, Keldon)
 * replaces base Human traits rather than stacking on top of them.
 * Any trait that grants a starting feat is sorted first so it appears at the top.
 */
export function getActiveSpeciesTraits(species, subrace) {
  if (!species) return subrace?.traits || [];
  const isHumanWithSubrace =
    species.name?.toLowerCase() === 'human' && subrace?.traits?.length > 0;
  const rawTraits = isHumanWithSubrace
    ? subrace.traits
    : [...(species.traits || []), ...(subrace?.traits || [])];
  const featTraits = [];
  const otherTraits = [];
  for (const t of rawTraits) {
    if (traitGrantsFeat(t)) featTraits.push(t);
    else otherTraits.push(t);
  }
  return [...featTraits, ...otherTraits];
}

/**
 * Returns true if the given species or subrace grants a starting feat choice
 * (e.g. Variant Human, Custom Lineage, 2024 Human "Versatile").
 */
export function speciesGrantsFeat(species, subrace) {
  return getActiveSpeciesTraits(species, subrace).some(traitGrantsFeat);
}


const ALL_STAT_OPTIONS = [
  { value: 'str:1', label: '+1 STR' },
  { value: 'dex:1', label: '+1 DEX' },
  { value: 'con:1', label: '+1 CON' },
  { value: 'int:1', label: '+1 INT' },
  { value: 'wis:1', label: '+1 WIS' },
  { value: 'cha:1', label: '+1 CHA' },
  { value: 'str:2', label: '+2 STR' },
  { value: 'dex:2', label: '+2 DEX' },
  { value: 'con:2', label: '+2 CON' },
  { value: 'int:2', label: '+2 INT' },
  { value: 'wis:2', label: '+2 WIS' },
  { value: 'cha:2', label: '+2 CHA' },
];

/**
 * Parses a feat suggestion or typeLine into allowed stat modifier options and the default selection.
 * When a feat has an ASI in its typeLine (e.g. "+1 INT/WIS/CHA" or "+1 CHA"), defaults to the first allowed option!
 */
export function getFeatStatChoiceConfig(featOrTypeLine) {
  const typeLine =
    typeof featOrTypeLine === 'string'
      ? featOrTypeLine
      : featOrTypeLine?.typeLine || featOrTypeLine?.note?.split('\n')[0] || '';

  if (!typeLine || !typeLine.includes('+')) {
    return {
      hasCatalogAsi: false,
      defaultChoice: 'none',
      options: [{ value: 'none', label: 'None' }, ...ALL_STAT_OPTIONS],
    };
  }

  if (typeLine.includes('+2 Any Ability')) {
    return {
      hasCatalogAsi: true,
      defaultChoice: 'int:2',
      options: [{ value: 'none', label: 'None' }, ...ALL_STAT_OPTIONS],
    };
  }

  if (typeLine.includes('+1 Any Ability')) {
    const plusOneOpts = ALL_STAT_OPTIONS.filter((o) => o.value.endsWith(':1'));
    return {
      hasCatalogAsi: true,
      defaultChoice: plusOneOpts[0].value,
      options: [{ value: 'none', label: 'None' }, ...plusOneOpts],
    };
  }

  const match = typeLine.match(/\+(\d+)\s+([A-Z/]+)/);
  if (match) {
    const amt = Number(match[1]) || 1;
    const stats = match[2]
      .split('/')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(s));

    if (stats.length > 0) {
      const allowed = stats.map((st) => ({
        value: `${st}:${amt}`,
        label: `+${amt} ${st.toUpperCase()}`,
      }));
      return {
        hasCatalogAsi: true,
        defaultChoice: allowed[0].value,
        options: [{ value: 'none', label: 'None' }, ...allowed],
      };
    }
  }

  return {
    hasCatalogAsi: false,
    defaultChoice: 'none',
    options: [{ value: 'none', label: 'None' }, ...ALL_STAT_OPTIONS],
  };
}

export function statChoiceToModifiers(choiceStr) {
  if (!choiceStr || choiceStr === 'none') return undefined;
  const [stat, amtStr] = choiceStr.split(':');
  const amt = Number(amtStr) || 1;
  if (!['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(stat)) return undefined;
  return { [stat]: amt };
}

export function modifiersToStatChoice(statModifiers) {
  if (!statModifiers || typeof statModifiers !== 'object') return 'none';
  for (const [k, v] of Object.entries(statModifiers)) {
    if (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(k) && typeof v === 'number' && v > 0) {
      return `${k}:${v}`;
    }
  }
  return 'none';
}

export function formatFeatStatBadge(statModifiers) {
  if (!statModifiers || typeof statModifiers !== 'object') return '';
  const parts = [];
  for (const [k, v] of Object.entries(statModifiers)) {
    if (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(k) && typeof v === 'number' && v !== 0) {
      parts.push(`${v > 0 ? `+${v}` : v} ${k.toUpperCase()}`);
    }
  }
  return parts.join(', ');
}


export const ASI_FEAT_NAME = 'Ability Score Improvement';

const ASI_FALLBACK = {
  name: ASI_FEAT_NAME,
  source: 'PHB',
  typeLine: 'Feat • +2 Any Ability, +1 to 2 Abilities',
  description: 'Increase one ability score by 2, or two ability scores by 1. You can\'t increase a score above 20.',
};

/**
 * Feat dropdown options: one entry per name (the ruleset's book preferred), sorted A-Z.
 * With `pinAsi`, Ability Score Improvement comes first (added when the catalogue lacks it, as in 2014).
 * With `levelUp` (the character level being reached), only feats an ASI level can give:
 * no Fighting Style feats (a class feature gives those), Epic Boons from level 19, no entries that
 * are not feats (Dark Gifts), and no 2024-only feats for a 2014 character.
 */
export function buildFeatOptions(catalogue = [], ruleset = '2024', { pinAsi = false, levelUp = null } = {}) {
  const preferredSource = ruleset === '2024' ? 'XPHB' : 'PHB';
  const allowed = (f) => {
    if (levelUp === null) return true;
    const type = String(f.typeLine || '');
    if (type && !/feat/i.test(type)) return false;
    if (/^fighting style feat/i.test(type)) return false;
    if (/^epic boon feat/i.test(type) && Number(levelUp) < 19) return false;
    return true;
  };
  const byName = new Map();
  for (const f of catalogue) {
    if (!f?.name || !allowed(f)) continue;
    const key = f.name.toLowerCase();
    const existing = byName.get(key);
    if (!existing || f.source === preferredSource) byName.set(key, f);
  }
  if (levelUp !== null && ruleset !== '2024') {
    // What is left from the 2024 book has no 2014 version
    for (const [key, f] of byName) if (f.source === 'XPHB') byName.delete(key);
  }
  const sorted = Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
  if (!pinAsi) return sorted;
  const asiKey = ASI_FEAT_NAME.toLowerCase();
  const asi = byName.get(asiKey) || ASI_FALLBACK;
  return [{ ...asi, isAsi: true }, ...sorted.filter((f) => f.name.toLowerCase() !== asiKey)];
}

/** Filters feat options by a typed query: names starting with it first, then names containing it. */
export function filterFeatOptions(options = [], query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return options;
  const starts = [];
  const contains = [];
  for (const f of options) {
    const lower = f.name.toLowerCase();
    if (lower.startsWith(q)) starts.push(f);
    else if (lower.includes(q)) contains.push(f);
  }
  return [...starts, ...contains];
}

/**
 * Feat names a background lets the player choose between: the ones it names, then every feat of
 * the category it offers (`originFeatCategory`, e.g. "Dark Gift"). Empty when there is no choice.
 */
export function backgroundFeatChoices(background, catalogue = []) {
  if (!background?.originFeatOptions && !background?.originFeatCategory) return [];
  const names = [...(background.originFeatOptions || [])];
  const category = String(background.originFeatCategory || '').toLowerCase();
  if (category) {
    const inCategory = (Array.isArray(catalogue) ? catalogue : [])
      .filter((f) => String(f?.typeLine || '').toLowerCase().startsWith(category))
      .map((f) => f.name)
      .sort((a, b) => a.localeCompare(b));
    for (const name of inCategory) if (!names.includes(name)) names.push(name);
  }
  return names.length > 1 ? names : [];
}
