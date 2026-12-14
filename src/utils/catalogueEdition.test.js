import { describe, it, expect } from 'vitest';
import { preferEdition } from './catalogueEdition';

const items = [
  { name: 'Longsword', source: 'PHB' },
  { name: 'Longsword', source: 'XPHB' },
  { name: 'Flame Tongue', source: 'DMG' },
  { name: 'Flame Tongue', source: 'XDMG' },
  { name: 'Moon Sickle', source: 'TCE' },
];

describe('preferEdition', () => {
  it('keeps one entry per name, from the character edition when there is one', () => {
    expect(preferEdition(items, '2024').map((i) => i.source)).toEqual(['XPHB', 'XDMG', 'TCE']);
    expect(preferEdition(items, '2014').map((i) => i.source)).toEqual(['PHB', 'DMG', 'TCE']);
  });

  it('leaves the list alone without an edition', () => {
    expect(preferEdition(items)).toBe(items);
  });
});
