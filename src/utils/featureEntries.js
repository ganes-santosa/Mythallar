/**
 * Auto-added feature entries (the Features list on the sheet).
 *
 * Every feature the app adds for you starts its description with where it comes from, on a line of
 * its own: "Class Feature", "Subclass Feature", "Species Feature" (2024) or "Racial Feature" (2014).
 * All code that adds a feature automatically must build the entry with `buildFeatureEntry`, which
 * refuses an entry with no known origin. `featureEntries.test.js` then runs every class, subclass and
 * species in public/data through the builder and level up, so new books are checked as they arrive.
 * Entries the player types in by hand are theirs and get no line.
 */
export const FEATURE_ORIGINS = {
  class: 'Class Feature',
  subclass: 'Subclass Feature',
  species: 'Species Feature',
  race: 'Racial Feature',
  background: 'Background Feature',
};

/** 2024 calls them species, 2014 calls them races. */
export function speciesOrigin(ruleset) {
  return ruleset === '2024' ? 'species' : 'race';
}

function originLabel(origin) {
  const label = FEATURE_ORIGINS[origin];
  if (!label) {
    throw new Error(
      `Auto-added feature needs an origin (one of: ${Object.keys(FEATURE_ORIGINS).join(', ')}); got "${origin}".`
    );
  }
  return label;
}

/** The description with its origin as the first line. */
export function withOriginLine(origin, description) {
  const label = originLabel(origin);
  const text = String(description || '').trim();
  if (!text) return label;
  if (text === label || text.startsWith(`${label}\n`)) return text;
  return `${label}\n\n${text}`;
}

/** Which origin a note starts with, or null (hand-written entries, older saves). */
export function getFeatureOrigin(note) {
  const first = String(note || '').split('\n')[0].trim();
  return Object.keys(FEATURE_ORIGINS).find((key) => FEATURE_ORIGINS[key] === first) || null;
}

/**
 * A Features entry for the sheet. `tracking` is `{ tracked: true, max, current, resetOn, ... }` for a
 * limited-use feature; leave it out for a passive one.
 */
export function buildFeatureEntry({ id, name, origin, description, tracking = null }) {
  return {
    id,
    name,
    ...(tracking?.tracked ? tracking : { tracked: false }),
    note: withOriginLine(origin, description),
    color: 'none',
  };
}
