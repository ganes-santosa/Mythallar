import { describe, it, expect } from 'vitest';
import { pickSpeciesVariants } from './speciesSources.mjs';
import { buildSourceInfo } from './sources.mjs';

const info = buildSourceInfo([
  { id: 'PHB', published: '2014-08-19' },
  { id: 'XPHB', published: '2024-09-17' },
  { id: 'MPMM', published: '2022-01-25' },
  { id: 'ERLW', published: '2019-11-19' },
  { id: 'VRGR', published: '2021-05-18' },
  { id: 'EFA', published: '2025-12-09' },
  { id: 'LFL', published: '2025-11-18' },
]);
const v = (source) => ({ name: 'X', source });
const sources = (picked) => ({
  xphb: picked.xphbVariant?.source,
  modern: picked.modernVariant?.source,
  mpmm: picked.mpmmVariant?.source,
  classic: picked.classicVariant?.source,
  extra: picked.extraModern.map((e) => e.source),
});

describe('pickSpeciesVariants', () => {
  it('keeps the Player\'s Handbook prints for a core species, and sets a 2024 book\'s own version apart', () => {
    expect(sources(pickSpeciesVariants([v('PHB'), v('XPHB'), v('LFL')], info))).toEqual({
      xphb: 'XPHB', modern: undefined, mpmm: undefined, classic: 'PHB', extra: ['LFL'],
    });
  });

  it('uses a 2024 book for 2024 and the older prints for 2014', () => {
    expect(sources(pickSpeciesVariants([v('ERLW'), v('MPMM'), v('EFA')], info))).toEqual({
      xphb: undefined, modern: 'EFA', mpmm: 'MPMM', classic: 'ERLW', extra: [],
    });
  });

  it('falls back to the first older print, never a 2024 one, as the classic', () => {
    expect(sources(pickSpeciesVariants([v('EFA'), v('VRGR')], info)).classic).toBe('VRGR');
    expect(sources(pickSpeciesVariants([v('EFA')], info))).toEqual({ xphb: undefined, modern: 'EFA', mpmm: undefined, classic: undefined, extra: [] });
  });
});
