/**
 * Features the Add Feature form can fill in for you: every class and subclass feature, species
 * trait, background feature, feat, class option (invocations, metamagic, maneuvers...) and
 * campaign gift (boons, blessings, charms...) in the shipped data (public/data).
 * Built from the same data the character builder uses, so re-fetched books show up here too.
 * A feat is offered here too but belongs in the Feats list: its suggestion carries the catalogue
 * record as `feat`, for the Add Feat form.
 */
import { loadBuilderData } from './builderData';
import { loadFeatsCatalogue } from './featsCatalogue';
import { FEATURE_ORIGINS, speciesOrigin, withOriginLine } from './featureEntries';
import { getFeatureResource } from './featureResources';
import { isPlaceholderFeature } from './levelUp';
import { isOptionListFeature } from './featureOptions';
import { getAbilityModifier } from './dndCalculations';

let cachedList = null;

const clean = (v) => String(v || '').trim();

/**
 * Class table rows with nothing to fill in: they point at a choice made elsewhere (pick a subclass,
 * pick a feat, the list of options). Level up also skips Spellcasting, Pact Magic and priced options
 * such as Cunning Strike's, but those have rules text of their own, so they are offered here.
 */
function isPointerRow(name) {
  const n = clean(name).toLowerCase();
  if (isOptionListFeature(n)) return true;
  const hasOwnText = n === 'spellcasting' || n === 'pact magic' || n.startsWith('optional rule:') || /\(cost:/.test(n);
  return isPlaceholderFeature(n) && !hasOwnText;
}

async function loadFeatureOptions() {
  const base = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  try {
    const res = await fetch(`${base}/data/feature-options.json`);
    const data = res.ok ? await res.json() : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Flat list of `{ name, description, origin, typeLine, source, edition, className?, subclassName?, speciesName?, level? }`. */
export function buildFeaturesCatalogue({ classes = [], species = [], backgrounds = [], feats = [], options = [] } = {}) {
  const out = [];
  const seen = new Set();
  const add = (entry) => {
    const key = [entry.edition, entry.name.toLowerCase(), entry.typeLine.toLowerCase()].join('|');
    if (seen.has(key)) return;
    seen.add(key);
    out.push(entry);
  };

  for (const cls of classes) {
    const className = clean(cls?.name);
    if (!className) continue;
    for (const f of cls.features || []) {
      const name = clean(f?.name);
      if (!name || isPointerRow(name)) continue;
      const level = Number(f.level) || 1;
      add({
        name,
        description: clean(f.description),
        origin: 'class',
        typeLine: `${className} ${level} · ${FEATURE_ORIGINS.class}`,
        source: cls.source,
        edition: cls.edition,
        className,
        level,
        classTable: cls.table,
      });
    }
    for (const sub of cls.subclasses || []) {
      const subclassName = clean(sub?.name);
      const intro = new Set([subclassName, clean(sub?.shortName)].filter(Boolean).map((n) => n.toLowerCase()));
      for (const f of sub.features || []) {
        const name = clean(f?.name);
        if (!name || isPointerRow(name) || intro.has(name.toLowerCase())) continue;
        const level = Number(f.level) || 1;
        add({
          name,
          description: clean(f.description),
          origin: 'subclass',
          typeLine: `${subclassName} ${level} · ${FEATURE_ORIGINS.subclass}`,
          source: sub.source || cls.source,
          edition: cls.edition,
          className,
          subclassName,
          level,
          classTable: cls.table,
        });
      }
    }
  }

  for (const sp of species) {
    const speciesName = clean(sp?.name);
    if (!speciesName) continue;
    const origin = speciesOrigin(sp.edition);
    const addTraits = (traits, label) => {
      for (const t of traits || []) {
        const name = clean(t?.name);
        if (!name) continue;
        add({
          name,
          description: clean(t.description),
          origin,
          typeLine: `${label} · ${FEATURE_ORIGINS[origin]}`,
          source: sp.source,
          edition: sp.edition,
          speciesName,
        });
      }
    };
    addTraits(sp.traits, speciesName);
    for (const sub of sp.subraces || []) addTraits(sub?.traits, `${speciesName} (${clean(sub?.name)})`);
  }

  for (const bg of backgrounds) {
    const backgroundName = clean(bg?.name);
    const name = clean(bg?.feature?.name);
    if (!backgroundName || !name) continue;
    add({
      name,
      description: clean(bg.feature.description),
      origin: 'background',
      typeLine: `${backgroundName} · ${FEATURE_ORIGINS.background}`,
      source: bg.source,
      edition: bg.edition,
      backgroundName,
    });
  }

  // Options picked from a list and gifts a campaign hands out (public/data/feature-options.json)
  for (const opt of options) {
    const name = clean(opt?.name);
    const kind = clean(opt?.kind);
    if (!name || !kind) continue;
    const classNames = Array.isArray(opt.classNames) ? opt.classNames.map(clean).filter(Boolean) : [];
    const key = ['option', name.toLowerCase(), clean(opt.source).toLowerCase()].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      description: clean(opt.description),
      origin: 'option',
      originLine: kind,
      typeLine: classNames.length > 0 ? `${kind} · ${classNames.join(' / ')}` : kind,
      source: opt.source,
      edition: opt.edition,
      classNames,
    });
  }

  // Feats carry no edition: the 2024 book's are 2024, and a 2014 book's feat that the 2024 book
  // reprints is 2014 only. Everything else is offered to both.
  const reprinted = new Set(feats.filter((f) => f?.source === 'XPHB').map((f) => clean(f.name).toLowerCase()));
  for (const feat of feats) {
    const name = clean(feat?.name);
    if (!name) continue;
    const edition = feat.source === 'XPHB' ? '2024' : reprinted.has(name.toLowerCase()) ? '2014' : undefined;
    const typeLine = clean(feat.typeLine) || 'Feat';
    const key = ['feat', name.toLowerCase(), clean(feat.source).toLowerCase()].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      description: clean(feat.description),
      origin: 'feat',
      typeLine,
      source: feat.source,
      edition,
      ...(feat.trackedResource ? { trackedResource: feat.trackedResource } : {}),
      feat,
    });
  }

  return out;
}

/** Loads (once) and returns the catalogue. Empty when the data cannot be fetched. */
export async function loadFeaturesCatalogue() {
  if (cachedList) return cachedList;
  const [{ classes, species, backgrounds }, feats, options] = await Promise.all([
    loadBuilderData(),
    loadFeatsCatalogue(),
    loadFeatureOptions(),
  ]);
  const list = buildFeaturesCatalogue({ classes, species, backgrounds, feats, options });
  if (list.length > 0) cachedList = list;
  return list;
}

export function resetFeaturesCatalogueCache() {
  cachedList = null;
}

/**
 * Suggestions for what has been typed so far.
 * `ruleset` limits them to the character's edition; `classes` (`[{ className, level, subclass }]`) and
 * `speciesName` put the character's own features first; `abilities` are scores, for uses that depend on them.
 * Each result carries `trackedResource: { max, resetOn }` when the feature has counted uses.
 */
export function matchFeatureSuggestions(query, list, { ruleset, classes = [], speciesName = '', abilities = {}, limit = 8 } = {}) {
  const q = clean(query).toLowerCase();
  if (q.length < 2 || !Array.isArray(list)) return [];

  const ownClasses = new Map(classes.filter((c) => c?.className).map((c) => [c.className.toLowerCase(), c]));
  const ownSubclasses = new Set(classes.map((c) => clean(c?.subclass).toLowerCase()).filter(Boolean));
  const ownSpecies = clean(speciesName).toLowerCase();
  const isOwn = (f) =>
    f.origin === 'option'
      ? f.classNames.some((c) => ownClasses.has(c.toLowerCase()))
      : f.origin === 'class'
      ? ownClasses.has(f.className.toLowerCase())
      : f.origin === 'subclass'
        ? ownSubclasses.has(f.subclassName.toLowerCase())
        : Boolean(ownSpecies) && Boolean(f.speciesName) && f.speciesName.toLowerCase() === ownSpecies;

  const ranked = [];
  list.forEach((f, index) => {
    if (ruleset && f.edition && f.edition !== ruleset) return;
    const lower = f.name.toLowerCase();
    const match = lower === q ? 0 : lower.startsWith(q) ? 1 : lower.includes(q) ? 2 : -1;
    if (match < 0) return;
    ranked.push({ f, score: (isOwn(f) ? 0 : 10) + match, index });
  });
  ranked.sort((a, b) => a.score - b.score || a.index - b.index);

  const abilityMods = Object.fromEntries(Object.entries(abilities || {}).map(([k, v]) => [k, getAbilityModifier(v)]));
  return ranked.slice(0, limit).map(({ f }) => {
    const { classTable, ...entry } = f;
    if (!f.className) return entry;
    const own = ownClasses.get(f.className.toLowerCase());
    const uses = getFeatureResource(f.name, {
      className: f.className,
      classLevel: Math.max(Number(own?.level) || 0, f.level || 1),
      ruleset: f.edition,
      abilityMods,
      classTable,
      description: f.description,
    });
    return uses && uses.max > 0 ? { ...entry, trackedResource: { max: uses.max, resetOn: uses.resetOn || 'LR' } } : entry;
  });
}

/** What picking a suggestion puts in the Add Feature form. */
export function suggestionToFeatureFields(suggestion) {
  // An option's first line is what it is ("Eldritch Invocation"); everything else says where it comes from
  const note =
    suggestion.origin === 'option'
      ? [suggestion.originLine, suggestion.description].filter(Boolean).join('\n\n')
      : withOriginLine(suggestion.origin, suggestion.description);
  const base = { name: suggestion.name, note };
  const uses = suggestion.trackedResource;
  return uses ? { ...base, tracked: true, max: uses.max, resetOn: uses.resetOn } : { ...base, tracked: false };
}
