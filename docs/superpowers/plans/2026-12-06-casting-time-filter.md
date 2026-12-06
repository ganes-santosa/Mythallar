# Casting Time Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a single-select Casting Time dropdown (`All Casting Times`, `Action`, `Bonus Action`, `Reaction`, `Other`) to both the Spell Library (`FilterBar`) and the Spellbook (`SpellbookView`).

**Architecture:** Export a shared pure `matchesCastingTime(time, castingTime)` helper from `src/hooks/useSpellFilter.js` and wire `castingTime` (`'all' | 'action' | 'bonus' | 'reaction' | 'other'`) into `filterSpells`, `FilterBar`, `App.jsx` initial filter state, and `SpellbookView`.

**Tech Stack:** React 18, Tailwind 3, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-06-casting-time-filter-design.md`

## Global Constraints
- Follow Title Case for all UI labels (`All Casting Times`, `Action`, `Bonus Action`, `Reaction`, `Other`).
- Zero outline borders on nested controls inside panels (`bg-dnd-card` on `bg-dnd-panel`, `focus:ring-1 focus:ring-white/20` matching existing `<select>` elements).
- Write a failing test first, then implement, and leave the full test suite (`npm.cmd test -- --run`) and build (`npm.cmd run build`) green.

## Review Focus
- `1 bonus` (static catalogue) and `1 bonus action` (homebrew) must both match `bonus`, and neither may match `action`.
- `1 reaction, which you take when...` (reaction with trigger text) must match `reaction`, and must not match `action`.
- `1 minute`, `10 minute`, `10 minutes`, `1 hour`, `8 hour`, `24 hour`, and `Special` must match `other`.
- Missing/undefined/empty `spell.time` must safely match `all` and `other` without throwing.
- Selecting a casting time must activate `isFiltered` (highlighting `Reset filters` / `Filters` indicator) and resetting filters must restore `castingTime: 'all'`.

---

### Task 1: Shared `matchesCastingTime` helper and `filterSpells` integration

**Files:**
- Modify: `src/hooks/useSpellFilter.js`
- Test: `src/hooks/useSpellFilter.test.js`

**Interfaces:**
- Produces: `export function matchesCastingTime(time, castingTime = 'all'): boolean`
- Modifies: `filterSpells(spells, filters)` to read `filters.castingTime = 'all'` and filter via `matchesCastingTime(spell.time, castingTime)`.

- [ ] **Step 1: Write the failing tests in `src/hooks/useSpellFilter.test.js`**

Add tests for `matchesCastingTime` and `filterSpells(..., { castingTime })` covering:
- `all` / undefined returns all spells
- `action` matches `'1 action'` and excludes `'1 bonus'`, `'1 bonus action'`, `'1 reaction'`, `'10 minute'`
- `bonus` matches both `'1 bonus'` and `'1 bonus action'`
- `reaction` matches `'1 reaction'` and `'1 reaction, which you take when you see a creature'`
- `other` matches `'1 minute'`, `'10 minute'`, `'1 hour'`, `'Special'`, and `undefined`

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- --run src/hooks/useSpellFilter.test.js`
Expected: FAIL (`matchesCastingTime` is not exported / `castingTime` filter is ignored).

- [ ] **Step 3: Implement `matchesCastingTime` and wire into `filterSpells` in `src/hooks/useSpellFilter.js`**

Normalize `(time || '').trim().toLowerCase()`. Return `true` for `!castingTime || castingTime === 'all'`. For `'bonus'` check `t.includes('bonus')`, for `'reaction'` check `t.includes('reaction')`, for `'action'` check `t.includes('action') && !t.includes('bonus') && !t.includes('reaction')`, and for `'other'` return `!t.includes('action') && !t.includes('bonus') && !t.includes('reaction')`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm.cmd test -- --run src/hooks/useSpellFilter.test.js`
Expected: PASS

---

### Task 2: Spell Library `FilterBar` dropdown and `App.jsx` initial filter state

**Files:**
- Modify: `src/components/Catalog/FilterBar.jsx`
- Modify: `src/App.jsx` (add `castingTime: 'all'` to catalog `filters` initial state & reset if applicable)
- Test: `src/components/Catalog/FilterBar.test.jsx`

**Interfaces:**
- Consumes: `filters.castingTime` (`'all' | 'action' | 'bonus' | 'reaction' | 'other'`) and `onChange`.
- Produces: `<select aria-label="Filter by Casting Time">` in `FilterBar`'s dropdown grid (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`, Source `<select>` without `col-span-2`).

- [ ] **Step 1: Write the failing test in `src/components/Catalog/FilterBar.test.jsx`**

Test that expanding `Filters` renders `<select aria-label="Filter by Casting Time">` with options `All Casting Times`, `Action`, `Bonus Action`, `Reaction`, `Other`, and changing it to `'bonus'` calls `onChange` with `expect.objectContaining({ castingTime: 'bonus' })`. Also verify `Reset Filters` appears when `castingTime: 'reaction'` is active.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- --run src/components/Catalog/FilterBar.test.jsx`
Expected: FAIL (`Unable to find an element with the label text: Filter by Casting Time`).

- [ ] **Step 3: Update `FilterBar.jsx` and `App.jsx`**

1. In `src/components/Catalog/FilterBar.jsx`:
   - Include `filters.castingTime && filters.castingTime !== 'all'` in `isFiltered` and reset `castingTime: 'all'` in the Reset Filters handler (if present in `FilterBar.jsx`).
   - Update dropdown grid classes to `grid-cols-2 sm:grid-cols-3 lg:grid-cols-6` and remove `col-span-2 sm:col-span-1` from Source.
   - Add `<select aria-label="Filter by Casting Time">` with options `all` (`All Casting Times`), `action` (`Action`), `bonus` (`Bonus Action`), `reaction` (`Reaction`), `other` (`Other`).
2. In `src/App.jsx`:
   - Add `castingTime: 'all'` to initial `filters` state (and any reset helper).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm.cmd test -- --run src/components/Catalog/FilterBar.test.jsx`
Expected: PASS

---

### Task 3: Spellbook `SpellbookView` Casting Time dropdown

**Files:**
- Modify: `src/components/Spellbook/SpellbookView.jsx`
- Test: `src/components/Spellbook/SpellbookView.test.jsx`

**Interfaces:**
- Consumes: `matchesCastingTime` from `../../hooks/useSpellFilter`
- Modifies: `INITIAL_FILTERS`, `isFiltered`, the spellbook filter loop, and the dropdown grid (`grid-cols-2 sm:grid-cols-4`).

- [ ] **Step 1: Write the failing test in `src/components/Spellbook/SpellbookView.test.jsx`**

Test that opening `Filters` in `SpellbookView` renders `<select aria-label="Filter Spellbook by Casting Time">`, selecting `'bonus'` filters the displayed spellbook spells to bonus-action spells only, marks the filter toggle as active, and clicking `Reset filters` restores all spells and resets `castingTime` to `'all'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test -- --run src/components/Spellbook/SpellbookView.test.jsx`
Expected: FAIL (`Unable to find an element with the label text: Filter Spellbook by Casting Time`).

- [ ] **Step 3: Implement Casting Time filter in `src/components/Spellbook/SpellbookView.jsx`**

1. Import `matchesCastingTime` from `../../hooks/useSpellFilter`.
2. Add `castingTime: 'all'` to `INITIAL_FILTERS`, include `filters.castingTime !== 'all'` in `isFiltered`, and add `if (!matchesCastingTime(spell.time, filters.castingTime)) continue;` in the spellbook filter loop.
3. Update the dropdown grid from `grid-cols-1 sm:grid-cols-3` to `grid-cols-2 sm:grid-cols-4` and add `<select aria-label="Filter Spellbook by Casting Time">` with options `All Casting Times`, `Action`, `Bonus Action`, `Reaction`, `Other`.

- [ ] **Step 4: Run full test suite and build**

Run: `npm.cmd test -- --run` and `npm.cmd run build`
Expected: All test files pass and production build succeeds.
