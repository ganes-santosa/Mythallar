import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FEATURE_ORIGINS, buildFeatureEntry, getFeatureOrigin, withOriginLine } from './featureEntries';
import { buildLevel1Character } from './characterGenerator';
import { planLevelUp } from './levelUp';

describe('withOriginLine', () => {
  it('puts the origin on the first line, then a blank line, then the description', () => {
    expect(withOriginLine('subclass', 'Starting at 2nd level...')).toBe('Subclass Feature\n\nStarting at 2nd level...');
    expect(withOriginLine('class', '  Regain HP.  ')).toBe('Class Feature\n\nRegain HP.');
    expect(withOriginLine('species', 'You have Darkvision.')).toBe('Species Feature\n\nYou have Darkvision.');
    expect(withOriginLine('race', 'You have Darkvision.')).toBe('Racial Feature\n\nYou have Darkvision.');
  });

  it('is just the origin line when there is no description', () => {
    expect(withOriginLine('class', '')).toBe('Class Feature');
    expect(withOriginLine('class', undefined)).toBe('Class Feature');
  });

  it('does not add the line twice', () => {
    expect(withOriginLine('class', 'Class Feature\n\nRegain HP.')).toBe('Class Feature\n\nRegain HP.');
  });

  it('refuses an entry without a known origin, so a new auto-add path cannot skip it', () => {
    expect(() => withOriginLine(undefined, 'Text')).toThrow(/origin/i);
    expect(() => withOriginLine('homebrew', 'Text')).toThrow(/origin/i);
    expect(() => buildFeatureEntry({ id: 'r1', name: 'Rage', description: 'Text' })).toThrow(/origin/i);
  });
});

describe('buildFeatureEntry', () => {
  it('builds an untracked entry with the origin line', () => {
    expect(buildFeatureEntry({ id: 'r1', name: 'Rage', origin: 'class', description: 'Text' })).toEqual({
      id: 'r1',
      name: 'Rage',
      tracked: false,
      note: 'Class Feature\n\nText',
      color: 'none',
    });
  });

  it('keeps the tracking fields it is given', () => {
    const entry = buildFeatureEntry({
      id: 'r1',
      name: 'Rage',
      origin: 'class',
      description: 'Text',
      tracking: { tracked: true, max: 2, current: 2, resetOn: 'LR', autoMax: true },
    });
    expect(entry).toEqual(expect.objectContaining({ tracked: true, max: 2, current: 2, resetOn: 'LR', autoMax: true }));
  });
});

describe('getFeatureOrigin', () => {
  it('reads the origin back from a note', () => {
    expect(getFeatureOrigin('Subclass Feature\n\nText')).toBe('subclass');
    expect(getFeatureOrigin('Racial Feature')).toBe('race');
    expect(getFeatureOrigin('Text with no origin')).toBeNull();
    expect(getFeatureOrigin('')).toBeNull();
  });
});

// Every class, subclass and species in the shipped data files, through the real builder and level-up
// code. New books arrive through the same files and the same code, so they are covered automatically.
describe('every auto-added feature says where it comes from (real data)', () => {
  const read = (name) => JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'public/data', name), 'utf8'));
  const classes = read('classes.json');
  const species = read('species.json');
  const labels = Object.values(FEATURE_ORIGINS);
  const firstLine = (note) => String(note || '').split('\n')[0];
  const speciesFor = (edition) => species.find((s) => s.edition === edition && s.name === 'Human') || species.find((s) => s.edition === edition);

  it('has data to check', () => {
    expect(classes.length).toBeGreaterThan(20);
    expect(species.length).toBeGreaterThan(100);
  });

  it('labels every species and subrace trait at character creation', () => {
    const cls = (edition) => classes.find((c) => c.edition === edition && c.name === 'Fighter');
    let checked = 0;
    for (const sp of species) {
      const expected = sp.edition === '2024' ? 'Species Feature' : 'Racial Feature';
      for (const sub of [null, ...(sp.subraces || [])]) {
        const char = buildLevel1Character({
          name: 'T',
          ruleset: sp.edition,
          selectedClass: { ...cls(sp.edition), level1Features: [] },
          selectedSpecies: sp,
          selectedSubrace: sub,
        });
        for (const r of char.sheet.trackedResources.filter((x) => !x.linkedFeatId)) {
          expect(`${sp.name} / ${r.name}: ${firstLine(r.note)}`).toBe(`${sp.name} / ${r.name}: ${expected}`);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('labels every class and subclass feature from level 1 to 20', () => {
    let checked = 0;
    for (const cls of classes) {
      for (const sub of cls.subclasses?.length ? cls.subclasses : [null]) {
        const subNames = new Set((sub?.features || []).map((f) => String(f.name).trim().toLowerCase()));
        const classNames = new Set((cls.features || []).map((f) => String(f.name).trim().toLowerCase()));
        let char = buildLevel1Character({
          name: 'T',
          ruleset: cls.edition,
          selectedClass: cls,
          selectedSpecies: { ...speciesFor(cls.edition), traits: [], subraces: [] },
          selectedSubclass: sub,
        });
        for (let lvl = 2; lvl <= 20; lvl++) {
          char = planLevelUp({ character: char, classRecord: cls, className: cls.name, subclass: sub?.name || '', hpGain: 1 }).next;
        }
        for (const r of char.sheet.trackedResources.filter((x) => !x.linkedFeatId)) {
          const where = `${cls.name} ${cls.edition} / ${sub?.name || '-'} / ${r.name}`;
          const label = firstLine(r.note);
          expect(`${where}: ${labels.includes(label) ? 'labelled' : `"${label.slice(0, 40)}"`}`).toBe(`${where}: labelled`);
          const key = r.name.trim().toLowerCase();
          if (subNames.has(key) && !classNames.has(key)) expect(`${where}: ${label}`).toBe(`${where}: Subclass Feature`);
          if (classNames.has(key) && !subNames.has(key)) expect(`${where}: ${label}`).toBe(`${where}: Class Feature`);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(2000);
  });
});
