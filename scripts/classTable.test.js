import { describe, it, expect } from 'vitest';
import { formatTableCell, buildClassTable, buildClassFeatures } from './classTable.mjs';

describe('formatTableCell', () => {
  it('formats every 5etools cell type', () => {
    expect(formatTableCell(3)).toBe('3');
    expect(formatTableCell('4')).toBe('4');
    expect(formatTableCell({ type: 'bonus', value: 2 })).toBe('+2');
    expect(formatTableCell({ type: 'bonusSpeed', value: 10 })).toBe('+10 ft.');
    expect(formatTableCell({ type: 'dice', toRoll: [{ number: 3, faces: 6 }] })).toBe('3d6');
    expect(formatTableCell(undefined)).toBe('');
  });
});

describe('buildClassTable', () => {
  it('flattens column groups into one row per level and cleans labels', () => {
    const groups = [
      { colLabels: ['Rages', 'Rage Damage'], rows: Array.from({ length: 20 }, (_, i) => [String(2 + Math.floor(i / 5)), { type: 'bonus', value: 2 }]) },
      { colLabels: ['{@filter Cantrips|spells|level=0|class=Cleric}'], rows: Array.from({ length: 20 }, () => [3]) },
      { title: 'Spell Slots per Spell Level', colLabels: ['1st'], rowsSpellProgression: [[2]] },
    ];
    const table = buildClassTable(groups);
    expect(table.columns).toEqual(['Rages', 'Rage Damage', 'Cantrips']);
    expect(table.rows).toHaveLength(20);
    expect(table.rows[0]).toEqual(['2', '+2', '3']);
    expect(table.rows[5]).toEqual(['3', '+2', '3']);
  });

  it('is empty for a class with no extra columns', () => {
    expect(buildClassTable([])).toEqual({ columns: [], rows: [] });
  });
});

describe('buildClassFeatures', () => {
  it('keeps every level of one class edition, without variants', () => {
    const raw = [
      { name: 'Action Surge', className: 'Fighter', source: 'XPHB', level: 2, entries: ['Take one more action.'] },
      { name: 'Second Wind', className: 'Fighter', source: 'XPHB', level: 1, entries: ['Heal.'] },
      { name: 'Second Wind', className: 'Fighter', source: 'PHB', level: 1, entries: ['Old heal.'] },
      { name: 'Martial Versatility', className: 'Fighter', source: 'XPHB', level: 4, isClassFeatureVariant: true, entries: ['x'] },
    ];
    const parse = (entries) => entries;
    expect(buildClassFeatures(raw, { className: 'Fighter', source: 'XPHB' }, parse)).toEqual([
      { name: 'Second Wind', level: 1, description: 'Heal.' },
      { name: 'Action Surge', level: 2, description: 'Take one more action.' },
    ]);
  });
});
