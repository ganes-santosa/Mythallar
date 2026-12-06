# Header Subclass & Edit Mode Cleanup Design

**Date:** 2026-12-06  
**Size:** Small change

## Intent & Why
Two rough edges currently clutter the Character Sheet header and allow broken character states:
1. **Redundant subclass display**: Subclass appears both inside the class chip (`Artificer (Solidarity Domain) Lvl 3`) and immediately below in a separate `Subclass / Tradition` field. This duplicates information for single-class characters and breaks down for multiclassing.
2. **Unsafe inline class/level editing**: Edit mode in both `CharacterSheetHeader` and `CharacterHeader` lets users freely swap classes, levels, and add/remove classes without updating HP, hit dice, spell slots, or subclass features — producing mismatched states like *Artificer (Solidarity Domain)*. Meanwhile, manual subclass entry is a plain text box disconnected from vanilla subclass data/feature notes.

## Goals
- Make each **class chip** the single UI home for its subclass (including multiclass characters).
- Replace the duplicate `Subclass / Tradition` field on Row 3 with `Background` (alongside `Race / Species`), and remove `Background` from inside the Character Lore sub-panel so it appears in one place.
- Remove class, level, and `+ Add Class` / remove-class controls from inline Edit mode in both `CharacterSheetHeader` and `CharacterHeader`. Class progression and multiclassing live exclusively in `LevelUpModal`.
- Replace the plain subclass text input on each class chip in `CharacterSheetHeader` Edit mode with a **hybrid vanilla dropdown + Custom / Homebrew option** powered by `classes.json` (respecting the character's ruleset), linking vanilla selections to `autoAddSubclassNote` on commit.
- Keep `classes[0].subclass` synced to `sheet.identity.subclass` under the hood for backwards compatibility with exports and legacy profiles.

## Non-Goals / Anti-Goals
- **Character recovery / soft-delete / level-up undo**: Deferred to its own separate design & project.
- **Changing `LevelUpModal` or `CreateCharacterModal`**: Level-up progression already works cleanly and remains the path for gaining levels and multiclassing.
- **Breaking homebrew flexibility**: Users must still be able to enter any custom/homebrew subclass name freely.

## Constraints
- Follow Mythallar's flat, borderless nested UI rules (`bg-dnd-panel/70` inputs/selects, zero borders/rings except keyboard focus rings, Title Case labels).
- Keep all existing tests updated and green; preserve backwards compatibility with saved characters that only have `sheet.identity.subclass` or only have `classes[0].subclass`.

## Approaches Considered
- **Approach A: Hybrid vanilla dropdown + Custom option (Selected)** — Each class chip in Edit mode shows locked `ClassName · Lvl X` plus a `<select>` of that class's vanilla subclasses from `classes.json`, `None`, and `Custom / Homebrew...` (which reveals a compact text input). Selecting a vanilla subclass links its feature note via `autoAddSubclassNote` without duplicating existing notes. Matches `LevelUpModal` UX and dark-theme styling cleanly.
- **Approach B: Native `<input list="...">` combobox** — Single text input backed by `<datalist>`. Rejected because browser `<datalist>` popups style poorly on dark themes and blur the distinction between matched vanilla subclasses and custom homebrew text.

## Decisions Made
- **Row 3 Identity Fields (`CharacterSheetHeader`)**: Two-column grid displays `Race / Species` and `Background` (moved up from the Character Lore sub-panel).
- **Character Lore sub-panel**: Displays only the lore text / editor (no duplicate `Background` field).
- **Inline Edit Mode (`CharacterSheetHeader`)**:
  - Name, Portrait, Race / Species, Background, Walking Speed / extra speeds, and per-class Subclass remain editable.
  - Class name, class level, `+ Add Class`, and class remove buttons are removed; each class chip renders its locked `ClassName` and `Lvl X` alongside the hybrid subclass selector.
- **Inline Edit Mode (`CharacterHeader`, right pane)**:
  - Name remains editable; class chips remain read-only badges in Edit mode (no class/level dropdowns or `+ Add Class` / remove buttons).
- **Vanilla Subclass Linking**:
  - Load `classes.json` lazily via `loadBuilderData()` (with dynamic import fallback, matching `LevelUpModal`) when entering Edit mode.
  - Choosing a vanilla subclass sets `classes[idx].subclass` (and `sheet.identity.subclass` when `idx === 0`) and calls `autoAddSubclassNote` if the character's notes don't already contain that subclass note.
  - Choosing `Custom / Homebrew...` reveals an inline text input that writes directly to `classes[idx].subclass` (and `sheet.identity.subclass` when `idx === 0`) without overwriting existing notes.

## Left to the Builder
- Exact responsive widths and truncation classes for the class chip subclass `<select>` and custom input so they stay compact on narrow panes.
- Helper/fallback logic if a saved character has `sheet.identity.subclass` set but `classes[0].subclass` empty (display `clsItem.subclass || (idx === 0 ? identity.subclass : '')`).
