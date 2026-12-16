/**
 * Strips 5etools custom tag formatting into human readable plain text.
 * Example: {@damage 1d6} -> 1d6, {@condition charmed} -> charmed, {@spell fireball|phb} -> fireball
 */
// Tags written as {@tag name|source|display text}: the third part, when present, is what to show
const NAME_SOURCE_DISPLAY_TAGS = new Set([
  'spell', 'creature', 'item', 'condition', 'status', 'disease', 'sense', 'skill', 'action', 'hazard', 'object',
  'reward', 'race', 'class', 'background', 'feat', 'optfeature', 'variantrule', 'language', 'vehicle', 'trap',
  'deity', 'table', 'itemmastery', 'itemproperty', 'psionic', 'boon', 'cult', 'facility', 'deck', 'card',
]);

// Tags with no text of their own, as in monster and item attack lines
const BARE_TAGS = { h: 'Hit: ', m: 'Miss: ', hom: 'Hit or Miss: ', recharge: '(Recharge 6)' };

const ATTACK_NAMES = {
  mw: 'Melee Weapon Attack:', rw: 'Ranged Weapon Attack:', ms: 'Melee Spell Attack:', rs: 'Ranged Spell Attack:',
  'mw,rw': 'Melee or Ranged Weapon Attack:', 'ms,rs': 'Melee or Ranged Spell Attack:',
};

function cleanTag(tag, body) {
  const parts = body.split('|');
  const name = tag.toLowerCase();

  if (name === 'dice' || name === 'damage' || name === 'scaledamage' || name === 'd20') {
    // {@dice 1d20+4|18} -> 18 if display specified, else 1d20+4
    return name === 'dice' ? parts[1] || parts[0] : parts[0];
  }
  if (name === 'dc') return `DC ${parts[1] || parts[0]}`;
  if (name === 'hit') return /^[+-]/.test(parts[0]) ? parts[0] : `+${parts[0]}`;
  if (name === 'chance') return parts[1] || `${parts[0]} percent`;
  if (name === 'recharge') return `(Recharge ${parts[0]}${Number(parts[0]) < 6 ? '-6' : ''})`;
  if (name === 'atk' || name === 'atkr') return ATTACK_NAMES[parts[0]] || 'Attack:';
  if (name === 'quickref') return parts[4] || parts[0];
  if (NAME_SOURCE_DISPLAY_TAGS.has(name)) {
    // A rule name with no display text carries a label for telling rules apart: "Cone [Area of Effect]"
    return parts[2] || parts[0].replace(/\s*\[[^\]]*\]\s*$/, '');
  }
  // {@filter text|...}, {@book text|...}, {@link text|url}, {@note text}, {@b text}, {@i text}...
  return parts[0];
}

export function clean5eText(text) {
  if (!text) return '';
  if (typeof text !== 'string') return String(text);

  // Innermost tags first, repeated, so a tag inside another tag ({@note ... {@damage 2d6} ...}) is cleaned too
  let result = text;
  for (let pass = 0; pass < 6; pass += 1) {
    const next = result
      .replace(/\{@([a-zA-Z0-9_-]+)\s+([^{}]+)\}/g, (match, tag, body) => cleanTag(tag, body))
      .replace(/\{@([a-zA-Z0-9_-]+)\}/g, (match, tag) => BARE_TAGS[tag.toLowerCase()] ?? '');
    if (next === result) break;
    result = next;
  }
  return result;
}

function tableCellText(cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'string' || typeof cell === 'number') return clean5eText(String(cell)).trim();
  if (typeof cell !== 'object') return '';
  if (cell.roll) {
    const { exact, min, max, pad } = cell.roll;
    const show = (n) => (pad ? String(n).padStart(2, '0') : String(n));
    return exact !== undefined ? show(exact) : `${show(min)}-${show(max)}`;
  }
  if (cell.entry !== undefined) return tableCellText(cell.entry);
  if (Array.isArray(cell.entries)) return parseEntries(cell.entries).join(' ').trim();
  return parseEntries([cell]).join(' ').trim();
}

const isBlankCell = (text) => text === '' || /^[—–-]$/.test(text);

/**
 * A table as plain text lines in one paragraph, since descriptions are plain text:
 *   two columns:  "First: Second" under "Caption (Heading / Heading):"
 *   wider tables: "First: Heading: value; Heading: value" under "Caption:"
 */
function tableToText(table) {
  const labels = (table.colLabels || []).map(tableCellText);
  const caption = table.caption ? clean5eText(table.caption).trim() : '';
  const rows = (table.rows || [])
    .map((row) => (Array.isArray(row) ? row : row?.row || []).map(tableCellText))
    .filter((cells) => cells.some((c) => c !== ''));
  const wide = Math.max(labels.length, ...rows.map((r) => r.length)) > 2;
  const lines = [];

  const headings = !wide && rows.length > 0 ? labels.filter(Boolean).join(' / ') : '';
  if (caption && headings) lines.push(`${caption} (${headings}):`);
  else if (caption || headings) lines.push(`${caption || headings}:`);

  for (const cells of rows) {
    const [first, ...rest] = cells;
    const values = rest
      .map((value, i) => ({ value, label: labels[i + 1] }))
      .filter(({ value }) => !isBlankCell(value))
      .map(({ value, label }) => (wide && label ? `${label}: ${value}` : value));
    if (values.length === 0) lines.push(first);
    else lines.push(first ? `${first}: ${values.join('; ')}` : values.join('; '));
  }

  for (const note of table.footnotes || []) {
    const text = tableCellText(note);
    if (text) lines.push(text);
  }
  return lines.join('\n');
}

/**
 * Normalizes entry items (which can be strings, lists, tables, or nested entry objects)
 * into an array of clean string paragraphs.
 */
export function parseEntries(entries) {
  if (!entries || !Array.isArray(entries)) return [];
  const result = [];

  for (const entry of entries) {
    if (typeof entry === 'string') {
      result.push(clean5eText(entry));
    } else if (entry && typeof entry === 'object') {
      if (entry.type === 'entries' && Array.isArray(entry.entries)) {
        if (entry.name) {
          const strParts = [];
          const rest = [];
          for (const child of entry.entries) {
            if (typeof child === 'string' && rest.length === 0) strParts.push(child);
            else rest.push(child);
          }
          const head = clean5eText(strParts.join(' '));
          result.push(head ? `${clean5eText(entry.name)}: ${head}` : `${clean5eText(entry.name)}:`);
          if (rest.length > 0) result.push(...parseEntries(rest));
        } else {
          result.push(...parseEntries(entry.entries));
        }
      } else if (entry.type === 'list' && Array.isArray(entry.items)) {
        for (const item of entry.items) {
          if (typeof item === 'string') {
            result.push(`• ${clean5eText(item)}`);
          } else if (item && typeof item === 'object') {
            const body = item.entry
              ? clean5eText(item.entry)
              : parseEntries(item.entries).join(' ');
            const prefix = item.name ? `${clean5eText(item.name)}: ` : '';
            result.push(`• ${prefix}${body}`.trimEnd());
          }
        }
      } else if (entry.type === 'table') {
        const text = tableToText(entry);
        if (text) result.push(text);
      }
    }
  }

  return result;
}
