import { describe, it, expect } from 'vitest';
import { buildFeatureOptions, formatPrerequisite } from './featureOptionsData.mjs';

describe('formatPrerequisite', () => {
  it('writes level, pact, spell, item and other requirements as plain text', () => {
    expect(formatPrerequisite([{ level: { level: 5, class: { name: 'Warlock' } }, pact: 'Blade' }])).toBe('Level 5+ Warlock, Pact of the Blade');
    expect(formatPrerequisite([{ level: { level: 17, class: { name: 'Monk' }, subclass: { name: 'Four Elements' } } }])).toBe('Level 17+ Monk (Four Elements)');
    expect(formatPrerequisite([{ spell: ['eldritch blast#c'] }])).toBe('Eldritch Blast');
    expect(formatPrerequisite([{ spell: [{ entry: 'a Warlock Cantrip', entrySummary: 'Warlock Cantrip That Deals Damage' }] }])).toBe('Warlock Cantrip That Deals Damage');
    expect(formatPrerequisite([{ item: ['A suit of armor or a shield'] }])).toBe('A suit of armor or a shield');
    expect(formatPrerequisite([{ optionalfeature: ['pact of the blade|xphb'] }])).toBe('Pact of the Blade');
    expect(formatPrerequisite([{ otherSummary: { entry: 'x', entrySummary: 'Renown 25+' } }])).toBe('Renown 25+');
    expect(formatPrerequisite([{ pact: 'Tome' }, { pact: 'Chain' }])).toBe('Pact of the Tome or Pact of the Chain');
    expect(formatPrerequisite(undefined)).toBe('');
  });
});

describe('buildFeatureOptions', () => {
  const raw = {
    optionalfeature: [
      { name: 'Agonizing Blast', source: 'PHB', reprintedAs: ['Agonizing Blast|XPHB'], featureType: ['EI'], prerequisite: [{ spell: ['eldritch blast#c'] }], entries: ['Add your Charisma modifier to {@spell eldritch blast} damage.'] },
      { name: 'Agonizing Blast', source: 'XPHB', featureType: ['EI'], entries: ['New text.'] },
      { name: 'Archery', source: 'PHB', featureType: ['FS:F', 'FS:R'], entries: ['+2 to ranged attacks.'] },
      { name: 'Cloud Rune', source: 'TCE', featureType: ['RN'], entries: ['Rune text.'] },
      { name: 'Mystery', source: 'XX', featureType: ['ZZ'], entries: ['Unknown kind.'] },
    ],
    reward: [
      { name: 'Boon of Fate', source: 'DMG', type: 'Boon', entries: ['Fate text.'] },
      { name: 'Blessing of Health', source: 'XDMG', type: 'Blessing', entries: ['Health text.'] },
    ],
    charoption: [
      { name: 'Oracle', source: 'MOT', optionType: ['SG'], entries: ['Oracle text.'] },
      { name: 'Spy', source: 'IDRotF', optionType: ['CS'], entries: ['A secret.'] },
    ],
    boon: [{ name: 'Demonic Boon of Balor', source: 'MTF', type: 'Demonic', entries: ['Balor text.'] }],
  };
  const { options, skipped } = buildFeatureOptions(raw);
  const get = (name, source) => options.find((o) => o.name === name && o.source === source);

  it('writes class options with their kind, class, edition and prerequisite', () => {
    expect(get('Agonizing Blast', 'PHB')).toEqual({
      name: 'Agonizing Blast',
      source: 'PHB',
      edition: '2014',
      kind: 'Eldritch Invocation',
      classNames: ['Warlock'],
      description: 'Prerequisite: Eldritch Blast\n\nAdd your Charisma modifier to eldritch blast damage.',
    });
    expect(get('Agonizing Blast', 'XPHB')).toEqual(expect.objectContaining({ edition: '2024', description: 'New text.' }));
    expect(get('Archery', 'PHB')).toEqual(expect.objectContaining({ kind: 'Fighting Style', classNames: ['Fighter', 'Ranger'] }));
    // A book outside the two core sets is offered to both editions
    expect(get('Cloud Rune', 'TCE')).toEqual(expect.objectContaining({ kind: 'Rune', classNames: ['Fighter'] }));
    expect(get('Cloud Rune', 'TCE').edition).toBeUndefined();
  });

  it('writes boons, blessings and gifts, which belong to no class', () => {
    expect(get('Boon of Fate', 'DMG')).toEqual({ name: 'Boon of Fate', source: 'DMG', kind: 'Epic Boon', description: 'Fate text.' });
    expect(get('Blessing of Health', 'XDMG')).toEqual(expect.objectContaining({ kind: 'Blessing', edition: '2024' }));
    expect(get('Oracle', 'MOT')).toEqual(expect.objectContaining({ kind: 'Supernatural Gift' }));
    expect(get('Demonic Boon of Balor', 'MTF')).toEqual(expect.objectContaining({ kind: 'Demonic Boon' }));
  });

  it('reports what it leaves out instead of dropping it silently', () => {
    expect(get('Spy', 'IDRotF')).toBeUndefined();
    expect(get('Mystery', 'XX')).toBeUndefined();
    expect(skipped).toEqual(['Mystery|XX (unknown kind ZZ)']);
  });
});
