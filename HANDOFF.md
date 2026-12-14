# HANDOFF

## Release v3.3.0 (in progress on branch `feat/weapons-table`, not merged to master)

## Current state
- **Branches**: `feat/weapons-table` (pushed: weapons table, attack math, count pills; awaits hand-test) and `feat/level-up-flow` (built on top of it). Master holds v3.2.9.
- **Principle**: "the app suggests, you confirm" (PRD addendum, AGENTS.md). Design: `docs/superpowers/specs/2026-12-14-level-up-flow-design.md`.
- **Class data**: `npm run update-classes` now also writes `features` (all levels) and `table` (class table columns) per class (`scripts/classTable.mjs`).
- **Resource table** (`src/utils/featureResources.js`): hand-kept uses and resets for limited-use class features, 2024 and 2014. The builder uses it first for level 1 features (species traits do not).
- **Level-up engine** (`src/utils/levelUp.js`): `planLevelUp` adds HP to max and current, the hit die, new class and subclass features (placeholders skipped, repeats appended to the existing note), raises resource uses that follow the rules (hand-set max kept, spent uses kept), slot changes, remaining choices, and an undo snapshot. `undoLevelUp` restores level, classes, vitals, resources, identity, notes and checklist.
- **Level Up modal**: Class step, then Review, then Level Up. Review: Hit Points panel (Current / Next Level, editable die value with Max / Avg / Roll and slot spin, CON Mod, Misc Bonus auto from Tough / Dwarven Toughness), ASI or feat picker at ASI levels (shared `FeatCombobox`, also used by the builder; ASI = two +1 picks, same twice for +2; higher CON and Tough add HP for every level), New Features, Improved Features, More Uses, Still To Choose. Skill-choice features (Expertise, Scholar, Deft Explorer, Primal Knowledge; `src/utils/skillChoices.js`) get a chip picker (shared `SkillPickChips`, also used by the builder) that writes expertise/proficiency to the sheet; one-time ones are not added as feature entries when picked. Resource reminders are marked done automatically. Undo Level Up (two-click) also removes the feat taken.
- **Rules audit (2026-12-14)**: 25 rule bugs found; fixed in five batches on `feat/level-up-flow`: (1) spellcasting by edition (`src/utils/spellSlots.js`: 2024 prepared tables, third casters, real ability mods, `pickSlotForCast`), (2) rests and vitals (`src/utils/rests.js`, `src/utils/hitPoints.js`: Long Rest heals to full and follows the edition for hit dice, Short Rest regains per `srRegain`, rest summary toast with Undo, death saves on damage and healing, Exhaustion effect text, 2014 hit die minimum 0), (3) creation (`src/utils/featureOptions.js`: either/or class features picked in the builder and level up; 2014 racial ability picks; level 1 subclass for 2014 Cleric, Sorcerer, Warlock; class tools; Dwarven Toughness by trait; species data re-fetched for subrace speed, Half-Elf +2 CHA and variant subraces), (4) combat (Monk weapons use DEX and the Martial Arts die; Tavern Brawler and Unarmed Fighting on Unarmed Strike; a thrown melee weapon keeps Dueling; Artificer attunement max; a note when attuning or mastering goes over; weapon picker offers the character's edition; Hit and Damage breakdown in the weapon detail card), (5) level up (ASI capped at 20, feat picker limited to what an ASI level gives, Epic Boon at 19, checklist text per edition with the 2014 class reminders off for 2024, Battle Master dice and other subclass and late class resources, Draconic Resilience HP).
- **Verification**: 94 files, 1051 tests green; build clean. Neither branch checked by hand in a browser yet.

## Next up
- Hand-test both branches, then release 3.3.0 (weapons) and 3.4.0 (level up).
- Audit leftovers: class table cells that say Unlimited (level 20 Rage) fall back to the last number; multiclass prerequisites and proficiencies; feat prerequisites (STR 13+) are not checked; 2014 Rogue Expertise cannot pick Thieves' Tools; upcast choice and Concentration when casting; Extra cantrip from Thaumaturge / Magician is not counted.
- v2: spell picker in the Review step; feature replacements (Fighting Style swaps).

## Open questions
- Should 2014 mastery become a per-character setting instead of always on?
- Homebrew spells have no `isLegacy`, so "2014 Legacy" filter hides them and "2024 Modern" shows them.
- 2014 fighting styles are class features, not feats, so the weapon math only sees them if added as a feat.
