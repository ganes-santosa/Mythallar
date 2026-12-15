import { describe, it, expect } from 'vitest';
import { parseToolProfs } from './backgroundTools.mjs';

describe('parseToolProfs', () => {
  it('keeps fixed tools', () => {
    expect(parseToolProfs([{ "thieves' tools": true }])).toEqual(["thieves' tools"]);
  });

  it('names a tool the player chooses instead of dropping it', () => {
    expect(parseToolProfs([{ anyGamingSet: 1 }])).toEqual(['Gaming Set (Your Choice)']);
    expect(parseToolProfs([{ anyMusicalInstrument: 1 }])).toEqual(['Musical Instrument (Your Choice)']);
    expect(parseToolProfs([{ anyArtisansTool: 1 }])).toEqual(["Artisan's Tools (Your Choice)"]);
    expect(parseToolProfs([{ anyGamingSet: 2 }])).toEqual(['Two Gaming Sets (Your Choice)']);
  });

  it('writes an either/or choice as one entry', () => {
    expect(parseToolProfs([{ choose: { from: ['gaming set', 'musical instrument'] } }]))
      .toEqual(['Gaming Set or Musical Instrument (Your Choice)']);
    expect(parseToolProfs([{ choose: { from: ['anyArtisansTool', "navigator's tools"] } }]))
      .toEqual(["Artisan's Tools or Navigator's Tools (Your Choice)"]);
    expect(parseToolProfs([{ choose: { from: ['gaming set', 'musical instrument', "thieves' tools"], count: 2 } }]))
      .toEqual(["Two of Gaming Set, Musical Instrument or Thieves' Tools (Your Choice)"]);
  });

  it('is empty without data', () => {
    expect(parseToolProfs(undefined)).toEqual([]);
  });
});
