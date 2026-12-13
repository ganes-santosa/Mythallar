# HANDOFF

## Release v3.2.9 (unreleased changes on master)

## Current state (master)
- **Header Subclass & Edit Mode Cleanup**: Removed unsafe inline class/level/`+ Add Class`/remove controls from `CharacterSheetHeader` and `CharacterHeader` (progression lives exclusively in `LevelUpModal`). Moved `Background` to Row 3 (removing duplicate `Subclass / Tradition` and Lore `Background`). Added hybrid vanilla + `Custom / Homebrew...` subclass picker per class chip linked to `classes.json` (deduped across `XPHB`/`PHB`) and `autoAddSubclassNote`.
- **Character Builder**: Added 2014 & 2024 language selection (`src/utils/languageRules.js`) and Background detail viewer (Origin Feat + Ability Score Boost inner cards).
- **Casting Time Filter & UI Polish**: Added Casting Time filter (`Action`, `Bonus`, `Reaction`, `Other`) to Catalog and Spellbook filters; refined mobile/tablet padding, toast anchoring, and flat/borderless UI uniformity.
- **Features, Masteries & Builder Routing** (merged `feat/features-masteries-builder-routing`): Tracked Resources unified into `Features:` with `Track Uses` toggle and Passive cards; `Weapon Masteries:` subsection in Character Features (`src/utils/weaponMasteries.js`); `vitals.speedNotes` info/edit on speed chips; Level-1 builder routes speeds, traits, class features and 2014 background features to their proper homes instead of Feature Notes.
- **Verification**: Full suite green (70 test files, 680 tests passed). Production build clean.

## Next up
- **Weapons table (design in progress)**: right-pane `Weapons` accordion above Spell Slots, D&D Beyond-style columns (Attack, Range, Hit/DC, Damage, Notes), driven by inventory items with a `weapon` block parsed from 5etools `items-base.json` (`dmg1`, `dmg2`, `dmgType`, `range`, `property`, `mastery`). Lists all weapons with equip/unequip in both panes and a hide-unequipped toggle. Weapon Mastery moves out of Character Features into this panel (mastered weapon kinds + `Mastery: x/y` counter); migrate existing `weaponMasteries`. Open: inventory category model for weapons.
- Character recovery / soft-delete / level-up undo system.
- Deeper subclass feature integration into character sheet traits/features.
- Optional catalogue offline sync or progressive download for lower bundle footprint.

## Open questions
- Homebrew spells have no `isLegacy`, so "2014 Legacy" filter hides them and "2024 Modern" shows them.
- Catalog filter Reset does not clear `source` or `hideUA`; left as is per past decision.
