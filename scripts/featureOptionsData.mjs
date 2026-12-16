/**
 * Turns the 5etools option lists into the entries of public/data/feature-options.json:
 * class options the player picks from a list (invocations, metamagic, maneuvers, fighting styles,
 * infusions...) and gifts a campaign hands out (boons, blessings, charms...).
 * Each entry: { name, source, edition?, kind, classNames?, description }.
 * `kind` is what the entry is ("Eldritch Invocation"); the app puts it on the first line of the
 * feature's description. No `edition` means the entry is offered to both rulesets.
 */
import { clean5eText, parseEntries } from '../src/utils/textCleaner.js';

/** optionalfeatures.json `featureType` codes. */
export const OPTION_KINDS = {
  EI: { kind: 'Eldritch Invocation', classNames: ['Warlock'] },
  PB: { kind: 'Pact Boon', classNames: ['Warlock'] },
  MM: { kind: 'Metamagic', classNames: ['Sorcerer'] },
  'MV:B': { kind: 'Maneuver', classNames: ['Fighter'] },
  AS: { kind: 'Arcane Shot', classNames: ['Fighter'] },
  RN: { kind: 'Rune', classNames: ['Fighter'] },
  ED: { kind: 'Elemental Discipline', classNames: ['Monk'] },
  AI: { kind: 'Artificer Infusion', classNames: ['Artificer'] },
  'FS:F': { kind: 'Fighting Style', classNames: ['Fighter'] },
  'FS:R': { kind: 'Fighting Style', classNames: ['Ranger'] },
  'FS:P': { kind: 'Fighting Style', classNames: ['Paladin'] },
  'FS:B': { kind: 'Fighting Style', classNames: ['Bard'] },
  RP: { kind: 'House Renown Benefit', classNames: [] },
};

/** rewards.json `type` values that read better under another name. */
const REWARD_KINDS = { Boon: 'Epic Boon', Other: 'Supernatural Gift' };

/** charcreationoptions.json `optionType` codes. Character secrets (CS) are story hooks, not features. */
const CHAR_OPTION_KINDS = { SG: 'Supernatural Gift', DG: 'Dark Gift', 'RF:B': 'Background Feature' };
const CHAR_OPTION_SKIPPED = new Set(['CS']);

const CORE_2024 = new Set(['XPHB', 'XDMG', 'XMM']);

const titleCase = (s) =>
  String(s)
    .split(' ')
    .map((w, i) => (i > 0 && /^(of|the|and|or|a|an|in|to|with)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');

/** "eldritch blast#c" / "pact of the blade|xphb" -> "Eldritch Blast" / "Pact of the Blade" */
const refName = (ref) => titleCase(String(ref).split('|')[0].split('#')[0].trim());

function formatOnePrerequisite(p) {
  const parts = [];
  if (p.level) {
    const lvl = typeof p.level === 'object' ? p.level : { level: p.level };
    const cls = lvl.class?.name ? ` ${lvl.class.name}` : '';
    const sub = lvl.subclass?.name ? ` (${lvl.subclass.name})` : '';
    parts.push(`Level ${lvl.level}+${cls}${sub}`);
  }
  if (p.pact) parts.push(`Pact of the ${p.pact}`);
  if (p.patron) parts.push(`${p.patron} Patron`);
  for (const s of p.spell || []) {
    if (typeof s === 'string') {
      parts.push(/#x$/.test(s) ? `${refName(s.split('/')[0])} spell or a feature that curses` : refName(s));
    } else if (s) parts.push(clean5eText(s.entrySummary || s.entry || ''));
  }
  for (const f of p.optionalfeature || []) parts.push(refName(f));
  for (const f of p.feature || []) parts.push(refName(f));
  for (const i of p.item || []) parts.push(clean5eText(i));
  if (p.otherSummary) parts.push(clean5eText(p.otherSummary.entrySummary || p.otherSummary.entry || ''));
  if (typeof p.other === 'string') parts.push(clean5eText(p.other));
  return parts.filter(Boolean).join(', ');
}

/** 5etools `prerequisite` (a list of alternatives) as one line of text; '' when there is none. */
export function formatPrerequisite(prerequisite) {
  if (!Array.isArray(prerequisite)) return '';
  return prerequisite.map(formatOnePrerequisite).filter(Boolean).join(' or ');
}

function editionOf(raw) {
  if (CORE_2024.has(raw.source)) return '2024';
  // Reprinted in a newer book: this is the older ruleset's version
  if (Array.isArray(raw.reprintedAs) && raw.reprintedAs.length > 0) return '2014';
  return undefined;
}

function describe(raw) {
  const body = clean5eText(parseEntries(raw.entries || []).join('\n\n')).trim();
  const prerequisite = formatPrerequisite(raw.prerequisite);
  return prerequisite ? `Prerequisite: ${prerequisite}\n\n${body}`.trim() : body;
}

/** `{ options, skipped }`: the entries to save, and what was left out because its kind is unknown. */
export function buildFeatureOptions({ optionalfeature = [], reward = [], charoption = [], boon = [] } = {}) {
  const options = [];
  const skipped = [];
  const seen = new Set();
  const add = (raw, kind, classNames = []) => {
    const name = String(raw.name || '').trim();
    const key = `${name.toLowerCase()}|${raw.source}`;
    if (!name || seen.has(key)) return;
    const description = describe(raw);
    if (!description) {
      skipped.push(`${name}|${raw.source} (no text)`);
      return;
    }
    seen.add(key);
    const edition = editionOf(raw);
    options.push({
      name,
      source: raw.source,
      ...(edition ? { edition } : {}),
      kind,
      ...(classNames.length > 0 ? { classNames } : {}),
      description,
    });
  };

  for (const raw of optionalfeature) {
    const types = raw.featureType || [];
    const known = types.map((t) => OPTION_KINDS[t]).filter(Boolean);
    if (known.length === 0) {
      skipped.push(`${raw.name}|${raw.source} (unknown kind ${types.join(', ')})`);
      continue;
    }
    add(raw, known[0].kind, [...new Set(known.flatMap((k) => k.classNames))]);
  }

  for (const raw of reward) add(raw, REWARD_KINDS[raw.type] || raw.type || 'Supernatural Gift');

  for (const raw of charoption) {
    const types = raw.optionType || [];
    const kind = types.map((t) => CHAR_OPTION_KINDS[t]).find(Boolean);
    if (kind) add(raw, kind);
    else if (!types.some((t) => CHAR_OPTION_SKIPPED.has(t))) skipped.push(`${raw.name}|${raw.source} (unknown kind ${types.join(', ')})`);
  }

  for (const raw of boon) add(raw, raw.type === 'Demonic' ? 'Demonic Boon' : 'Boon');

  options.sort((a, b) => a.name.localeCompare(b.name) || String(a.source).localeCompare(String(b.source)));
  return { options, skipped };
}
