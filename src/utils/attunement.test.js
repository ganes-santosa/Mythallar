import { describe, it, expect } from 'vitest';
import { getAutoAttunementMax, getAttunementMax } from './attunement';

describe('attunement max', () => {
  it('is 3, and more for high-level Artificers', () => {
    expect(getAutoAttunementMax([{ className: 'Fighter', level: 20 }])).toBe(3);
    expect(getAutoAttunementMax([{ className: 'Artificer', level: 9 }])).toBe(3);
    expect(getAutoAttunementMax([{ className: 'Artificer', level: 10 }])).toBe(4);
    expect(getAutoAttunementMax([{ className: 'Wizard', level: 2 }, { className: 'Artificer', level: 14 }])).toBe(5);
    expect(getAutoAttunementMax([{ className: 'Artificer', level: 18 }])).toBe(6);
    expect(getAutoAttunementMax()).toBe(3);
  });

  it('a hand-set max wins', () => {
    expect(getAttunementMax({ maxAttunement: 5 }, [{ className: 'Fighter', level: 1 }])).toBe(5);
    expect(getAttunementMax({}, [{ className: 'Artificer', level: 10 }])).toBe(4);
    // Every sheet is saved with 3, so 3 follows the rules
    expect(getAttunementMax({ maxAttunement: 3 }, [{ className: 'Artificer', level: 10 }])).toBe(4);
  });
});
