/**
 * Which prints of a class and its subclasses the app ships.
 * A class has one 2014 print and one 2024 print. Upstream lists a subclass once per class print it
 * works with: natively (written for that print) or as a `_copy` (an older subclass allowed with the
 * newer class).
 */

/** The class prints the app uses: 2024 = Player's Handbook 2024, or Forge of the Artificer for the Artificer. */
const CLASS_PRINTS = {
  XPHB: '2024',
  PHB: '2014',
  'Artificer|EFA': '2024',
  'Artificer|TCE': '2014',
};

/** '2024', '2014', or null for a print the app does not use. */
export function classEdition(cls) {
  return CLASS_PRINTS[`${cls?.name}|${cls?.source}`] || CLASS_PRINTS[cls?.source] || null;
}

/**
 * The subclasses of one class print, each with `isModern` (written for a 2024 class).
 * For a 2024 class, an older subclass is dropped when a 2024 book has one of the same name, so a name
 * never means two things for one character.
 */
export function pickSubclasses(rawSubclasses = [], cls, isExcluded = () => false) {
  const classIsModern = classEdition(cls) === '2024';
  const seen = new Set();
  const picked = [];
  for (const s of rawSubclasses) {
    if (!s?.name || isExcluded(s.source)) continue;
    if (s.className !== cls.name || s.classSource !== cls.source) continue;
    const key = `${s.name}|${s.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push({ ...s, isModern: classIsModern && !s._copy });
  }
  const modernNames = new Set(picked.filter((s) => s.isModern).map((s) => s.name.toLowerCase()));
  return picked.filter((s) => s.isModern || !modernNames.has(s.name.toLowerCase()));
}
