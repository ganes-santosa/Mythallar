import { describe, it, expect } from 'vitest';
import { clean5eText, parseEntries } from './textCleaner';

describe('clean5eText', () => {
  it('cleans damage tags', () => {
    expect(clean5eText('deals {@damage 1d6} acid damage')).toBe('deals 1d6 acid damage');
  });

  it('cleans condition tags', () => {
    expect(clean5eText('target is {@condition charmed}')).toBe('target is charmed');
  });

  it('cleans spell tags with source', () => {
    expect(clean5eText('such as {@spell fireball|phb}')).toBe('such as fireball');
  });

  it('cleans dice tags with display override', () => {
    expect(clean5eText('roll {@dice 1d20+4|18}')).toBe('roll 18');
  });

  it('cleans filter tags with display override', () => {
    expect(clean5eText('transform into {@filter Large or smaller beast|bestiary|challenge rating=[&0;&4]}')).toBe('transform into Large or smaller beast');
  });

  it('uses the display text of a tag when it has one', () => {
    expect(clean5eText('a 5-foot {@variantrule Emanation [Area of Effect]|XPHB|Emanation}')).toBe('a 5-foot Emanation');
    expect(clean5eText('wield {@item longsword|phb|longswords}')).toBe('wield longswords');
    expect(clean5eText('the {@creature goblin|mm|goblins} flee')).toBe('the goblins flee');
  });

  it('drops the bracketed rules label from a rule name with no display text', () => {
    expect(clean5eText('a 20-foot {@variantrule Cone [Area of Effect]|XPHB}')).toBe('a 20-foot Cone');
    expect(clean5eText('is {@variantrule Hostile [Attitude]|XPHB}')).toBe('is Hostile');
  });

  it('keeps the DC in save and check tags', () => {
    expect(clean5eText('make a {@dc 15} Constitution saving throw')).toBe('make a DC 15 Constitution saving throw');
  });

  it('cleans tags nested inside other tags', () => {
    expect(clean5eText('{@note Note: an extra {@damage 2d6} damage, although {@link this is incorrect|https://example.com}.}'))
      .toBe('Note: an extra 2d6 damage, although this is incorrect.');
    expect(clean5eText('see {@i {@adventure Curse of Strahd, chapter 7|CoS|8}}')).toBe('see Curse of Strahd, chapter 7');
  });

  it('cleans tags that have no text of their own', () => {
    expect(clean5eText('one target. {@h}2d6 radiant damage')).toBe('one target. Hit: 2d6 radiant damage');
    expect(clean5eText('{@hit 8} to hit')).toBe('+8 to hit');
  });

  it('handles strings without tags or falsy input', () => {
    expect(clean5eText('simple text')).toBe('simple text');
    expect(clean5eText('')).toBe('');
    expect(clean5eText(null)).toBe('');
  });
});

describe('parseEntries', () => {
  it('renders named list items with entries arrays (e.g. Command, Create or Destroy Water)', () => {
    const raw = [
      'You do one of the following:',
      {
        type: 'list',
        style: 'list-hang-notitle',
        items: [
          {
            type: 'item',
            name: 'Create Water',
            entries: ['You create up to 10 gallons of clean water.'],
          },
          {
            type: 'item',
            name: 'Destroy Water',
            entries: ['You destroy up to 10 gallons of water in a {@variantrule Cube [Area of Effect]|XPHB|Cube}.'],
          },
        ],
      },
    ];

    expect(parseEntries(raw)).toEqual([
      'You do one of the following:',
      '• Create Water: You create up to 10 gallons of clean water.',
      '• Destroy Water: You destroy up to 10 gallons of water in a Cube.',
    ]);
  });

  it('preserves nested lists inside named entries blocks (e.g. Hallow, Guards and Wards)', () => {
    const raw = [
      {
        type: 'entries',
        name: 'Extra Effect',
        entries: [
          'You bind an extra effect to the area from the list below:',
          {
            type: 'list',
            items: [
              { type: 'item', name: 'Courage', entries: ['Frightened immune.'] },
              'Simple string item.',
            ],
          },
        ],
      },
    ];

    expect(parseEntries(raw)).toEqual([
      'Extra Effect: You bind an extra effect to the area from the list below:',
      '• Courage: Frightened immune.',
      '• Simple string item.',
    ]);
  });

  it('writes a two column table as "First: Second" lines under its caption and headings', () => {
    const raw = [{
      type: 'table',
      caption: 'Fast Crafting',
      colLabels: ["Artisan's Tools", 'Crafted Gear'],
      rows: [
        ["{@item Carpenter's Tools|XPHB}", '{@item Ladder|XPHB}, {@item Torch|XPHB}'],
        ["{@item Mason's Tools|XPHB}", '{@item Block and Tackle|XPHB}'],
      ],
    }];

    expect(parseEntries(raw)).toEqual([
      "Fast Crafting (Artisan's Tools / Crafted Gear):\nCarpenter's Tools: Ladder, Torch\nMason's Tools: Block and Tackle",
    ]);
  });

  it('writes roll ranges and numbers in table cells', () => {
    const raw = [{
      type: 'table',
      colLabels: ['{@dice d100}', 'Effect'],
      rows: [
        [{ type: 'cell', roll: { min: 1, max: 5, pad: true } }, 'Nothing happens.'],
        [{ type: 'cell', roll: { exact: 6 } }, 'You glow.'],
        [{ type: 'cell', roll: { min: 96, max: 0, pad: true } }, { type: 'cell', entry: 'You {@condition charmed} it.' }],
        [7, 'Seven.'],
      ],
    }];

    expect(parseEntries(raw)).toEqual([
      'd100 / Effect:\n01-05: Nothing happens.\n6: You glow.\n96-00: You charmed it.\n7: Seven.',
    ]);
  });

  it('labels the extra values of a wider table with their column headings', () => {
    const raw = [{
      type: 'table',
      caption: 'Teleportation',
      colLabels: ['Familiarity', 'Mishap', 'On Target'],
      rows: [
        ['Very familiar', '01–05', '25–100'],
        { type: 'row', row: ['Permanent circle', '—', '01–100'] },
        ['Unknown', '', ''],
      ],
      footnotes: ['* See the {@book book|DMG}.'],
    }];

    expect(parseEntries(raw)).toEqual([
      'Teleportation:\nVery familiar: Mishap: 01–05; On Target: 25–100\nPermanent circle: On Target: 01–100\nUnknown\n* See the book.',
    ]);
  });

  it('never leaves a [Table] placeholder', () => {
    expect(parseEntries([{ type: 'table', caption: 'Empty', rows: [] }])).toEqual(['Empty:']);
    expect(parseEntries([{ type: 'table', rows: [] }])).toEqual([]);
  });
});
