import { describe, it, expect } from 'vitest';
import { classEdition, pickSubclasses } from './classSources.mjs';

describe('classEdition', () => {
  it('uses the two Player\'s Handbooks, and for the Artificer its own two books', () => {
    expect(classEdition({ name: 'Fighter', source: 'XPHB' })).toBe('2024');
    expect(classEdition({ name: 'Fighter', source: 'PHB' })).toBe('2014');
    expect(classEdition({ name: 'Artificer', source: 'EFA' })).toBe('2024');
    expect(classEdition({ name: 'Artificer', source: 'TCE' })).toBe('2014');
    expect(classEdition({ name: 'Demon Hunter', source: 'WoW' })).toBeNull();
  });
});

describe('pickSubclasses', () => {
  const sub = (name, source, classSource, extra = {}) => ({ name, shortName: name, source, className: 'Cleric', classSource, ...extra });
  const RAW = [
    sub('Life Domain', 'PHB', 'PHB'),
    sub('Life Domain', 'PHB', 'XPHB', { _copy: {} }),
    sub('Life Domain', 'XPHB', 'XPHB'),
    sub('Knowledge Domain', 'PHB', 'PHB'),
    sub('Knowledge Domain', 'PHB', 'XPHB', { _copy: {} }),
    sub('Knowledge Domain', 'FRHoF', 'XPHB'),
    sub('Forge Domain', 'XGE', 'PHB'),
    sub('Forge Domain', 'XGE', 'XPHB', { _copy: {} }),
    sub('Shadow Domain', 'WoW', 'XPHB'),
    { name: 'Champion', shortName: 'Champion', source: 'XPHB', className: 'Fighter', classSource: 'XPHB' },
  ];
  const names = (cls) => pickSubclasses(RAW, cls, (s) => s === 'WoW').map((s) => `${s.name}|${s.source}|${s.isModern ? 'modern' : 'legacy'}`);

  it('gives the 2024 class its own subclasses, new books included, plus older ones with no 2024 version', () => {
    expect(names({ name: 'Cleric', source: 'XPHB' })).toEqual([
      'Life Domain|XPHB|modern',
      'Knowledge Domain|FRHoF|modern',
      'Forge Domain|XGE|legacy',
    ]);
  });

  it('gives the 2014 class only what was written for it', () => {
    expect(names({ name: 'Cleric', source: 'PHB' })).toEqual(['Life Domain|PHB|legacy', 'Knowledge Domain|PHB|legacy', 'Forge Domain|XGE|legacy']);
  });
});
