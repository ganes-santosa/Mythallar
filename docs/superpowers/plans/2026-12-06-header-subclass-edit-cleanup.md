# Header Subclass & Edit Mode Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove redundant subclass display and unsafe inline class/level editing from both headers, move Background to Row 3 next to Race / Species, and replace the plain subclass input in `CharacterSheetHeader` with a hybrid vanilla + Custom/Homebrew picker linked to `classes.json` and `autoAddSubclassNote`.

**Architecture:** `CharacterSheetHeader` owns per-class subclass editing via a compact `<select>` populated lazily from `loadBuilderData()` (with dynamic `classes.json` fallback) plus a conditional custom text input, syncing `classes[0].subclass` to `sheet.identity.subclass` and linking vanilla subclasses via `autoAddSubclassNote`. Both `CharacterSheetHeader` and `CharacterHeader` drop inline class/level dropdowns and `+ Add Class` / remove-class controls so progression lives solely in `LevelUpModal`.

**Tech Stack:** React 18, Tailwind 3, Vitest, `@testing-library/react`, `loadBuilderData` (`src/utils/builderData.js`), `autoAddSubclassNote` (`src/utils/subclassNotes.js`).

**Spec:** `docs/superpowers/specs/2026-12-06-header-subclass-edit-cleanup-design.md`

## Global Constraints
- Flat, borderless nested UI: `bg-dnd-panel/70` inputs/selects with zero borders/rings except keyboard `focus:ring-1 focus:ring-white/20`.
- Title Case labels (`Race / Species`, `Background`, `None`, `Custom / Homebrew...`).
- Preserve backwards compatibility with saved characters that only have `sheet.identity.subclass` or only have `classes[0].subclass`.
- Files use CRLF line endings; run `npm.cmd test -- --run` and `npm.cmd run build` on Windows PowerShell.

## Review Focus
- Legacy character with `sheet.identity.subclass` set but `classes[0].subclass` empty must show the subclass on the primary class chip in view mode and pre-select it in edit mode (pinned in Task 1 & Task 2).
- Multiclass character changing `classes[1].subclass` must not overwrite `sheet.identity.subclass` (pinned in Task 2).
- Saved custom/homebrew subclass (not in `classes.json`) must open in Edit mode with `Custom / Homebrew...` selected and the custom text preserved (pinned in Task 2).
- Re-selecting a vanilla subclass whose note already exists in `sheet.notes` must not create a duplicate note (pinned in Task 2).
- Selecting `None` in the subclass dropdown must clear `classes[idx].subclass` (and `sheet.identity.subclass` for `idx === 0`) and hide the custom input (pinned in Task 2).

---

### Task 1: `CharacterSheetHeader` Row 3 Background Move & Locked Class/Level Chips

**Files:**
- Modify: `src/components/CharacterSheet/CharacterSheetHeader.jsx`
- Test: `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`

**Interfaces:**
- Produces: Helper `getDisplaySubclass(clsItem, idx, identity)` inside `CharacterSheetHeader.jsx` returning `clsItem?.subclass || (idx === 0 ? identity?.subclass || '' : '')`.
- Produces: Row 3 renders `Race / Species` and `Background` (`#sheet-id-background`), Character Lore sub-panel no longer renders `Background`, and Edit mode class chips render locked `ClassName` + `Lvl X` (no class/level `<select>`, no `+ Add Class`, no `ClassDeleteButton`).

- [ ] **Step 1: Write failing tests in `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`**

Add/update tests asserting:
1. View mode renders `Background` (`Sage`) on Row 3 alongside `Race / Species` (`High Elf`) without rendering a `Subclass / Tradition` label, and displays legacy `identity.subclass` (`(Divination)`) on the primary class chip when `classes[0].subclass` is absent.
2. Expanding Character Lore does not render a duplicate `Background` label/field inside the lore panel.
3. Entering Edit mode does not render `Character Class 1`, `Level for Wizard`, or `Add Class` controls, while still allowing `Character Name`, `Race / Species`, and `Background` edits.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: FAIL (Row 3 still has `Subclass / Tradition`, Edit mode still renders class/level dropdowns).

- [ ] **Step 3: Update `src/components/CharacterSheet/CharacterSheetHeader.jsx`**

- Add `getDisplaySubclass(clsItem, idx, identity)` returning `clsItem?.subclass || (idx === 0 ? identity?.subclass || '' : '')`.
- In view mode class chips (Row 2), render `({displaySubclass})` using `getDisplaySubclass`.
- In Edit mode class chips (Row 2), remove class `<select>`, level `<select>`, `ClassDeleteButton`, `+ Add Class` button, and unused handlers (`handleClassChange`, `handleSetClassLevel`, `handleAddClass`, `handleRemoveClass`, `ClassDeleteButton` component, `CASTER_CLASSES` import if unused). Render locked `clsItem.className` and `Lvl {clsItem.level}` beside the subclass control.
- In Row 3, replace the `Subclass / Tradition` column with `Background` (`#sheet-id-background`, editable when `isEditing`).
- Remove the duplicate `Background` block from inside the `displayedSubPanel === 'lore'` panel.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: PASS.

---

### Task 2: Hybrid Vanilla + Custom Subclass Picker in `CharacterSheetHeader`

**Files:**
- Modify: `src/components/CharacterSheet/CharacterSheetHeader.jsx`
- Test: `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`

**Interfaces:**
- Consumes: `loadBuilderData()` from `src/utils/builderData.js`, `autoAddSubclassNote({ character, className, subclassName, subclassObj })` from `src/utils/subclassNotes.js`, and `getDisplaySubclass` from Task 1.
- Produces: Per-class subclass `<select aria-label="Subclass for {className}">` with options `""` (`None`), each vanilla subclass from `classes.json` (matched by `className` and `character.ruleset || '2024'` with edition fallback), and `"__custom__"` (`Custom / Homebrew...`), plus conditional `<input aria-label="Custom subclass for {className}">`.

- [ ] **Step 1: Write failing tests in `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`**

Mock `loadBuilderData` (returning Wizard with `School of Evocation` and Cleric with `Life Domain`) and test:
1. Selecting a vanilla subclass (`School of Evocation`) for `classes[0]` updates `classes[0].subclass`, syncs `sheet.identity.subclass`, and adds a subclass note via `autoAddSubclassNote`.
2. Re-selecting `School of Evocation` when a note titled `School of Evocation` already exists in `sheet.notes` does not duplicate the note.
3. Selecting a vanilla subclass (`Life Domain`) for multiclass `classes[1]` (Cleric) updates `classes[1].subclass` and adds its note without overwriting `sheet.identity.subclass`.
4. Entering Edit mode on a character with a homebrew subclass (`Blood Weaver`) pre-selects `__custom__` and displays `Blood Weaver` in `Custom subclass for Wizard`; typing updates `classes[0].subclass` and `sheet.identity.subclass` without adding/overwriting notes.
5. Selecting `None` (`""`) clears `classes[idx].subclass` (and `sheet.identity.subclass` when `idx === 0`) and hides the custom input.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: FAIL (subclass control is still a plain text input, not a `<select>`).

- [ ] **Step 3: Implement hybrid subclass picker in `src/components/CharacterSheet/CharacterSheetHeader.jsx`**

- Lazily load `allClasses` via `loadBuilderData()` (with `import('../../../public/data/classes.json')` fallback) when `isEditing` becomes `true` and `allClasses.length === 0`.
- Track `customSubclassMode` state (map of `{ [idx]: boolean }`) initialized when entering edit mode or when `allClasses` loads so any non-empty existing subclass not matching a vanilla option defaults to custom mode.
- For each class chip in Edit mode:
  - Resolve `classRecord` matching `c.name === clsItem.className && c.edition === (character?.ruleset || '2024')` (fallback to `c.name === clsItem.className`).
  - Render `<select aria-label={\`Subclass for ${clsItem.className}\`}>` with `None`, `availableSubclasses.map(...)`, and `Custom / Homebrew...` (`value="__custom__"`).
  - On vanilla selection: update `classes[idx].subclass`, sync `sheet.identity.subclass` if `idx === 0`, and run `autoAddSubclassNote({ character: nextChar, className: clsItem.className, subclassName: val, subclassObj })`.
  - On `""` (`None`): clear custom mode for `idx` and clear `classes[idx].subclass` (and `sheet.identity.subclass` if `idx === 0`).
  - On `"__custom__"`: enable custom mode for `idx` and render compact `<input type="text" aria-label={\`Custom subclass for ${clsItem.className}\`} placeholder="Custom subclass..." />` updating `classes[idx].subclass` (and `sheet.identity.subclass` if `idx === 0`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: PASS.

---

### Task 3: Remove Inline Class/Level Editing from Right-Pane `CharacterHeader`

**Files:**
- Modify: `src/components/Header/CharacterHeader.jsx`
- Test: `src/components/Header/CharacterHeader.test.jsx`

**Interfaces:**
- Produces: `CharacterHeader` Edit mode edits only the character name; class chips render as read-only badges in both view and edit modes (showing `clsItem.subclass || (idx === 0 ? activeCharacter?.sheet?.identity?.subclass : '')`).

- [ ] **Step 1: Update `src/components/Header/CharacterHeader.test.jsx` with failing test**

Replace `'allows editing class and level when card edit button is clicked'` with a test asserting that clicking `Edit Profile` shows the `Character Name` input, does NOT render `Character Class 1`, `Level for Wizard`, or `Add Class`, and still displays the read-only class chip (including legacy `sheet.identity.subclass` fallback on `idx === 0`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/Header/CharacterHeader.test.jsx`
Expected: FAIL (class and level dropdowns still render in edit mode).

- [ ] **Step 3: Update `src/components/Header/CharacterHeader.jsx`**

- Remove class/level `<select>` controls, `+ Add Class` button, `ClassDeleteButton`, and unused handlers (`handleClassChange`, `handleSetClassLevel`, `handleAddClass`, `handleRemoveClass`, `CASTER_CLASSES` import if unused).
- Render the read-only class badge list in both view and edit modes, displaying `clsItem.subclass || (idx === 0 ? activeCharacter?.sheet?.identity?.subclass : '')`.
- Update the Edit button title from `"Edit character name and classes"` to `"Edit character name"`.

- [ ] **Step 4: Run full verification suite**

Run: `npm.cmd test -- --run` and `npm.cmd run build`
Expected: All tests pass and production build succeeds cleanly.
