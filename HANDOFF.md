# HANDOFF

## Release v3.3.0 (in progress on branch `feat/weapons-table`, not merged to master)

## Current state
- **Branch**: `feat/weapons-table` (pushed). Master holds v3.2.9. Continue with `git fetch; git checkout feat/weapons-table`.
- **Weapons table**: equip rows styled like prepared spells (bookmark strip, ring, glow); Unarmed Strike always equipped with a fist icon; Hide/Show Unequipped animates rows and the container height (`useFlipList`).
- **Attack math** (`src/utils/weaponAttacks.js`): ability (finesse incl. Darts), proficiency, magic, misc; fighting style feats (Archery, Dueling, Thrown Weapon Fighting); Monk Martial Arts die on Unarmed Strike. Hover the Hit and Damage cells for a breakdown.
- **Mastery**: Master/Mastered button in the weapon detail card (Weapons and Items cards); the rules section expands under the notes. No mastery mode and no mastery chip.
- **Count pills** (`src/components/Common/CountPill.jsx`): Prepared, Known, Attune, Mastery are trackers; only the max number is clickable to change it. Attune pill body still toggles attune mode.
- **Hover rule**: shared `btn-hover` (lighten only). Width changes animate via `useAnimatedWidth`.
- **Verification**: 83 files, 906 tests green; build clean. Not yet checked by hand in a browser.

## Next up
- Hand-test the branch, then release 3.3.0 (version in `package.json`, `src/version.js`, this file), merge to master, tag, push.
- Product principle: "the app suggests, you confirm" (see PRD addendum). Level-up flow plan in `docs/superpowers/specs/2026-12-14-level-up-flow-design.md`.
- Level-up flow: full class features from 5etools (all levels + class table columns), hand-kept resource table, HP roll/average, auto features and resources, choices step, undo.

## Open questions
- Should 2014 mastery become a per-character setting instead of always on?
- Homebrew spells have no `isLegacy`, so "2014 Legacy" filter hides them and "2024 Modern" shows them.
- 2014 fighting styles are class features, not feats, so the weapon math only sees them if added as a feat.
