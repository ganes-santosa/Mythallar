# Features, Weapon Masteries & Builder Trait Routing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Support untracked/passive features inside a unified `Features:` section, add a Feat-style `Weapon Masteries:` section, embed speed trait notes into `vitals.speeds` chips, and route Character Builder traits/features into structured fields instead of dumping them into `Feature Notes`.

**Architecture:** Preserve `sheet.trackedResources` (adding `tracked?: boolean` where `undefined`/`true` means tracked) and add `sheet.weaponMasteries` and `sheet.vitals.speedNotes` with backwards-compatible defaults in `storage.js`. Update `ResourcesCard.jsx` to unify tracked/untracked features and render `Weapon Masteries:`, update `CharacterSheetHeader.jsx` to surface speed restriction notes, and refactor `characterGenerator.js` to route speed traits, features, and 2014 background features into their proper targets.

**Tech Stack:** React 18, Tailwind CSS 3, Vitest, Testing Library, Lucide React

**Spec:** `docs/superpowers/specs/2026-12-13-features-masteries-builder-routing-design.md`

## Global Constraints

- Zero Outlines Rule: nested elements, sub-cards, pills, and toggle buttons inside panels must NEVER use outline borders (`border`, `border-white/*`, `ring-1`) except `useTwoClickConfirm` armed states, active viewer selection highlight, or keyboard `focus:ring-*` indicators.
- Title Case Standard: all headers, labels, buttons, tags, and badges strictly use Title Case (5e acronyms `HP`, `AC`, `STR`, `DEX`, `CON`, `INT`, `WIS`, `CHA`, `ft` stay uppercase). Never use CSS `uppercase`.
- Subdivision lines use `border-t border-white/5`.
- Destructive actions use `useTwoClickConfirm`, keeping visible button text and icon identical when armed.
- Hooks must not run inside `.map()` and must precede any early `return`.
- Edit/Write tools only (never PowerShell regex/replace on JSX); never run parallel `edit` calls on the same file.
- Tests and build on Windows PowerShell: `$env:Path="C:\Program Files\nodejs;"+$env:Path`, `npm.cmd test -- --run`, `npm.cmd run build`.

## Review Focus

- Legacy `trackedResources` items without a `tracked` field must continue to behave as tracked (`isResourceTracked(res) === true`) and reset on Short/Long Rest as before.
- Untracked features (`tracked: false`) must NEVER be mutated or reset by `recoverResourcesOnRest` or `Reset All`.
- Removing a speed chip via `handleUpdateSpeed(key, null)` in `CharacterSheetHeader.jsx` must also clean up any `vitals.speedNotes[key]` entry and keep `Fly:` as a direct child of the chip container so layout/test selectors don't break.
- Level-gated species flight traits (`Draconic Flight`, `Gem Flight` at level 5+) must NOT grant a permanent Level 1 `vitals.speeds.fly`; they must route to `Features:` instead.
- `buildLevel1Character` must skip redundant `Darkvision` / `Superior Darkvision` (when `senses.darkvision > 0`) and `Language` / `Extra Language` traits, while formatting 2014 background feature HTML safely for `NotesCard`.

---

### Task 1: Weapon Masteries Catalogue, Rest Recovery Guard & Storage Defaults

**Files:**
- Create: `src/utils/weaponMasteries.js`
- Create: `src/utils/weaponMasteries.test.js`
- Modify: `src/utils/dndCalculations.js`
- Modify: `src/utils/dndCalculations.test.js`
- Modify: `src/utils/storage.js`
- Modify: `src/utils/storage.test.js`

**Interfaces:**
- Produces in `src/utils/weaponMasteries.js`:
  - `STANDARD_WEAPON_MASTERIES`: `Array<{ id: string, name: string, description: string }>` (all 8: Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex)
  - `findStandardMastery(name: string): { id: string, name: string, description: string } | null`
  - `normalizeWeaponMasteries(raw: unknown): Array<{ id: string, name: string, weapons: string, note: string, color: string }>`
- Produces in `src/utils/dndCalculations.js`:
  - `isResourceTracked(res): boolean` (`res?.tracked !== false`)
  - Updated `recoverResourcesOnRest(trackedResources, restType)` skipping `res?.tracked === false`
- Produces in `src/utils/storage.js`:
  - `createDefaultSheet()` includes `weaponMasteries: []` and `vitals.speedNotes: {}`
  - `loadCharacterProfiles()` normalizes `weaponMasteries` array and `vitals.speedNotes` object on loaded sheets

- [ ] **Step 1: Write failing tests for `weaponMasteries`, `isResourceTracked` / `recoverResourcesOnRest`, and `storage` defaults**

In `src/utils/weaponMasteries.test.js`:
```js
import { describe, it, expect } from 'vitest';
import {
  STANDARD_WEAPON_MASTERIES,
  findStandardMastery,
  normalizeWeaponMasteries,
} from './weaponMasteries';

describe('weaponMasteries', () => {
  it('exposes all 8 standard 2024 weapon masteries with descriptions', () => {
    expect(STANDARD_WEAPON_MASTERIES.map((m) => m.name)).toEqual([
      'Cleave', 'Graze', 'Nick', 'Push', 'Sap', 'Slow', 'Topple', 'Vex',
    ]);
    for (const m of STANDARD_WEAPON_MASTERIES) {
      expect(m.description.length).toBeGreaterThan(20);
    }
  });

  it('finds standard masteries case-insensitively and normalizes saved entries', () => {
    expect(findStandardMastery('nick')?.name).toBe('Nick');
    expect(findStandardMastery('Unknown')).toBeNull();
    expect(normalizeWeaponMasteries([
      'Vex',
      { id: 'wm_1', name: 'Nick', weapons: 'Scimitar', note: 'Extra attack', color: 'amber' },
      null,
    ])).toEqual([
      expect.objectContaining({ name: 'Vex', weapons: '', color: 'none' }),
      { id: 'wm_1', name: 'Nick', weapons: 'Scimitar', note: 'Extra attack', color: 'amber' },
    ]);
  });
});
```

In `src/utils/dndCalculations.test.js` (extend existing test or add new `it`):
- Test `isResourceTracked({ name: 'Rage' }) === true`, `isResourceTracked({ name: 'Rage', tracked: true }) === true`, `isResourceTracked({ name: 'Sneak Attack', tracked: false }) === false`.
- Test `recoverResourcesOnRest` leaves `{ id: 'u1', name: 'Sneak Attack', tracked: false, current: 0, max: 1, resetOn: 'LR' }` untouched on `'LR'` and `'SR'`, while resetting legacy/tracked items.

In `src/utils/storage.test.js`:
- Assert `createDefaultProfile().sheet.weaponMasteries` is `[]` and `sheet.vitals.speedNotes` is `{}`.
- Assert `loadCharacterProfiles()` preserves existing `weaponMasteries` and defaults missing `weaponMasteries` to `[]` and `vitals.speedNotes` to `{}`.

- [ ] **Step 2: Run tests to verify failure**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/utils/weaponMasteries.test.js src/utils/dndCalculations.test.js src/utils/storage.test.js`
Expected: FAIL (missing `weaponMasteries.js`, missing `isResourceTracked`, missing defaults).

- [ ] **Step 3: Implement `weaponMasteries.js`, `isResourceTracked` / `recoverResourcesOnRest` update, and `storage.js` defaults**

- Create `src/utils/weaponMasteries.js` with `STANDARD_WEAPON_MASTERIES`, `findStandardMastery`, and `normalizeWeaponMasteries`.
- Update `src/utils/dndCalculations.js` to export `isResourceTracked(res)` and skip untracked items in `recoverResourcesOnRest`.
- Update `src/utils/storage.js` `createDefaultSheet` (`weaponMasteries: []`, `vitals.speedNotes: {}`) and `loadCharacterProfiles` normalization.

- [ ] **Step 4: Run tests to verify pass**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/utils/weaponMasteries.test.js src/utils/dndCalculations.test.js src/utils/storage.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

Run: `git add src/utils/weaponMasteries.js src/utils/weaponMasteries.test.js src/utils/dndCalculations.js src/utils/dndCalculations.test.js src/utils/storage.js src/utils/storage.test.js; git commit -m "feat: add weapon masteries catalogue, untracked resource guard, and storage defaults [skip ci] [skip netlify]"`

---

### Task 2: Unified `Features:` (Tracked & Untracked) in `ResourcesCard.jsx`

**Files:**
- Modify: `src/components/CharacterSheet/ResourcesCard.jsx`
- Modify: `src/components/CharacterSheet/ResourcesCard.test.jsx`

**Interfaces:**
- Consumes: `isResourceTracked` from `../../utils/dndCalculations`
- UI changes in `ResourcesCard.jsx`:
  - Subdivision header: `Features:` (replacing `Tracked Resources:`), empty-state text `No features recorded.`
  - Add/Edit form title: `New Feature` / `Edit <name>`, name label `Feature Name`, submit button `Save Feature` / `Save Changes`.
  - Add/Edit form includes a `"Track Uses"` toggle button (`aria-pressed={Boolean(tracked)}`):
    - Default `false` when opening `New Feature` (`+ Add`).
    - When `false`: Max Uses and Reset Timing inputs are hidden; saving stores `{ id, name, tracked: false, note, color }`.
    - When `true`: Max Uses and Reset Timing (`Long Rest`, `Short Rest`, `Dawn`, `Manual`) inputs are shown; saving stores `{ id, name, tracked: true, max, current, resetOn, note, color }`.
  - `Reset` button in `Features:` header renders only when `(trackedResources || []).some(isResourceTracked)`. `handleResetAll` only resets tracked items (`isResourceTracked(res)`), leaving untracked items untouched.
  - Feature cards in the grid:
    - Tracked items render `- current / max +` stepper and `Recovers @ <Timing>` (same as before).
    - Untracked items render without stepper or `Recovers @` line (showing `Passive` muted subtitle and delete button in `isEditing`), and open the shared inline Detail Viewer on click (without `0 / 0` or `Recovers @` badges in the viewer header).

- [ ] **Step 1: Write failing tests in `src/components/CharacterSheet/ResourcesCard.test.jsx`**

- Update existing structural test line (`/^Tracked Resources/i` -> `/^Features:/i` and verify `Weapon Masteries:` will sit above it in Task 3).
- Add tests:
  1. `allows creating an untracked passive feature by default and toggling Track Uses to create a tracked feature`:
     - Click `+ Add` under `Features:`.
     - Verify `Track Uses` button is `aria-pressed="false"` and `Max Uses` is not shown.
     - Enter `Sneak Attack` + description, click `Save Feature` -> calls `onUpdateResources` with `tracked: false` and no stepper rendered.
     - Re-open `+ Add`, click `Track Uses` (`aria-pressed="true"`), enter `Second Wind`, `Max Uses` `2`, `Short Rest`, save -> calls `onUpdateResources` with `tracked: true, max: 2, current: 2, resetOn: 'SR'`.
  2. `renders untracked feature without stepper, opens detail viewer without rest badge, and allows toggling tracking in edit mode`:
     - Render with 1 untracked feature and 1 tracked feature.
     - Verify untracked item has `Passive` label and no `Increment`/`Decrement` buttons.
     - Click untracked item -> viewer shows description without `Recovers @`.
     - Click Edit, toggle `Track Uses` on, save -> updates feature to `tracked: true`.
  3. `Reset button only resets tracked features and hides when only untracked features exist`:
     - Verify `Reset all resources` resets tracked items and leaves untracked items unchanged, and is absent when all features are untracked.

- [ ] **Step 2: Run tests to verify failure**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/ResourcesCard.test.jsx`
Expected: FAIL

- [ ] **Step 3: Update `ResourcesCard.jsx` for unified `Features:` (tracked + untracked)**

- Import `isResourceTracked` from `../../utils/dndCalculations`.
- Update `ResourceViewer`, `ResourceEditForm`, Add form, `handleResetAll`, and grid item rendering per the Interfaces block above. Ensure no outline borders (`border`/`ring-1`) are added to the `Track Uses` toggle button (use background contrast `bg-dnd-gold/15 text-dnd-gold` vs `bg-dnd-panel/70 text-slate-400`).

- [ ] **Step 4: Run tests to verify pass**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/ResourcesCard.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

Run: `git add src/components/CharacterSheet/ResourcesCard.jsx src/components/CharacterSheet/ResourcesCard.test.jsx; git commit -m "feat: unify tracked resources and passive features in ResourcesCard [skip ci] [skip netlify]"`

---

### Task 3: `Weapon Masteries:` Subdivision & Wiring in `ResourcesCard.jsx` and `CharacterSheetView.jsx`

**Files:**
- Modify: `src/components/CharacterSheet/ResourcesCard.jsx`
- Modify: `src/components/CharacterSheet/ResourcesCard.test.jsx`
- Modify: `src/components/CharacterSheet/CharacterSheetView.jsx`
- Modify: `src/components/CharacterSheet/CharacterSheetView.test.jsx`

**Interfaces:**
- Consumes: `STANDARD_WEAPON_MASTERIES`, `findStandardMastery`, `normalizeWeaponMasteries` from `../../utils/weaponMasteries`
- `ResourcesCard` new props:
  - `weaponMasteries = []`
  - `onUpdateWeaponMasteries`
- `CharacterSheetView` passes:
  - `weaponMasteries={sheet.weaponMasteries || []}`
  - `onUpdateWeaponMasteries={(weaponMasteries) => updateSheet({ weaponMasteries })}`
- UI in `ResourcesCard.jsx`:
  - Subdivision `data-testid="weapon-masteries-subdivision"` rendered directly after `Feats:` and before `Features:` (DOM order: `Top Viewer -> Feats -> Weapon Masteries -> Features -> Feature Notes`).
  - Header: `Swords` (10px `text-amber-400`) + `Weapon Masteries:` + `+ Add` button.
  - Chips mirror `Feats:` style (`bg-dnd-card hover:bg-dnd-hover rounded-lg px-2 py-0.5 text-[11px]`), showing mastery `name`, optional `weapons` muted badge, and two-click delete button when `isEditing`.
  - Shared inline Detail Viewer supports viewing a selected mastery (showing `Swords` icon, `name`, optional `weapons` badge, description, `Edit` pencil, and two-click `Delete`).
  - Inline Add/Edit Mastery form: preset `<select aria-label="Mastery Preset">` (`Cleave`, `Graze`, `Nick`, `Push`, `Sap`, `Slow`, `Topple`, `Vex`, `Custom...`), `Mastery Name` input (shown/editable), `Weapons (Optional)` input, `Color` dropdown, `Description / Notes` textarea. Selecting a standard preset auto-fills `name` and `note`.

- [ ] **Step 1: Write failing tests in `ResourcesCard.test.jsx` and `CharacterSheetView.test.jsx`**

In `ResourcesCard.test.jsx`:
- Update structural ordering test to assert `Top Viewer -> Feats -> Weapon Masteries -> Features -> Notes` order.
- Add tests:
  1. `allows adding a standard Weapon Mastery preset (e.g. Nick) with optional weapons and auto-filled rules`:
     - Click `+ Add` under `Weapon Masteries:`.
     - Select `Nick` preset -> `Mastery Name` becomes `Nick` and `Description / Notes` populates with Nick's rule text.
     - Enter `Scimitar, Dagger` into `Weapons (Optional)`, click `Save Mastery` -> calls `onUpdateWeaponMasteries` with `{ name: 'Nick', weapons: 'Scimitar, Dagger', note: ..., color: 'none' }`.
  2. `renders mastery chips, opens detail viewer on click, and supports editing and two-click deletion`:
     - Render with `weaponMasteries={[{ id: 'wm1', name: 'Vex', weapons: 'Rapier', note: 'Gain Advantage...', color: 'none' }]}`.
     - Click chip -> viewer shows `Vex`, `Rapier`, and `Gain Advantage...`.
     - Click `Edit Vex`, update `weapons` to `Rapier, Hand Crossbow`, save -> calls `onUpdateWeaponMasteries` with updated item.
     - Toggle `isEditing` or use viewer delete -> two-click confirm deletes mastery.

In `CharacterSheetView.test.jsx`:
- Verify `CharacterSheetView` passes `sheet.weaponMasteries` to `ResourcesCard` and updates `sheet.weaponMasteries` when a mastery is added/updated.

- [ ] **Step 2: Run tests to verify failure**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/ResourcesCard.test.jsx src/components/CharacterSheet/CharacterSheetView.test.jsx`
Expected: FAIL

- [ ] **Step 3: Implement `Weapon Masteries:` in `ResourcesCard.jsx` and wire props in `CharacterSheetView.jsx`**

- Add `MasteryForm` child component and `MasteryChipDeleteButton` (so no hooks run inside `.map()`).
- Extend top viewer state (`viewingMasteryId`) so only one viewer item (feat, feature, or mastery) is open at a time.
- Wire `weaponMasteries` and `onUpdateWeaponMasteries` in `CharacterSheetView.jsx`.

- [ ] **Step 4: Run tests to verify pass**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/ResourcesCard.test.jsx src/components/CharacterSheet/CharacterSheetView.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

Run: `git add src/components/CharacterSheet/ResourcesCard.jsx src/components/CharacterSheet/ResourcesCard.test.jsx src/components/CharacterSheet/CharacterSheetView.jsx src/components/CharacterSheet/CharacterSheetView.test.jsx; git commit -m "feat: add Weapon Masteries section to Character Features [skip ci] [skip netlify]"`

---

### Task 4: Embedded Speed Notes (`vitals.speedNotes`) in `CharacterSheetHeader.jsx`

**Files:**
- Modify: `src/components/CharacterSheet/CharacterSheetHeader.jsx`
- Modify: `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`

**Interfaces:**
- Reads `vitals.speedNotes` (`Record<string, string>`)
- Updates `vitals.speedNotes` via `onUpdateVitals({ ...vitals, speedNotes: nextNotes })`
- Cleans up `speedNotes[key]` when `handleUpdateSpeed(key, null)` removes a speed
- UI:
  - Speed chip container keeps `Fly:` as a direct child `span` inside its `div` (`bg-dnd-panel/70 rounded px-1.5 py-0.5 text-slate-200`).
  - When `vitals.speedNotes?.[key]` exists (in read mode or edit mode), renders an `Info` button (`aria-label="${label} speed note"`, `title={note}`) inside the chip; clicking it toggles `expandedSpeedNoteKey === key`.
  - When `expandedSpeedNoteKey === key` (and a note exists), renders an inline note callout directly beneath the speeds row (`bg-dnd-panel/80 rounded-lg px-2 py-1.5 text-[11px] text-slate-300 shadow-sm`) displaying `${label}: ${note}`.
  - In `isEditing`, each optional speed chip also includes a compact note edit toggle (`aria-label="Edit ${label} speed note"`); opening it shows an inline text input (`aria-label="${label} Speed Note"`) below the speeds row where the user can edit or clear the note on blur/Enter or Save button.

- [ ] **Step 1: Write failing tests in `src/components/CharacterSheet/CharacterSheetHeader.test.jsx`**

Add tests:
1. `renders speed note indicator when vitals.speedNotes has an entry and expands full rule note on click`:
   - Render with `vitals: { speed: 30, speeds: { walk: 30, fly: 30 }, speedNotes: { fly: "You can't use your flying speed while you wear medium or heavy armor." } }`.
   - Verify `Fly:` chip renders `30 ft` and an `aria-label="Fly speed note"` button with matching `title`.
   - Click `Fly speed note` -> inline callout displays the flying restriction text; clicking again collapses it.
2. `allows editing speed note in Edit Mode and cleans up speedNote when speed is removed`:
   - Render in `isEditing={true}` with `speeds: { walk: 30, fly: 30 }`.
   - Click `Edit Fly speed note`, enter `"Cannot wear heavy armor"`, commit -> `onUpdateVitals` receives `speedNotes: { fly: 'Cannot wear heavy armor' }`.
   - Click `Remove Fly speed` -> `onUpdateVitals` receives `speeds: { walk: 30 }` and `speedNotes` without `fly`.

- [ ] **Step 2: Run tests to verify failure**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: FAIL

- [ ] **Step 3: Update `CharacterSheetHeader.jsx` to render, toggle, edit, and clean up `vitals.speedNotes`**

Implement `expandedSpeedNoteKey` and `editingSpeedNoteKey` state (placed before any early returns), `handleUpdateSpeedNote(key, text)`, cleanup in `handleUpdateSpeed`, chip info indicator, inline callout, and edit-mode input.

- [ ] **Step 4: Run tests to verify pass**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/components/CharacterSheet/CharacterSheetHeader.test.jsx`
Expected: PASS

- [ ] **Step 5: Commit**

Run: `git add src/components/CharacterSheet/CharacterSheetHeader.jsx src/components/CharacterSheet/CharacterSheetHeader.test.jsx; git commit -m "feat: add embedded speed notes on vitals speed chips [skip ci] [skip netlify]"`

---

### Task 5: Smart Character Builder Routing in `src/utils/characterGenerator.js`

**Files:**
- Modify: `src/utils/characterGenerator.js`
- Modify: `src/utils/characterGenerator.test.js`

**Interfaces:**
- Consumes: `getActiveSpeciesTraits` (already in `characterGenerator.js`), `escapeHtml` / rich note formatting compatible with `NotesCard` (`sanitizeRichNoteHtml`)
- Produces in `buildLevel1Character(...)`:
  - `sheet.vitals.speeds` populated from level-1 permanent species speed traits (`Flight`, `Swim`, `Swim Speed`, `Climbing`, `Agile Climber`, `Spider Climb`), excluding level-gated traits (`5th level` / `level 5`)
  - `sheet.vitals.speedNotes` populated with `{ [speedKey]: trait.description }` for each routed speed trait
  - `sheet.trackedResources` populated with remaining species traits (skipping `Darkvision` / `Superior Darkvision` when `darkvision > 0`, and skipping `Language` / `Extra Language`) and `selectedClass.level1Features` (skipping generic `Spellcasting` / `Pact Magic`), with accurate `tracked: true` + `max` + `resetOn` for known Level-1 tracked features (`Rage` -> `2/LR`, `Second Wind` -> `2/LR`, `Bardic Inspiration` -> `max(1, chaMod)/LR`, `Lay on Hands` -> `5/LR`, `Arcane Recovery` -> `1/LR`, `Favored Enemy` (2024) -> `2/LR`, `Innate Sorcery` -> `2/LR`, `Divine Sense` (2014) -> `max(1, 1 + chaMod)/LR`, and `"until you finish a long/short rest"` species traits -> `1/LR` or `1/SR`) and `tracked: false` for passive features
  - `sheet.notes` includes a dedicated note entry `{ id, title: selectedBackground.feature.name, content, createdAt, updatedAt, pinned: false }` when `ruleset === '2014' && selectedBackground?.feature`
  - `sheet.featuresNotes` is `''`
  - `sheet.weaponMasteries` is `[]`

- [ ] **Step 1: Write failing tests in `src/utils/characterGenerator.test.js`**

- Update existing 2014 Fighter test: assert `Military Rank` is in `char.sheet.notes` (`title: 'Military Rank'`) and `char.sheet.featuresNotes` is `''`, and `Fighting Style` is an untracked entry in `char.sheet.trackedResources` (`tracked: false`).
- Update existing 2024 Wizard test (if it checks `featuresNotes`): assert `featuresNotes` is `''` and `Spellcasting` is skipped while non-boilerplate features like `Arcane Recovery` become tracked features (`tracked: true, max: 1, resetOn: 'LR'`).
- Add new tests:
  1. `routes Aven/Aarakocra Flight trait to vitals.speeds.fly and vitals.speedNotes.fly without adding to features or featuresNotes`:
     - Species with `{ name: 'Flight', description: "You have a flying speed of 30 feet. You can't use your flying speed while you wear medium or heavy armor." }` -> `vitals.speeds` = `{ walk: 30, fly: 30 }`, `vitals.speedNotes.fly` equals trait description, not in `trackedResources` or `featuresNotes`.
     - Species with `{ name: 'Flight', description: 'Because of your wings, you have a flying speed equal to your walking speed...' }` and `speed: 35` -> `vitals.speeds.fly === 35`.
     - Species with `{ name: 'Swim', description: 'You have a swimming speed of 30 feet.' }` -> `vitals.speeds.swim === 30` + `speedNotes.swim`.
     - Species with `{ name: 'Draconic Flight', description: 'When you reach character level 5...' }` -> NOT in `vitals.speeds`; IS in `trackedResources`.
  2. `skips redundant Darkvision and Language traits when already represented on sheet`:
     - Species with `darkvision: 60` and traits `Darkvision`, `Language`, `Fey Ancestry` -> only `Fey Ancestry` added to `trackedResources` (`tracked: false`).
  3. `routes 2014 background feature like Guild Membership into sheet.notes as HTML paragraphs`:
     - Multi-paragraph `Guild Membership` description -> `sheet.notes[0].title === 'Guild Membership'`, `sheet.notes[0].content` contains paragraph text, `sheet.featuresNotes === ''`.
  4. `routes level 1 class features to tracked vs untracked features`:
     - Barbarian (`Rage`, `Unarmored Defense`, `Weapon Mastery`) -> `Rage` is `tracked: true, max: 2, resetOn: 'LR'`; `Unarmored Defense` and `Weapon Mastery` are `tracked: false`.
     - Bard with `CHA 16` (`+3`) -> `Bardic Inspiration` is `tracked: true, max: 3, resetOn: 'LR'`.

- [ ] **Step 2: Run tests to verify failure**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/utils/characterGenerator.test.js`
Expected: FAIL

- [ ] **Step 3: Implement smart routing helpers and `buildLevel1Character` updates in `src/utils/characterGenerator.js`**

- Add focused helper functions inside `characterGenerator.js`:
  - `extractSpeedTrait(trait, walkSpeed)`: detects level-1 permanent speed traits (`fly`, `swim`, `climb`, `burrow`), ignores level-gated traits (`/(?:reach|starting at)\s+(?:character\s+)?\d+(?:st|nd|rd|th)?\s+level/i`), parses `"N feet"` or `"equal to your walking speed"`.
  - `isRedundantSpeciesTrait(trait, darkvision)`: skips `Darkvision` / `Superior Darkvision` when `darkvision > 0`, and `Language` / `Extra Language`.
  - `classifyFeatureTracking(feature, { className, ruleset, modifiers })`: determines `{ tracked, max, resetOn }` for known Level-1 class features and rest-limited species traits; returns `{ tracked: false }` otherwise.
  - `buildBackgroundFeatureNote(feature)`: formats multi-paragraph description safely into clean HTML (`<p>`/`<br>` matching `NotesCard`) and returns `{ id, title, content, createdAt, updatedAt, pinned: false }`.
- Update `buildLevel1Character` to populate `speeds`, `speedNotes`, `trackedResources` (merged with feat-linked resources), `notes`, `weaponMasteries: []`, and `featuresNotes: ''`.

- [ ] **Step 4: Run tests to verify pass, then run full test suite and build**

Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npx.cmd vitest run src/utils/characterGenerator.test.js`
Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npm.cmd test -- --run`
Run: `$env:Path="C:\Program Files\nodejs;"+$env:Path; npm.cmd run build`
Expected: All tests pass and production build succeeds.

- [ ] **Step 5: Commit**

Run: `git add src/utils/characterGenerator.js src/utils/characterGenerator.test.js; git commit -m "feat: route builder traits to speeds, features, and notes instead of Feature Notes [skip ci] [skip netlify]"`
