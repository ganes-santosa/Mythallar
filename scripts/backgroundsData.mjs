/**
 * Turns 5etools backgrounds into the entries of public/data/backgrounds.json.
 * Every book is read (see sources.mjs). A 2024-style background gives ability scores and an origin
 * feat; an older one gives a background feature (a few older ones also give a feat).
 */
import { clean5eText, parseEntries } from '../src/utils/textCleaner.js';
import { parseToolProfs } from './backgroundTools.mjs';
import { resolveItemCopies } from './itemEntries.mjs';
import { isExcludedSource } from './sources.mjs';

const skillKey = (name) => String(name).replace(/\s+([a-z])/g, (_, l) => l.toUpperCase());

/** Skills the player picks (`{ choose: { from, count } }`, `{ any: n }`) as `{ count, from }`, or null. */
export function parseSkillChoice(skillProficiencies) {
  for (const sp of Array.isArray(skillProficiencies) ? skillProficiencies : []) {
    if (Array.isArray(sp?.choose?.from)) return { count: Number(sp.choose.count) || 1, from: sp.choose.from.map(skillKey) };
    if (Number(sp?.any) > 0) return { count: Number(sp.any), from: 'all' };
  }
  return null;
}

function parseSkills(skillProficiencies) {
  if (!Array.isArray(skillProficiencies) || skillProficiencies.length === 0) return [];
  const skills = [];
  for (const sp of skillProficiencies) {
    for (const [k, v] of Object.entries(sp)) {
      if (v === true && k !== 'any') {
        // CamelCase key (e.g. 'sleight of hand' -> 'sleightOfHand')
        const camel = k.replace(/\s+([a-z])/g, (_, l) => l.toUpperCase());
        skills.push(camel);
      }
    }
  }
  return skills;
}

const SMALL_WORDS = new Set(['of', 'the', 'and', 'or', 'a', 'an', 'in', 'to', 'with']);
const titleWords = (text) =>
  String(text)
    .split(' ')
    .map((word, i) => (i > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');

// Feat categories a background can offer "any one of", as the type line the feats carry in feats.json
const FEAT_CATEGORY_TYPE_LINES = { DG: 'Dark Gift', O: 'Origin Feat' };

/**
 * A background's feat options: `names` (each `[{ "magic initiate; cleric|xphb": true }]` entry is one
 * option, "Magic Initiate (Cleric)") and `category`, the type line of a whole category on offer
 * (`{ anyFromCategory: { category: ["DG"] } }` -> "Dark Gift").
 */
export function parseFeatOptions(feats) {
  const names = [];
  let category = null;
  for (const option of Array.isArray(feats) ? feats : []) {
    const code = option?.anyFromCategory?.category?.[0];
    if (code && FEAT_CATEGORY_TYPE_LINES[code]) category = FEAT_CATEGORY_TYPE_LINES[code];
    for (const rawKey of Object.keys(option || {}).filter((k) => option[k] === true)) {
      const [base, variant] = rawKey.split('|')[0].split(';').map((part) => part.trim());
      if (!base) continue;
      const name = variant ? `${titleWords(base)} (${titleWords(variant)})` : titleWords(base);
      if (!names.includes(name)) names.push(name);
    }
  }
  return { names, category };
}

/** The feat a background gives when there is nothing to choose: the first one named, or null. */
export function parseOriginFeat(feats) {
  return parseFeatOptions(feats).names[0] || null;
}

const slug = (text) => String(text).toLowerCase().replace(/\s+/g, '-');

/** `sourceInfo` comes from `buildSourceInfo` (which books are 2024 rules). */
export function buildBackgrounds(rawBackgrounds = [], sourceInfo) {
  const results = [];
  const usedIds = new Set();

  // Written out first: many backgrounds are "the same as X, with these changes"
  const resolved = resolveItemCopies(rawBackgrounds);
  // The two Player's Handbooks first, so their ids never change when another book reuses a name
  const core = (bg) => (bg.source === 'XPHB' || bg.source === 'PHB' ? 0 : 1);
  const ordered = resolved.map((bg, i) => ({ bg, i })).sort((a, b) => core(a.bg) - core(b.bg) || a.i - b.i);

  for (const { bg } of ordered) {
    if (!bg?.name || isExcludedSource(bg.source)) continue;
    if (bg.name.startsWith('Variant') || bg.name === 'Custom Background') continue;

    const edition = sourceInfo.isModern(bg.source, bg) ? '2024' : '2014';
    const skills = parseSkills(bg.skillProficiencies);
    const tools = parseToolProfs(bg.toolProficiencies);

    // 2024: the three abilities the background can raise
    const eligibleAbilities =
      edition === '2024' ? (bg.ability?.[0]?.choose?.weighted?.from || []).map((a) => a.toLowerCase()) : [];
    const featOptions = parseFeatOptions(bg.feats);
    const originFeat = featOptions.names[0] || null;
    const skillChoice = parseSkillChoice(bg.skillProficiencies);

    // 2014 Feature
    let feature = null;
    if (edition === '2014') {
      const featEntry = bg.entries?.find((e) => e.name && e.name.startsWith('Feature'));
      if (featEntry) {
        feature = {
          name: clean5eText(featEntry.name.replace(/^Feature:\s*/i, '')),
          description: clean5eText(parseEntries(featEntry.entries || []).join('\n\n')),
        };
      }
    }

    // Equipment description
    const eqItem = bg.entries?.find((e) => e.type === 'list' && e.items?.some((i) => i.name === 'Equipment:'));
    const eqEntry = eqItem?.items?.find((i) => i.name === 'Equipment:');
    const equipmentText = eqEntry ? clean5eText(eqEntry.entry) : 'Standard background equipment.';

    // Characteristics (personality traits, ideals, bonds, flaws)
    const characteristics = { personalityTraits: [], ideals: [], bonds: [], flaws: [] };
    const suggEntry = bg.entries?.find((e) => e.name === 'Suggested Characteristics');
    if (suggEntry && Array.isArray(suggEntry.entries)) {
      for (const tableEntry of suggEntry.entries) {
        if (tableEntry.type === 'table' && Array.isArray(tableEntry.colLabels)) {
          const colLabel = (tableEntry.colLabels[1] || '').toLowerCase();
          const rows = (tableEntry.rows || []).map((r) => clean5eText(r[1] || ''));
          if (colLabel.includes('personality')) characteristics.personalityTraits = rows;
          else if (colLabel.includes('ideal')) characteristics.ideals = rows;
          else if (colLabel.includes('bond')) characteristics.bonds = rows;
          else if (colLabel.includes('flaw')) characteristics.flaws = rows;
        }
      }
    }

    let id = `${slug(bg.name)}-${edition}`;
    if (usedIds.has(id)) id = `${id}-${String(bg.source).toLowerCase()}`;
    if (usedIds.has(id)) continue;
    usedIds.add(id);

    results.push({
      id,
      name: bg.name,
      edition,
      source: bg.source,
      sourceName: sourceInfo.bookName(bg.source),
      skillProficiencies: skills,
      toolProficiencies: tools,
      eligibleAbilities, // 2024
      originFeat, // 2024, and the few older backgrounds that give a feat
      // Only where the book gives a choice: several feats, or any feat of a category (Dark Gift)
      ...(featOptions.names.length > 1 || featOptions.category
        ? { originFeatOptions: featOptions.names, ...(featOptions.category ? { originFeatCategory: featOptions.category } : {}) }
        : {}),
      // Skills the player picks on top of the fixed ones
      ...(skillChoice ? { skillChoice } : {}),
      feature, // 2014
      equipmentText,
      characteristics,
      description: clean5eText(parseEntries(bg.entries?.slice(0, 1) || []).join(' ')),
    });
  }

  // Sort by name then edition descending
  results.sort((a, b) => a.name.localeCompare(b.name) || b.edition.localeCompare(a.edition));
  return results;
}
