import { describe, it, expect } from 'vitest';
import { resolveItemEntryRefs, fillVariantVars, variantBaseType, resolveItemCopies } from './itemEntries.mjs';

const TEMPLATES = [
  { name: 'Ring of Resistance', source: 'DMG', entriesTemplate: ['You have resistance to {{item.resist}} damage while wearing this ring. The ring is set with {{item.detail1}}.'] },
  { name: 'Ring of Resistance', source: 'XDMG', entriesTemplate: ['You have Resistance to {{getFullImmRes item.resist}} damage while wearing this ring. The ring is set with {{item.detail1}}.'] },
  { name: 'Scroll of Protection', source: 'XDMG', entriesTemplate: ['{{item.detail2}} can\'t enter.', { type: 'entries', name: 'Limit', entries: ['An {{item.detail1}} inside ends it.'] }] },
];

describe('resolveItemEntryRefs', () => {
  it('replaces a shared-text reference with the text, filled in from the item', () => {
    const item = { name: 'Ring of Acid Resistance', source: 'DMG', resist: ['acid'], detail1: 'pearl', entries: ['{#itemEntry Ring of Resistance}'] };
    expect(resolveItemEntryRefs(item.entries, item, TEMPLATES)).toEqual([
      'You have resistance to acid damage while wearing this ring. The ring is set with pearl.',
    ]);
  });

  it('follows the source named in the reference and capitalises 2024 damage types', () => {
    const item = { name: 'Ring of Acid Resistance', source: 'XDMG', resist: ['acid'], detail1: 'pearl', entries: ['{#itemEntry Ring of Resistance|XDMG}'] };
    expect(resolveItemEntryRefs(item.entries, item, TEMPLATES)).toEqual([
      'You have Resistance to Acid damage while wearing this ring. The ring is set with pearl.',
    ]);
  });

  it('fills nested entries and keeps the item\'s own text around the reference', () => {
    const item = { source: 'XDMG', detail1: 'Fey', detail2: 'Fey', entries: ['Own text.', '{#itemEntry Scroll of Protection|XDMG}'] };
    expect(resolveItemEntryRefs(item.entries, item, TEMPLATES)).toEqual([
      'Own text.',
      'Fey can\'t enter.',
      { type: 'entries', name: 'Limit', entries: ['An Fey inside ends it.'] },
    ]);
  });

  it('drops a reference it cannot find instead of showing the raw tag', () => {
    expect(resolveItemEntryRefs(['{#itemEntry Nothing}'], { source: 'DMG' }, TEMPLATES)).toEqual([]);
  });
});

describe('fillVariantVars', () => {
  it('fills bonus values from the variant', () => {
    expect(fillVariantVars('You have a {=bonusWeapon} bonus.', { bonusWeapon: '+1' })).toBe('You have a +1 bonus.');
    expect(fillVariantVars('a {=bonusAc} bonus to AC', { bonusAc: '+2' })).toBe('a +2 bonus to AC');
  });

  it('writes the kind of item for the base name; the `a` flag gives its article alone', () => {
    const vars = { baseName: 'arrow' };
    expect(fillVariantVars('{=baseName/at} {=baseName/l} of slaying; {=baseName/a} {=baseName/l} hits', vars))
      .toBe('An arrow of slaying; an arrow hits');
  });

  it('leaves out a value the generic item does not have', () => {
    expect(fillVariantVars('an extra 7 {=dmgType} damage', {})).toBe('an extra 7 damage');
  });
});

describe('variantBaseType', () => {
  it('reads both the 2014 flags and the 2024 type codes', () => {
    expect(variantBaseType([{ weapon: true }])).toBe('Weapon');
    expect(variantBaseType([{ type: 'LA|XPHB' }, { type: 'MA|XPHB' }])).toBe('Armor');
    expect(variantBaseType([{ type: 'S|XPHB' }])).toBe('Shield');
    expect(variantBaseType([{ type: 'A|XPHB' }, { type: 'AF|XDMG' }])).toBe('Ammunition');
    expect(variantBaseType([{ arrow: true }, { bolt: true }])).toBe('Ammunition');
    expect(variantBaseType(undefined)).toBeUndefined();
  });
});

describe('resolveItemCopies', () => {
  const base = {
    name: 'Band of Courage',
    source: 'ICC',
    rarity: 'rare',
    reqAttune: true,
    weight: 1,
    entries: ['While wearing this ring, you are brave.', 'It glows.', { type: 'entries', name: 'Curse', entries: ['Bad luck.'] }],
  };
  const resolve = (copy) => resolveItemCopies([base, copy]).find((i) => i.name === copy.name);

  it('gives a copied item the text and fields of the item it copies', () => {
    const copy = resolve({ name: 'Old Band', source: 'ICC', rarity: 'uncommon', _copy: { name: 'Band of Courage', source: 'ICC' } });
    expect(copy.entries).toEqual(base.entries);
    expect(copy.rarity).toBe('uncommon');
    expect(copy.reqAttune).toBe(true);
    expect(copy._copy).toBeUndefined();
  });

  it('applies the listed changes to the copied text', () => {
    const copy = resolve({
      name: 'Greater Band',
      source: 'ICC',
      _copy: {
        name: 'Band of Courage',
        source: 'ICC',
        _mod: {
          entries: [
            { mode: 'replaceArr', replace: { regex: '^While wearing this ring,' }, items: 'While wearing this ring, you are very brave.' },
            { mode: 'removeArr', names: 'Curse' },
            { mode: 'insertArr', index: 1, items: ['Inserted.'] },
            { mode: 'appendArr', items: 'Appended.' },
            { mode: 'replaceTxt', replace: 'glows', with: 'hums' },
          ],
          reqAttune: 'remove',
          weight: 'remove',
        },
      },
    });
    expect(copy.entries).toEqual(['While wearing this ring, you are very brave.', 'Inserted.', 'It hums.', 'Appended.']);
    expect(copy.reqAttune).toBeUndefined();
    expect(copy.weight).toBeUndefined();
    // the copied item is untouched
    expect(base.entries[1]).toBe('It glows.');
  });

  it('follows a copy of a copy and leaves an item alone when its source is missing', () => {
    const items = resolveItemCopies([
      base,
      { name: 'B', source: 'ICC', _copy: { name: 'Band of Courage', source: 'ICC', _mod: { entries: { mode: 'appendArr', items: 'B text.' } } } },
      { name: 'C', source: 'ICC', _copy: { name: 'B', source: 'ICC' } },
      { name: 'Lost', source: 'ICC', _copy: { name: 'Nowhere', source: 'ICC' } },
    ]);
    expect(items.find((i) => i.name === 'C').entries.at(-1)).toBe('B text.');
    expect(items.find((i) => i.name === 'Lost').entries).toBeUndefined();
  });
});
