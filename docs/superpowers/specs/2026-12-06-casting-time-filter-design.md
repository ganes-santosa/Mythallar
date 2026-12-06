# Casting Time Filter — Design

**Date:** 2026-12-06
**Scope:** Small change

## Intent
Allow players to filter spells by **Casting Time** (`Action`, `Bonus Action`, `Reaction`, `Other`) in both the **Spell Library** and the **Spellbook**.

## Goals & Non-Goals
- **Goals:**
  - Single-select `<select>` dropdown (`All Casting Times`, `Action`, `Bonus Action`, `Reaction`, `Other`) in both `FilterBar` and `SpellbookView`.
  - Consistent matching across static catalogue strings (`1 action`, `1 bonus`, `1 reaction`, `1 minute`, `10 minute`, `1 hour`, `8 hour`, `12 hour`, `24 hour`) and homebrew variations (`1 bonus action`, `10 minutes`, `1 reaction, which you take...`).
  - Included in `isFiltered` and `Reset filters` in both views.
- **Non-goals:** Multi-select toggle pills, custom time-range inputs, or changing the `spells.json` schema.

## Approaches Considered
1. **Inside each existing `Filters` dropdown grid (Selected):** Adds `Casting Time` alongside Level, Class, and School (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6` in `FilterBar`, `grid-cols-2 sm:grid-cols-4` in `SpellbookView`). Keeps the mobile search bar spacious and matches all other dropdown filters.
2. **Inline in the search bar row:** Rejected because it crowds the `384px–390px` mobile search input (especially alongside `+ Homebrew` in the Library) and splits dropdown filters across two places.

## Design
- **Shared helper (`matchesCastingTime(time, castingTimeFilter)` in `src/hooks/useSpellFilter.js`):**
  - `'all'` or falsy → `true`.
  - Normalize `(time || '').trim().toLowerCase()`.
  - `'action'` → matches `action` without `bonus` or `reaction` (e.g. `1 action`).
  - `'bonus'` → includes `bonus` (e.g. `1 bonus`, `1 bonus action`).
  - `'reaction'` → includes `reaction` (e.g. `1 reaction`, `1 reaction, ...`).
  - `'other'` → anything else (minutes, hours, special, empty).
- **Spell Library (`src/components/Catalog/FilterBar.jsx` + `src/hooks/useSpellFilter.js` + `src/App.jsx`):**
  - Add `castingTime: 'all'` to `INITIAL_FILTERS` (or default `'all'` in `filterSpells` and `FilterBar`).
  - Add `<select aria-label="Filter by Casting Time">` in the dropdown grid (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`, removing `col-span-2` on Source since 6 items divide evenly in 2, 3, and 6 columns).
- **Spellbook (`src/components/Spellbook/SpellbookView.jsx`):**
  - Add `castingTime: 'all'` to `INITIAL_FILTERS`, `isFiltered`, and the filter loop using `matchesCastingTime(spell.time, filters.castingTime)`.
  - Add `<select aria-label="Filter Spellbook by Casting Time">` in the dropdown grid (`grid-cols-2 sm:grid-cols-4`).
