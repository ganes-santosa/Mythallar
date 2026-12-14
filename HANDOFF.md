# HANDOFF

## Release v3.3.0 (in progress on branch `feat/weapons-table`, not merged to master)

## Current state
- **Branches**: `feat/weapons-table` (pushed: weapons table, attack math, count pills; awaits hand-test) and `feat/level-up-flow` (built on top of it). Master holds v3.2.9.
- **Principle**: "the app suggests, you confirm" (PRD addendum, AGENTS.md). Design: `docs/superpowers/specs/2026-12-14-level-up-flow-design.md`.
- **Class data**: `npm run update-classes` now also writes `features` (all levels) and `table` (class table columns) per class (`scripts/classTable.mjs`).
- **Resource table** (`src/utils/featureResources.js`): hand-kept uses and resets for limited-use class features, 2024 and 2014. The builder uses it first for level 1 features (species traits do not).
- **Level-up engine** (`src/utils/levelUp.js`): `planLevelUp` adds HP to max and current, the hit die, new class and subclass features (placeholders skipped, repeats appended to the existing note), raises resource uses that follow the rules (hand-set max kept, spent uses kept), slot changes, remaining choices, and an undo snapshot. `undoLevelUp` restores level, classes, vitals, resources, identity, notes and checklist.
- **Level Up modal**: Class step, then Review (Take Average / Roll / typed HP, New Features, Improved Features, More Uses, Still To Choose), then Level Up. Undo Level Up (two-click) on the class step.
- **Verification**: 86 files, 942 tests green; build clean. Neither branch checked by hand in a browser yet.

## Next up
- Hand-test both branches, then release 3.3.0 (weapons) and 3.4.0 (level up).
- v2: ASI/feat picker and spell picker in the Review step; feature replacements (Fighting Style swaps).

## Open questions
- Should 2014 mastery become a per-character setting instead of always on?
- Homebrew spells have no `isLegacy`, so "2014 Legacy" filter hides them and "2024 Modern" shows them.
- 2014 fighting styles are class features, not feats, so the weapon math only sees them if added as a feat.
- Subclass features are added both as Features & Resources entries and as the subclass note. Keep both?
