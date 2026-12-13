# Weapons Table & Inventory Weapons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a D&D Beyond style `Weapons` accordion to the right pane above Spell Slots, driven by inventory items that carry an optional `weapon` block, and move Weapon Mastery from Character Features into that table as mastered weapon kinds.

**Architecture:** Weapon stats come from 5etools `items-base.json` through `scripts/fetch-items.mjs`, using a pure parser in `src/utils/weaponCatalogue.js`. All attack math lives in pure functions in `src/utils/weaponAttacks.js`. Storage gains `item.weapon`, `item.equipped`, `sheet.weaponMastery`, `sheet.weaponsPanel` and `sheet.ruleset`, and drops the unreleased `sheet.weaponMasteries`. The inventory item form is extracted so both `ItemsCard` (left pane) and the new `WeaponsCard` (right pane) render the same form.

**Tech Stack:** React 18, Tailwind CSS 3, Vitest, Testing Library, Lucide React

**Spec:** `docs/superpowers/specs/2026-12-13-weapons-table-design.md`

**Version:** 3.3.0 (MINOR)

## Global Constraints

- Zero Outlines Rule: nested elements, pills and toggles inside panels never use `border`, `border-white/*` or `ring-1`, except `useTwoClickConfirm` armed states, the active viewer selection highlight and keyboard `focus:ring-*`.
- Title Case for all headers, labels, buttons, tags and badges. 5e initialisms (`HP`, `AC`, `STR`, `DEX`, `CON`, `INT`, `WIS`, `CHA`, `ft`) stay uppercase. Never CSS `uppercase`.
- Subdivision lines use `border-t border-white/5` (`pt-2 mt-2` inside cards).
- Destructive actions use `useTwoClickConfirm`, with identical visible text and icon when armed.
- Hooks never inside `.map()` (extract a child component) and always before an early `return`.
- Scroll containers holding ringed items get `p-1`.
- Edit/Write tools only. Never PowerShell regex or `.Replace()` on JSX. Never parallel edits to the same file.
- Files use CRLF.
- Each task: failing test first, then code, then full suite green. Commit each task with `[skip ci] [skip netlify]`.
- Commands: `$env:Path="C:\Program Files\nodejs;"+$env:Path`, `npm.cmd test -- --run`, `npm.cmd run build`.

## Review Focus

- Characters saved before this change (items without `weapon`, no `weaponMastery`, no `ruleset`) must load and render exactly as before.
- No saved data references items by catalogue id; regenerating `items.json` must not change any existing item field other than adding `weapon` / `weaponVariant`.
- To-hit and damage math must use effective abilities (`getEffectiveAbilities(abilities, feats)`) and total character level for proficiency bonus.
- Mastery UI must stay hidden for characters whose mastery max is 0 and who have no mastered kinds.
- The form shared between panes must not lose drafts when the other pane re-renders.

---

### Task 1: Weapon Catalogue Parser & Data Regeneration

**Files:**
- Create: `src/utils/weaponCatalogue.js`
- Create: `src/utils/weaponCatalogue.test.js`
- Modify: `scripts/fetch-items.mjs`
- Modify (generated): `public/data/items.json`

**Interfaces (produced in `src/utils/weaponCatalogue.js`):**
- `WEAPON_PROPERTIES`: `Array<{ id, abbr, label }>` for `A ammunition`, `F finesse`, `H heavy`, `L light`, `LD loading`, `R reach`, `S special`, `T thrown`, `2H two-handed`, `V versatile`, plus `AF ammunition`, `BF burst-fire`, `RLD reload` for firearms.
- `DAMAGE_TYPES`: `Array<{ id, abbr, label, short }>` for `A acid`, `B bludgeoning`, `C cold`, `F fire`, `O force`, `L lightning`, `N necrotic`, `P piercing`, `I poison`, `Y psychic`, `R radiant`, `S slashing`, `T thunder`. `short` is the table label (`Prc`, `Slsh`, `Bldg`, ...).
- `parseWeaponFromBase(raw): WeaponStats | null`. Returns null unless `raw.weapon === true` or `raw.weaponCategory` is set. Strips `|SOURCE` suffixes. `range: "80/320"` → `{ normal: 80, long: 320 }`. `mastery` is lowercase id or null.
- `parseVariantMagicBonus(rawVariant): number` from `inherits.bonusWeapon` (`"+1"` → 1), else 0.
- `singularizeWeaponName(name): string` (`Handaxes` → `Handaxe`, `Javelins` → `Javelin`, `Darts` → `Dart`).
- `findBaseWeapon(name, catalogue, { preferSource = 'XPHB' } = {})`: case-insensitive, singular-tolerant match among catalogue entries that have `weapon`. Prefers `preferSource`, then any.

- [ ] **Step 1: Write failing tests** in `src/utils/weaponCatalogue.test.js`:

```js
import { describe, it, expect } from 'vitest';
import {
  parseWeaponFromBase,
  parseVariantMagicBonus,
  singularizeWeaponName,
  findBaseWeapon,
} from './weaponCatalogue';

const RAPIER = { name: 'Rapier', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'martial', property: ['F|XPHB'], mastery: ['Vex|XPHB'], dmg1: '1d8', dmgType: 'P', weapon: true };
const LONGSWORD = { name: 'Longsword', source: 'XPHB', type: 'M|XPHB', weaponCategory: 'martial', property: ['V|XPHB'], mastery: ['Sap|XPHB'], dmg1: '1d8', dmg2: '1d10', dmgType: 'S', weapon: true };
const LONGBOW = { name: 'Longbow', source: 'XPHB', type: 'R|XPHB', weaponCategory: 'martial', property: ['A|XPHB', 'H|XPHB', '2H|XPHB'], mastery: ['Slow|XPHB'], range: '150/600', dmg1: '1d8', dmgType: 'P', weapon: true };
const NET_2014 = { name: 'Net', source: 'PHB', type: 'R', weaponCategory: 'martial', property: ['S', 'T'], range: '5/15', weapon: true };

describe('parseWeaponFromBase', () => {
  it('parses a finesse melee weapon', () => {
    expect(parseWeaponFromBase(RAPIER)).toEqual({
      kind: 'Rapier', category: 'martial', attackType: 'melee', damage: '1d8', versatileDamage: null,
      damageType: 'piercing', range: null, properties: ['finesse'], mastery: 'vex',
    });
  });
  it('parses versatile damage', () => {
    expect(parseWeaponFromBase(LONGSWORD)).toMatchObject({ versatileDamage: '1d10', properties: ['versatile'], mastery: 'sap' });
  });
  it('parses ranged weapons with range and multiple properties', () => {
    expect(parseWeaponFromBase(LONGBOW)).toMatchObject({
      attackType: 'ranged', range: { normal: 150, long: 600 }, properties: ['ammunition', 'heavy', 'two-handed'],
    });
  });
  it('handles 2014 weapons without damage or mastery', () => {
    expect(parseWeaponFromBase(NET_2014)).toMatchObject({ damage: null, mastery: null, properties: ['special', 'thrown'], range: { normal: 5, long: 15 } });
  });
  it('returns null for non-weapons', () => {
    expect(parseWeaponFromBase({ name: 'Rope', type: 'G' })).toBeNull();
  });
});

describe('helpers', () => {
  it('reads magic bonus from variants', () => {
    expect(parseVariantMagicBonus({ inherits: { bonusWeapon: '+2' } })).toBe(2);
    expect(parseVariantMagicBonus({ inherits: {} })).toBe(0);
  });
  it('singularizes starting equipment names', () => {
    expect(singularizeWeaponName('Handaxes')).toBe('Handaxe');
    expect(singularizeWeaponName('Javelins')).toBe('Javelin');
    expect(singularizeWeaponName('Rapier')).toBe('Rapier');
  });
  it('finds base weapons preferring XPHB', () => {
    const catalogue = [
      { name: 'Handaxe', source: 'PHB', weapon: { kind: 'Handaxe', mastery: null } },
      { name: 'Handaxe', source: 'XPHB', weapon: { kind: 'Handaxe', mastery: 'vex' } },
      { name: 'Rope', source: 'XPHB' },
    ];
    expect(findBaseWeapon('handaxes', catalogue)?.source).toBe('XPHB');
    expect(findBaseWeapon('Handaxe', catalogue, { preferSource: 'PHB' })?.source).toBe('PHB');
    expect(findBaseWeapon('Rope', catalogue)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests, confirm they fail** (`npm.cmd test -- --run src/utils/weaponCatalogue.test.js`).
- [ ] **Step 3: Implement `src/utils/weaponCatalogue.js`.** Keep it dependency-free so `scripts/fetch-items.mjs` can import it.
- [ ] **Step 4: Update `scripts/fetch-items.mjs`.**
  - Import `parseWeaponFromBase` and `parseVariantMagicBonus`.
  - In the `cleaned.push` object add `weapon: parseWeaponFromBase(it) || undefined` for base items only (items from `baseData.baseitem`; tag them before merging so `items.json` magic items are not parsed as base weapons).
  - For variant items with `baseType === 'Weapon'`, add `weaponVariant: { magicBonus: parseVariantMagicBonus(v) }`.
  - Do not change `name`, `source`, `typeLine`, `category`, `rarity`, `color`, `requiresAttunement` or `description` logic.
- [ ] **Step 5: Regenerate data:** `npm.cmd run update-items`. Check: 102 entries have `weapon`; `+1 Weapon` has `weaponVariant.magicBonus === 1`; `git diff --stat public/data/items.json` shows only additions to existing entries (spot-check 3 non-weapon items are unchanged).
- [ ] **Step 6: Full suite and build, then commit** `feat: parse 5etools weapon stats into items catalogue`.

---

### Task 2: Attack Calculations

**Files:**
- Create: `src/utils/weaponAttacks.js`
- Create: `src/utils/weaponAttacks.test.js`

**Interfaces (produced):**
- `resolveAttackAbility(weapon, effectiveAbilities): 'str' | 'dex' | ...`
- `isWeaponProficient(weapon, weaponProficiencies: string[]): boolean`
- `formatDamage(dice: string | null, bonus: number): string` (`'1d8'`,`3` → `'1d8+3'`; `0` → `'1d8'`; `-1` → `'1d8-1'`; null dice → `'—'`)
- `formatWeaponRange(weapon): { primary: string, secondary: string }` (ranged/thrown: `{ primary: '80', secondary: '(320)' }`; melee: `{ primary: '5 ft.', secondary: 'Reach' }`, `10 ft.` with the reach property)
- `computeWeaponAttack(item, sheet, totalLevel): { toHit: number | null, saveDc: number | null, damage: string, versatileDamage: string | null, damageType: string, range, ability, proficient }`
- `computeUnarmedStrike(sheet, totalLevel)`: same shape; to hit STR + PB, damage flat `String(Math.max(0, 1 + strMod))`, bludgeoning.
- `getAutoMasteryMax(classes: Array<{ className, level }>, ruleset?: string): number`
- `getMasteryMax(sheet, classes): number` (`sheet.weaponMastery.maxOverride ?? getAutoMasteryMax(classes, sheet.ruleset)`)
- `isKindMastered(kind, sheet): boolean` (case-insensitive)

Mastery table (2024 PHB): Fighter `[[1,3],[4,4],[10,5],[16,6]]`, Barbarian `[[1,2],[4,3],[10,4]]`, Paladin/Ranger/Rogue `[[1,2]]`. Multiclass: highest value among classes, not the sum. `ruleset === '2014'` → 0.

Proficiency matching normalizes each entry: lowercase, drop `weapons`/`weapon`, trim, singularize. Match when entry equals the weapon `category` (`simple`, `martial`) or the singularized `kind`. `category: 'improvised'` → false.

`proficient: 'yes' | 'no'` and `ability: '<id>'` on the weapon block override the auto rules. `save` set → `toHit: null`, `saveDc: 8 + mod + PB`.

- [ ] **Step 1: Write failing tests** covering, at minimum:
  - Ability: melee STR; finesse picks DEX when higher and STR when higher; ranged DEX; thrown non-finesse melee stays STR; explicit override wins.
  - Proficiency: `['Simple Weapons']` covers a simple dagger; `['martial']` covers a rapier; `['Rapiers']` covers a rapier; `['Simple Weapons']` does not cover a martial longsword; improvised never; `proficient: 'yes'` / `'no'` override.
  - To hit: STR 16 (+3), level 1 (PB 2), proficient, `magicBonus: 1`, `miscToHit: 1` → `+7`. Not proficient drops PB.
  - Feat ability bonuses are included (pass a feat with `abilityBonuses` the way `getEffectiveAbilities` expects).
  - Damage formatting: positive, zero, negative bonus, null dice, versatile second value.
  - Save DC: DEX 14, level 5 → `8 + 2 + 3 = 13`, `toHit` null.
  - Range: melee, reach, ranged, thrown melee (dagger `20/60` → `20` / `(60)`).
  - Unarmed Strike: STR 8 → damage `'0'`; STR 16 → `'4'`; to hit includes PB.
  - Mastery max: Fighter 1/4/10/16 → 3/4/5/6; Barbarian 4 → 3; Wizard → 0; Fighter 5 + Rogue 3 → 4; ruleset `'2014'` → 0; `maxOverride: 1` wins.
  - `isKindMastered('rapier', { weaponMastery: { kinds: ['Rapier'] } })` → true.
- [ ] **Step 2: Confirm failures.**
- [ ] **Step 3: Implement** using `getEffectiveAbilities`, `getAbilityModifier` and `getProficiencyBonus` from `dndCalculations.js`.
- [ ] **Step 4: Full suite, commit** `feat: add weapon attack and mastery calculations`.

---

### Task 3: Storage Model & Removal of the Features Weapon Masteries Subsection

**Files:**
- Modify: `src/utils/storage.js`, `src/utils/storage.test.js`
- Modify: `src/components/CharacterSheet/ResourcesCard.jsx`, `ResourcesCard.test.jsx`
- Modify: `src/components/CharacterSheet/CharacterSheetView.jsx`, `CharacterSheetView.test.jsx`
- Modify: `src/utils/characterGenerator.js`, `characterGenerator.test.js` (only remove `weaponMasteries: []`)
- Modify: `src/utils/weaponMasteries.js`, `weaponMasteries.test.js` (remove `normalizeWeaponMasteries`; keep `STANDARD_WEAPON_MASTERIES` and `findStandardMastery`)

**Interfaces (produced in `src/utils/storage.js`):**
- `normalizeWeaponBlock(raw): WeaponBlock | null`. Fills defaults: `baseItem: null`, `kind` (falls back to `baseItem`), `category: 'simple'`, `attackType: 'melee'`, `damage: ''`, `versatileDamage: ''`, `damageType: 'bludgeoning'`, `range: null`, `properties: []`, `mastery: null`, `magicBonus: 0` (clamped 0..3), `ability: 'auto'`, `proficient: 'auto'`, `miscToHit: 0`, `miscDamage: 0`, `save: null`. Non-object → null.
- `normalizeItems(items)`: maps items; items with a valid weapon block get `weapon` normalized and `equipped` defaulting to `true`; items without stay untouched (no new keys).
- `createDefaultSheet()` adds `weaponMastery: { kinds: [], maxOverride: null }` and `weaponsPanel: { hideUnequipped: false }`, removes `weaponMasteries`.
- `loadCharacterProfiles()` applies `normalizeItems`, normalizes `weaponMastery` (dedupe kinds case-insensitively, `maxOverride` integer ≥ 0 or null) and `weaponsPanel`, passes `ruleset` through untouched, and drops `weaponMasteries`.

- [ ] **Step 1: Failing storage tests:** default sheet shape; legacy profile without new fields loads with defaults and unchanged items; weapon item normalization; invalid `weapon` value dropped; `weaponMastery` dedupe; `weaponMasteries` dropped.
- [ ] **Step 2: Failing UI regression tests:** `ResourcesCard` no longer renders `Weapon Masteries:`; `CharacterSheetView` no longer passes `weaponMasteries`. Delete the old Weapon Masteries tests in `ResourcesCard.test.jsx` and `CharacterSheetView.test.jsx`.
- [ ] **Step 3: Implement.** In `ResourcesCard.jsx` remove the masteries props, state, handlers, subsection JSX and now-unused imports. Keep the feat-linked `tracked: false` sync logic from `3728272` intact.
- [ ] **Step 4: Full suite and build, commit** `refactor: replace weaponMasteries with weapon item model and remove Features masteries subsection`.

---

### Task 4: Extract the Shared Item Form

Pure refactor; behaviour unchanged.

**Files:**
- Create: `src/components/Items/ItemForm.jsx` (moved `ItemForm`, `ItemFormDeleteButton`, `SteppedTextarea`, `ColorDropdown`, `getLineBucket`, `estimateLinesFromText`)
- Create: `src/components/Items/useItemFormState.js`
- Modify: `src/components/CharacterSheet/ItemsCard.jsx` (import from the new files; re-export the moved names so existing imports and tests keep working)

**Interfaces:**
- `useItemFormState({ onSave })` returns `{ values, setters, nameError, startAdd(), startEdit(item), cancel(), submit(e), suggestions, onSelectSuggestion, editingItemId }`. It owns catalogue loading (`loadItemsCatalogue`) and `matchItemSuggestions`. `submit` builds the item object exactly as `handleSaveItem` does today and calls `onSave(item, { isNew })`.
- `ItemForm` props: `{ state, formRef, onDelete }`.

- [ ] **Step 1:** Run the full suite and note the count (baseline).
- [ ] **Step 2:** Move code and wire `ItemsCard` to the hook. No test changes except import paths if a test imported internals directly.
- [ ] **Step 3:** Full suite equals baseline and passes; build passes. Commit `refactor: extract shared item form and form state hook`.

---

### Task 5: Weapon Section in the Item Form

**Files:**
- Create: `src/components/Items/WeaponFields.jsx`, `WeaponFields.test.jsx`
- Modify: `src/components/Items/ItemForm.jsx`, `useItemFormState.js`
- Modify: `src/components/CharacterSheet/ItemsCard.test.jsx`

**Behaviour:**
- Form state gains `weapon` (null or block) and `equipped`.
- `Use As Weapon` checkbox in the footer next to `Requires Attunement`. On → `weapon = normalizeWeaponBlock({ kind: name })`, `equipped = true`. Off → `weapon = null`.
- Picking a suggestion with `weapon` → `weapon = { ...normalizeWeaponBlock(s.weapon), baseItem: s.name }`, `equipped = true`.
- Picking a suggestion with `weaponVariant` → `weapon = normalizeWeaponBlock({ magicBonus })` with `baseItem: null`, and the form shows `Base Weapon` as required (`Choose A Base Weapon` hint in `text-red-400` on submit if still empty; submit blocked).
- Choosing a base weapon in the Base Weapon list copies its stats and keeps `magicBonus`, `ability`, `proficient`, `miscToHit`, `miscDamage`. If the name is still the variant name (`+1 Weapon`) or empty, rename to `<Base>, +<bonus>` (or `<Base>` when bonus 0).
- `WeaponFields` renders inside `border-t border-white/5 pt-2 mt-2`:
  - Summary (default for catalogue weapons): `Martial Melee · 1d8 Piercing · Finesse · Mastery: Vex` plus `Equipped` toggle and `Customize` button.
  - Customize (default when `baseItem` is null): Base Weapon (`SuggestionInput` over catalogue weapons, `Custom` allowed), Magic Bonus (`+0`..`+3`), Ability (`Auto`, `STR`..`CHA`), Damage, Versatile (only with the Versatile property), Damage Type, Range normal/long (only ranged or Thrown), property pills (`bg-dnd-panel` off, `bg-dnd-card text-dnd-gold` on, no rings), Mastery (`None` + 8 masteries), Misc To-Hit, Misc Damage, Proficient (`Auto`, `Yes`, `No`), Save (`None`, `STR`..`CHA`).
- `submit` includes `weapon` and `equipped` only when `weapon` is set; turning weapon off on edit removes both keys.

- [ ] **Step 1: Failing tests:** checkbox shows and hides the section; catalogue pick autofills and shows the summary; Customize reveals fields; Versatile field appears only with the property; Range only for ranged/thrown; magic variant requires base and renames to `Rapier, +1`; edited names are not overwritten; edit-save round trip keeps overrides; turning weapon off removes `weapon` and `equipped`.
- [ ] **Step 2: Confirm failures. Step 3: Implement. Step 4: Full suite and build, commit** `feat: add weapon section to inventory item form`.

---

### Task 6: Inventory Cards, Detail Card & Weapons Filter

**Files:**
- Modify: `src/components/CharacterSheet/ItemsCard.jsx`, `ItemsCard.test.jsx`
- Modify: `src/components/CharacterSheet/CharacterSheetView.jsx` (filter state default gains `weaponsOnly: false`)

**Behaviour:**
- Item card for weapon items: `Sword` icon (size 11, `text-dnd-gold/80`) before the name; right side `1d8 · Vex` (`text-[10px] text-slate-400`, mastery word only when set); a small filled dot when `equipped`, outline dot when not, with `title` `Equipped` / `Not Equipped`.
- Detail card: stats line (same text as the form summary) above notes; `Equip` / `Unequip` button next to `Attune`, styled like the Attune button (gold-tinted when equipped, no ring).
- Filters: `Weapons` pill after `All` that filters `item.weapon` across categories; combines with category and color filters; included in `isItemFiltered`.

- [ ] **Step 1: Failing tests** for icon/stats/dot rendering, Equip toggle updates `equipped`, Weapons pill filtering and Reset clearing it.
- [ ] **Step 2–4: Implement, full suite and build, commit** `feat: show weapon stats, equip state and weapons filter in inventory`.

---

### Task 7: `WeaponsCard` in the Right Pane

**Files:**
- Create: `src/components/Weapons/WeaponsCard.jsx`, `WeaponsCard.test.jsx`
- Modify: `src/App.jsx` (render above `SpellSlotTracker`), `src/App.test.jsx` if it asserts right-pane order

**Props:** `{ character, onUpdateCharacter }`. Updates go through `onUpdateCharacter({ ...character, sheet: { ...sheet, ... } })`.

**Behaviour:**
- `AccordionSection` titled `Weapons`, icon `Swords`, `defaultOpen`. Wrapper spacing matches the Spell Slots card (`mb-2.5`).
- Header actions: `Mastery: x/y` (shown when max > 0 or kinds exist; styled exactly like `Attune:`; red count when over max; mastery mode makes the max an editable `MaxAttunement`-style input writing `weaponMastery.maxOverride`, with a small `Auto` reset when overridden), `Hide Unequipped` toggle (pill, gold text when on, saves `weaponsPanel.hideUnequipped`), `Add` (opens the shared form in add mode with `Use As Weapon` on).
- Table header row `Attack · Range · Hit / DC · Damage · Notes` (`text-[10px] text-slate-500 font-semibold`), CSS grid `grid-cols-[minmax(0,1.6fr)_0.7fr_0.6fr_0.9fr_minmax(0,1.4fr)]`; below the `sm` breakpoint drop the Notes column.
- Rows: extract `WeaponRow` (hooks per row). Equipped first, then name. Equip toggle button (`Circle` filled/outline) at the start; unequipped rows `opacity-60`. Name colored by the item's rarity color text; sub-line `Melee Weapon` / `Ranged Weapon`. Mastery badge `◆ Vex` (gold) or `◇ Vex` (slate-500) with the mastery description as `title`. Hit/DC `+5` or `DC 13`. Damage plus `damageType.short`; versatile second line `1d10+3 Two-Handed`. Notes: category (`Simple`/`Martial`) and property labels, thrown/ranged range in parentheses.
- Mastery mode: clicking a row toggles `weapon.kind` in `weaponMastery.kinds`; a `text-[11px] text-slate-500 italic` tip shows `Click a weapon to master or unmaster its kind.`
- Normal mode: clicking a row expands an inline detail card under it (accordion animation like `CategoryDetailViewer`): stats line, mastery rules text from `findStandardMastery`, item notes, `Equip/Unequip`, `Edit` (renders the shared `ItemForm` in place via `useItemFormState`, saving into `sheet.items`), two-click `Delete` (removes the item from `sheet.items`; mastered kinds are left unchanged, since mastery belongs to the character, not the item).
- `Unarmed Strike` row always last, not clickable for edit, no equip toggle.
- Empty state (no weapon items): `No weapons in inventory` and `+ Add Weapon`.
- `Hide Unequipped` hides unequipped rows; when that hides every item row, show `All weapons are unequipped` with a `Show` link that turns the toggle off.

- [ ] **Step 1: Failing tests:** rows and computed columns for a rapier (+5, `1d8+3`, `5 ft.`), shortbow (`80 (320)`), versatile line, save DC row; Unarmed Strike last; equip toggle persists; Hide Unequipped persists and hides; mastery counter visibility (Fighter shows `0/3`, Wizard hides); mastery mode toggles kinds and over-max turns red; max override and `Auto` reset; detail expand with mastery text; Edit saves through to `sheet.items`; Delete is two-click; empty states.
- [ ] **Step 2: Confirm failures. Step 3: Implement and wire into `App.jsx`. Step 4: Full suite and build, commit** `feat: add Weapons table to right pane with equip and mastery controls`.

---

### Task 8: Character Builder Integration

**Files:**
- Modify: `src/utils/characterGenerator.js`, `characterGenerator.test.js`
- Modify: `src/components/CharacterBuilder/CharacterBuilderModal.jsx`, `CharacterBuilderModal.test.jsx`

**Behaviour:**
- `buildLevel1Character` accepts `itemsCatalogue = []`. For each starting item, `findBaseWeapon(item.name, itemsCatalogue, { preferSource: ruleset === '2024' ? 'XPHB' : 'PHB' })`; on a match add `weapon: normalizeWeaponBlock({ ...match.weapon, baseItem: match.name })`, `equipped: true`, and set the item name to the catalogue's singular name only when quantity is 1 (`4 Handaxes` stays `Handaxes` with quantity 4).
- Returned sheet includes `ruleset` and `weaponMastery: { kinds: [], maxOverride: null }`.
- `CharacterBuilderModal` loads `loadItemsCatalogue()` when opened and passes it.

- [ ] **Step 1: Failing tests:** 2024 Fighter package weapons get weapon blocks and `equipped: true`; 2014 picks PHB stats; non-weapon items unchanged; empty catalogue leaves items unchanged; `ruleset` recorded; modal passes the catalogue.
- [ ] **Step 2–4: Implement, full suite and build, commit** `feat: give builder starting weapons stats and record ruleset`.

---

### Task 9: Release Prep

- [ ] Manual check in the dev server (`http://localhost:5174/`): add a Rapier from the catalogue, add `+1 Weapon` and pick Longsword, add a custom weapon, toggle equip in both panes, Hide Unequipped, mastery mode on a Fighter and a Wizard, edit from the right pane, delete, an old character from before the change.
- [ ] `npm.cmd version 3.3.0 --no-git-tag-version`; `src/version.js` → `export const APP_VERSION = '3.3.0';`; `HANDOFF.md` release header and state.
- [ ] Full suite and build.
- [ ] Commit `chore: prepare v3.3.0 weapons table [skip ci] [skip netlify]`. Merge, tag and push only when the user asks.
