/**
 * Which books the fetch scripts read, and which ruleset a book belongs to.
 * Every book upstream is read unless it is listed here, so a new book arrives by re-running the
 * scripts. A book counts as 2024 rules when it came out with or after the 2024 Player's Handbook
 * (dates from 5etools books.json / adventures.json), or when the record itself says `edition: "one"`.
 */
const DATA_URL = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data';

/** Left out on purpose: World of Warcraft (its own classes and species). Playtest (UA) books are also skipped. */
export const EXCLUDED_SOURCES = new Set(['WoW']);

export const MODERN_SINCE = '2024-09-17';

export function isExcludedSource(source) {
  const s = String(source || '');
  return !s || EXCLUDED_SOURCES.has(s) || /^UA/.test(s);
}

/**
 * `books`: the `book` and `adventure` lists from upstream. Returns
 * `{ isModern(source, record?), bookName(source) }`. A book with no date is treated as older.
 */
export function buildSourceInfo(books = []) {
  const published = new Map();
  const names = new Map();
  for (const b of books) {
    if (!b?.id) continue;
    if (b.published) published.set(b.id, String(b.published));
    if (b.name) names.set(b.id, b.name);
  }
  return {
    isModern(source, record) {
      if (record?.edition === 'one') return true;
      if (record?.edition === 'classic') return false;
      const date = published.get(source);
      return Boolean(date) && date >= MODERN_SINCE;
    },
    bookName(source) {
      return names.get(source) || source;
    },
  };
}

export async function loadSourceInfo() {
  const get = async (file) => {
    const res = await fetch(`${DATA_URL}/${file}`);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${file}`);
    return res.json();
  };
  const [books, adventures] = await Promise.all([get('books.json'), get('adventures.json')]);
  return buildSourceInfo([...(books.book || []), ...(adventures.adventure || [])]);
}
