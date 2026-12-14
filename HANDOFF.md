# HANDOFF

## Release v3.3.0 (in progress on branch `feat/weapons-table`, not merged to master)

## Current state
- **Branch**: `feat/weapons-table` (pushed to origin). Master still holds the v3.2.9 work. Continue with `git fetch; git checkout feat/weapons-table`.
- **Weapons table**: right-pane `Weapons` accordion (Attack, Range, Hit/DC, Damage, Notes) driven by inventory items with a `weapon` block; equip/unequip, Hide Unequipped, unarmed strike row, FLIP reorder animation.
- **Weapon Mastery**: lives only in the Weapons panel header pill (`Mastery: x / y`), which toggles mastery mode; editable max with Auto reset; "Also Mastered" chips for kinds with no weapon. Shown for every character (2014 as a house rule, auto max 0). Auto max = class table + 2024 Weapon Master feat (`getAutoMasteryMaxForSheet` in `src/utils/weaponAttacks.js`).
- **Items**: Weapon checkbox in the item form, Base Weapon autocomplete (typed full names auto-pick on blur), collapsible Adjustments, property pills.
- **Proficiency**: `src/utils/weaponProficiency.js` resolves proficiency (classes, species, feats, Firearms); Proficiencies card has autocomplete and feat-granted chips.
- **Dropdowns**: all use `src/components/Common/FloatingLayer.jsx` (portal, flips up, follows content/anchor, height capped to viewport).
- **Animations**: `useFlipList`, `Expandable`, `SmoothSize` on the item viewer; fade keyframes in `index.css`.
- **Verification**: 80 files, 848 tests green; build clean. Animations and dropdown placement not yet checked by hand in a browser.

## Next up
- Hand-test the branch in a browser (animations, dropdowns near screen edges, mastery pill).
- When happy: release 3.3.0 (`npm.cmd version 3.3.0 --no-git-tag-version`, `src/version.js`, this file), merge `feat/weapons-table` into master, tag, push.
- Optional: float spellbook hint popovers; left-align numeric weapon field values; align ResourcesCard viewer cards; mastery picks in the Character Builder.
- Character recovery / soft-delete / level-up undo system.
- Deeper subclass feature integration into character sheet traits/features.

## Open questions
- Should 2014 mastery become a per-character setting instead of always on?
- Homebrew spells have no `isLegacy`, so "2014 Legacy" filter hides them and "2024 Modern" shows them.
- Catalog filter Reset does not clear `source` or `hideUA`; left as is per past decision.
