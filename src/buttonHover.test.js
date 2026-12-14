import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The shared hover for toolbar and header buttons: the background lightens one step, nothing else.
describe('btn-hover', () => {
  const css = readFileSync(resolve(__dirname, 'index.css'), 'utf8');
  const rule = css.match(/\.btn-hover\s*\{([^}]*)\}/);

  it('is defined once in index.css', () => {
    expect(rule).not.toBeNull();
    expect(css.match(/\.btn-hover\s*\{/g)).toHaveLength(1);
  });

  it('only lightens the background on hover, with no outline', () => {
    const body = rule[1];
    expect(body).toMatch(/hover:bg-dnd-hover/);
    expect(body).toMatch(/transition-colors/);
    expect(body).not.toMatch(/ring|border|outline/);
  });
});
