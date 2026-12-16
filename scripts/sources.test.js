import { describe, it, expect } from 'vitest';
import { buildSourceInfo, isExcludedSource } from './sources.mjs';

describe('isExcludedSource', () => {
  it('leaves out World of Warcraft and playtest books, and reads everything else', () => {
    expect(isExcludedSource('WoW')).toBe(true);
    expect(isExcludedSource('UATheMysticClass')).toBe(true);
    expect(isExcludedSource('')).toBe(true);
    expect(isExcludedSource('FRHoF')).toBe(false);
    expect(isExcludedSource('SomeBookFromNextYear')).toBe(false);
  });
});

describe('buildSourceInfo', () => {
  const info = buildSourceInfo([
    { id: 'PHB', name: "Player's Handbook (2014)", published: '2014-08-19' },
    { id: 'XPHB', name: "Player's Handbook (2024)", published: '2024-09-17' },
    { id: 'LFL', name: 'Lorwyn: First Light', published: '2025-11-18' },
    { id: 'PSA', name: 'Plane Shift: Amonkhet' },
  ]);

  it('treats a book from the 2024 Player\'s Handbook onward as 2024 rules', () => {
    expect(info.isModern('XPHB')).toBe(true);
    expect(info.isModern('LFL')).toBe(true);
    expect(info.isModern('PHB')).toBe(false);
    // No date, or a book it has never heard of: older
    expect(info.isModern('PSA')).toBe(false);
    expect(info.isModern('Unknown')).toBe(false);
  });

  it('lets the record say which edition it is', () => {
    expect(info.isModern('PHB', { edition: 'one' })).toBe(true);
    expect(info.isModern('LFL', { edition: 'classic' })).toBe(false);
  });

  it('gives the book a readable name', () => {
    expect(info.bookName('LFL')).toBe('Lorwyn: First Light');
    expect(info.bookName('ZZZ')).toBe('ZZZ');
  });
});
