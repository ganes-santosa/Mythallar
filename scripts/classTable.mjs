import { clean5eText } from '../src/utils/textCleaner.js';

/**
 * One class-table cell from 5etools as display text:
 * plain values, `{type:'bonus'}` (+2), `{type:'dice'}` (1d6) and `{type:'bonusSpeed'}` (+10 ft.).
 */
export function formatTableCell(cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'number') return String(cell);
  if (typeof cell === 'string') return clean5eText(cell).trim();
  if (typeof cell === 'object') {
    switch (cell.type) {
      case 'bonus':
        return `${cell.value >= 0 ? '+' : ''}${cell.value}`;
      case 'bonusSpeed':
        return `${cell.value >= 0 ? '+' : ''}${cell.value} ft.`;
      case 'dice':
        return (cell.toRoll || []).map((die) => `${die.number}d${die.faces}`).join(' + ');
      default:
        return cell.value !== undefined ? String(cell.value) : '';
    }
  }
  return String(cell);
}

/**
 * The class table's extra columns (Rages, Martial Arts, Second Wind, Cantrips...), one row per level.
 * Spell slot groups (no `rows`) are skipped; slots are computed by the app.
 */
export function buildClassTable(classTableGroups = []) {
  const columns = [];
  const rows = Array.from({ length: 20 }, () => []);
  for (const group of classTableGroups) {
    if (!Array.isArray(group?.rows) || !Array.isArray(group.colLabels)) continue;
    group.colLabels.forEach((label, col) => {
      columns.push(clean5eText(String(label)).trim());
      for (let level = 0; level < 20; level++) {
        rows[level].push(formatTableCell(group.rows[level]?.[col]));
      }
    });
  }
  return { columns, rows: columns.length ? rows : [] };
}

/**
 * Every class feature of a class edition, all levels, in level order.
 * Optional/variant features (Tasha's options) are left out.
 */
export function buildClassFeatures(rawFeatures, { className, source }, parseEntries) {
  return rawFeatures
    .filter((f) => f.className === className && f.source === source && !f.isClassFeatureVariant)
    .map((f) => ({
      name: clean5eText(f.name),
      level: f.level,
      description: clean5eText(parseEntries(f.entries || []).join('\n\n')),
    }))
    .sort((a, b) => a.level - b.level);
}
