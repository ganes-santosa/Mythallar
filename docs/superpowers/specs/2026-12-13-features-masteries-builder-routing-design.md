# Features, Weapon Masteries & Builder Trait Routing

**Date:** 2026-12-13  
**Status:** Proposed  
**Scope:** `ResourcesCard`, `CharacterSheetHeader`, `characterGenerator`, `dndCalculations`, `storage`

---

## Goals

1. Support **untracked/passive character features** cleanly alongside tracked resources inside one unified `Features:` section.
2. Add a first-class **`Weapon Masteries:`** subdivision styled like `Feats:` for 2024 mastery properties (`Nick`, `Vex`, etc.).
3. Replace the Character Builder's raw `featuresNotes` text dump by routing speed traits into `vitals.speeds` + embedded speed notes, class/species traits into structured Features, and 2014 background features into dedicated `Notes` entries.

---

## 1. Unified `Features` (Replacing `Tracked Resources`)

### Data Model (`sheet.trackedResources`)
Preserve the `sheet.trackedResources` storage key for full backwards compatibility with saved profiles, cloud sync, and JSON export/import.

```js
{
  id: string,
  name: string,
  tracked?: boolean,        // false = passive/untracked; undefined/true = tracked (preserves legacy saves)
  max?: number,             // used when tracked !== false
  current?: number,         // used when tracked !== false
  resetOn?: 'LR' | 'SR' | 'Dawn' | 'Manual',
  note?: string,
  color?: string,           // 'none' | palette key
  linkedFeatId?: string,
}
```

- Helper `isResourceTracked(res)`: returns `res?.tracked !== false`.
- `recoverResourcesOnRest(trackedResources, restType)` in `src/utils/dndCalculations.js` skips entries where `res?.tracked === false`.

### UI (`src/components/CharacterSheet/ResourcesCard.jsx`)
- Rename the subdivision header `Tracked Resources:` → **`Features:`**.
- Show the `Reset` button only when at least one entry is tracked (`trackedResources.some(isResourceTracked)`).
- **New / Edit Feature Form:**
  - Title: `New Feature` / `Edit <Name>`.
  - Include a **"Track Uses"** toggle button (`bg-dnd-panel/70` when off, `bg-dnd-gold/15 text-dnd-gold` when on; no outline borders per visual guidelines).
  - Defaults to **off** (`tracked: false`) when clicking `+ Add` in `Features:` so passive features take one quick step; toggling **"Track Uses"** on reveals **Max Uses** and **Reset Timing** (`Long Rest`, `Short Rest`, `Dawn`, `Manual`).
  - When editing an existing tracked resource, **"Track Uses"** starts **on** and can be toggled off/on freely.
- **Card Rendering in `Features:`:**
  - **Tracked entries:** Existing card layout with `- current / max +` stepper, `Recovers @ <Timing>`, optional color glow, drag-to-reorder in Edit Mode, and click-to-view details.
  - **Untracked entries:** Rendered in the same draggable grid with the feature name, optional `Passive` subtitle (muted `text-slate-400`), optional color glow, delete button in Edit Mode, and click-to-view details (no stepper or rest badge).
  - Clicking any tracked or untracked feature opens the shared inline **Detail Viewer** at the top of `Character Features`.

---

## 2. `Weapon Masteries:` Subdivision

### Data Model (`sheet.weaponMasteries`)
Add `weaponMasteries: []` to `createDefaultSheet()` and `loadCharacterProfiles()` normalization in `src/utils/storage.js`:

```js
{
  id: string,
  name: string,        // e.g. 'Nick', 'Vex', or custom
  weapons?: string,    // optional e.g. 'Scimitar, Dagger'
  note: string,        // rule description
  color?: string,
}
```

### Standard 2024 Catalogue (`src/utils/weaponMasteries.js`)
Provide built-in definitions (name + concise 2024 PHB rules text) for the 8 standard properties:
**Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex**, plus a **Custom...** entry.

### UI (`src/components/CharacterSheet/ResourcesCard.jsx`)
- Add **`Weapon Masteries:`** subdivision (with `Swords` 10px amber icon) directly below `Feats:` and above `Features:`.
- Visually matches `Feats:`: clickable chips (`bg-dnd-card hover:bg-dnd-hover rounded-lg px-2 py-0.5 text-[11px]`) displaying the mastery name and an optional subtle `weapons` badge (e.g. `Scimitar`) plus two-click delete in Edit Mode.
- Clicking a mastery chip opens the shared inline **Detail Viewer** (showing mastery name, weapons tag if set, description, Edit pencil, and Delete button).
- Clicking `+ Add` opens an inline drawer with:
  - **Mastery** preset dropdown (selecting a standard mastery auto-populates Name and Description; `Custom...` lets the user enter any name/text)
  - **Weapons (Optional)** text input (e.g. `Scimitar, Dagger`)
  - **Color** dropdown
  - **Description / Notes** textarea

---

## 3. Embedded Speed Notes (`vitals.speedNotes`)

### Data Model (`sheet.vitals.speedNotes`)
Optional map `{ [speedKey]: string }` (e.g. `{ fly: "You can't use this flying speed while you wear medium or heavy armor..." }`) stored on `sheet.vitals.speedNotes`. Removing a speed via `handleUpdateSpeed(key, null)` also removes `speedNotes[key]`.

### UI (`src/components/CharacterSheet/CharacterSheetHeader.jsx`)
- Speed chips with an entry in `vitals.speedNotes[key]` display a subtle `Info` icon button (`size={10}`) inside the chip with `title={note}` on hover.
- Clicking the chip's info button toggles a compact inline note callout directly beneath the speeds row (using `bg-dnd-panel/80 rounded-lg px-2 py-1.5 text-[11px] text-slate-300 shadow-sm`) so mobile/touch users can read the full rule text without clipping.
- In **Edit Mode** (`isEditing`), optional speed chips expose an inline note toggle/input (`aria-label="${label} Speed Note"`) so users can add, edit, or clear speed restriction notes.

---

## 4. Smart Character Builder Routing (`src/utils/characterGenerator.js`)

When `buildLevel1Character` generates a Level 1 character:

1. **Speed Traits → `vitals.speeds` + `vitals.speedNotes`:**
   - Detect level-1 permanent movement traits from active species/subrace traits (`Flight`, `Swim`, `Swim Speed`, `Climbing`, `Agile Climber`, `Spider Climb`, excluding level-gated traits such as `Draconic Flight` or `Gem Flight` that unlock at level 5+).
   - Parse distance (`N feet` or `equal to your walking speed` → `speed`), set `vitals.speeds[key] = distance`, and store `vitals.speedNotes[key] = trait.description`.
   - Do **not** add those routed speed traits into `Features:` or `featuresNotes`.

2. **Redundant Species Traits Skipped:**
   - Skip `Darkvision` / `Superior Darkvision` when `sheet.senses.darkvision > 0` (already populated).
   - Skip `Language` / `Extra Language` (already populated in `sheet.proficiencies.languages`).

3. **Remaining Species Traits & Level-1 Class Features → Structured `sheet.trackedResources`:**
   - Add remaining active species/subrace traits and `selectedClass.level1Features` as structured Feature entries in `sheet.trackedResources` (skipping generic `Spellcasting` / `Pact Magic` essay walls unless no mechanical info is lost; keeping `Arcane Recovery`, `Ritual Adept`, `Fighting Style`, `Second Wind`, `Rage`, `Weapon Mastery`, `Sneak Attack`, `Lay on Hands`, `Bardic Inspiration`, `Innate Sorcery`, `Eldritch Invocations`, etc.).
   - Populate `tracked: true` with `max` and `resetOn` for known Level-1 tracked class features (`Rage`, `Second Wind`, `Bardic Inspiration`, `Lay on Hands`, `Arcane Recovery`, `Favored Enemy` 2024, `Innate Sorcery`, `Divine Sense` 2014) and clear rest-limited species traits (e.g. `"once ... until you finish a long rest"` → `max: 1, resetOn: 'LR'`); mark all other features `tracked: false`.

4. **2014 Background Features → Dedicated `sheet.notes` Entry:**
   - When `ruleset === '2014' && selectedBackground?.feature`, create a structured note in `sheet.notes` (`title: selectedBackground.feature.name`, formatted HTML paragraphs in `content`, `pinned: false`) rather than appending to `featuresNotes`.

5. **Clean Scratchpad (`sheet.featuresNotes`):**
   - Set `featuresNotes: ''` on newly built characters.

---

## Verification Plan
- Unit tests: `weaponMasteries`, `recoverResourcesOnRest` (skipping untracked), `characterGenerator` (Aarakocra/Aven Flight → `vitals.speeds.fly` + `vitals.speedNotes.fly`, Water Genasi Swim, Darkvision/Language deduplication, Level-1 class features tracked/untracked routing, 2014 Background feature → `sheet.notes`, empty `featuresNotes`).
- Component tests: `ResourcesCard` (creating/editing/toggling tracked vs untracked features, `Weapon Masteries:` add/preset/view/edit/delete), `CharacterSheetHeader` (speed note badge + inline callout + edit note).
- Full suite (`npm.cmd test -- --run`) and production build (`npm.cmd run build`).
