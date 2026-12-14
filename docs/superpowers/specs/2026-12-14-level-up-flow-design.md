# Level-Up Flow Design

**Date:** 2026-12-14
**Status:** Approved (user: "lets do all you suggest")

## Product principle: the app suggests, you confirm

Mythallar started as a spellbook and a PDF character sheet with quality of life. It now
computes most numbers itself (modifiers, slots, attacks, hit dice). The rule from here on:

1. **Automate what the rules determine.** Numbers that follow from class, level, abilities and
   items are filled in for the player.
2. **Every automatic value stays editable.** Manual values and overrides (Auto + custom max,
   misc modifiers, hand-set HP) always win. The sheet never fights the player.
3. **Choices stay with the player.** The app offers options (subclass, ASI or feat, spells) but
   never picks for them.

Level up was the last part still working like a PDF: it listed tasks and changed nothing.

## Flow

The Level Up modal becomes a short wizard:

1. **Class**: pick an existing class or a new multiclass (unchanged), plus the subclass when due.
2. **Hit Points**: Take Average (`floor(die / 2) + 1 + CON`) or Roll (button rolls the die and
   shows it; the player can type their physical roll instead). Minimum gain 1. Level 1 of a
   new multiclass also uses this (only a character's very first level takes the max die).
3. **Review**: what will change, before anything is saved:
   - HP max and current HP increase by the gain. Hit dice follow from `classes` (already automatic).
   - **New features** for the class level (and subclass level) are added to Features & Resources.
     Placeholders like "Subclass Feature" and "Ability Score Improvement" are not added as features.
   - **Resource changes**: tracked resources whose max follows the class table or a formula are
     raised (spent uses are kept: `current = newMax - spent`).
   - **Choices**: what the app cannot decide (ASI or feat, new spells, invocations, etc.) stays as
     checklist items, shown here and in the existing Level-Up Checklist view.
4. **Confirm** applies everything at once. **Undo Level Up** restores the character as it was
   (one level of undo, kept on the character until the next level up).

## Data

- `scripts/fetch-classes.mjs` keeps, per class and edition:
  - `features`: every class feature, all levels: `{ name, level, description }`.
  - `table`: class table columns from `classTableGroups`: `{ columns: string[], rows: string[][] }`
    (row index = level - 1), e.g. Rages, Rage Damage, Focus Points, Martial Arts, Sneak Attack,
    Second Wind. Spell slot columns are skipped (slots are already computed).
  - `level1Features` stays for the builder.
- `src/utils/featureResources.js`: a hand-kept table of limited-use features. 5etools has no
  structured uses/recharge field, so per feature and edition it gives `resetOn` (SR/LR) and where
  `max` comes from: a class table column, an ability modifier, the proficiency bonus, class level
  steps, or a fixed number. Features not in the table are added untracked (still listed, just not
  counted). The builder's `classifyFeatureTracking` uses the same table first.

## Not in v1

- Pickers for ASI/feat and new spells (stay as checklist items).
- Feature replacement (e.g. Fighting Style swaps) and optional/variant features.
