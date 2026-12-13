# Weapons Table & Inventory Weapons: Design

Date: 2026-12-13
Branch: `feat/weapons-table`
Version target: MINOR (new user-facing feature, saved data stays backward compatible)

## Goal

Add a D&D Beyond style **Weapons** table to the right pane, above Spell Slots, driven by the inventory. Move Weapon Mastery out of Character Features and into this table, where the 2024 rules put it: each weapon has one mastery property, and a character masters a number of weapon *kinds*.

## Rules basis (2024 PHB)

- Every weapon has exactly one mastery property (Rapier: Vex, Longsword: Sap, Longbow: Slow, Dagger: Nick).
- The Weapon Mastery class feature lets a character use the mastery property of a chosen number of weapon kinds they are proficient with. Choices can be changed after a Long Rest.
- Counts (confirmed for level 1 from `classes.json`; scaling from the PHB class tables):
  - Fighter: 3, 4 at level 4, 5 at 10, 6 at 16.
  - Barbarian: 2, 3 at level 4, 4 at 10 (melee weapons only).
  - Paladin, Ranger, Rogue: 2.
- Fighter Tactical Master (level 9) can swap a weapon's mastery for Push, Sap or Slow. Covered by the per-weapon mastery override.
- 2014 rules have no weapon mastery.

## Data source

`scripts/fetch-items.mjs` already downloads 5etools `items-base.json` but drops the weapon fields. That file has 102 weapons (40 XPHB) with `weaponCategory`, `type` (`M`/`R`), `dmg1`, `dmg2` (versatile), `dmgType`, `range` (`"80/320"`), `property` (`F|XPHB`, ...), and `mastery` (`Vex|XPHB`). It also carries `itemProperty` and `itemMastery` rules text.

Change: the script emits a `weapon` block for every base weapon entry in `public/data/items.json`:

```js
weapon: {
  kind: 'Rapier',            // base weapon name, the mastery key
  category: 'martial',       // simple | martial
  attackType: 'melee',       // melee | ranged
  damage: '1d8',
  versatileDamage: null,     // e.g. '1d10'
  damageType: 'piercing',
  range: null,               // { normal: 80, long: 320 }
  properties: ['finesse'],   // ids: ammunition, finesse, heavy, light, loading, range, reach, thrown, two-handed, versatile, special
  mastery: 'vex',            // null for 2014 (PHB) entries
}
```

Property and mastery rules text are written once to the same file's companion data (or kept in `src/utils/weaponMasteries.js`, which already holds the 8 mastery descriptions). Magic variants stay generic (`+1 Weapon`, `Vicious Weapon`, `Flame Tongue`) and get `weaponVariant: { magicBonus }` when the 5etools variant has `bonusWeapon`; the user picks the base weapon in the form. Items are not referenced by id from saved characters, so this is a data-only change.

## Data model

### Inventory item (`sheet.items[]`)

Weapon is a capability, not a category. Categories keep meaning "what kind of item" (Gear, Magic Item, Consumables, ...). Any item may carry:

```js
weapon: {
  baseItem: 'Rapier',        // catalogue base weapon, or null for custom
  kind: 'Rapier',            // mastery key, defaults to baseItem or item name
  category: 'martial',       // simple | martial | improvised
  attackType: 'melee',
  damage: '1d8',
  versatileDamage: '',
  damageType: 'piercing',
  range: null,
  properties: ['finesse'],
  mastery: 'vex',            // overridable (Tactical Master, homebrew)
  magicBonus: 0,             // 0..3, added to hit and damage
  ability: 'auto',           // auto | str | dex | con | int | wis | cha
  proficient: 'auto',        // auto | yes | no
  miscToHit: 0,
  miscDamage: 0,
  save: null,                // { ability: 'dex' } for save-based attacks (2024 Net, Alchemist's Fire)
},
equipped: true,              // only meaningful when weapon is set; default true
```

Items without `weapon` are unchanged. Normalization in `storage.js` fills missing weapon fields with defaults and drops an invalid `weapon` value.

### Sheet

```js
weaponMastery: {
  kinds: ['Rapier', 'Longbow'], // mastered weapon kinds
  maxOverride: null,            // number overrides the automatic class count
},
weaponsPanel: { hideUnequipped: false },
ruleset: '2024',               // recorded by the builder from now on; undefined for older characters
```

### Removing the Features subsection

`sheet.weaponMasteries` and the `Weapon Masteries:` subsection in Character Features were added after v3.2.9 and never released, so no saved user data depends on them. Remove the subsection, its `ResourcesCard` wiring and the `weaponMasteries` default and normalization. Keep `STANDARD_WEAPON_MASTERIES` in `src/utils/weaponMasteries.js` as the mastery rules text.

## Calculations (`src/utils/weaponAttacks.js`, pure functions)

- **Ability (auto):** ranged → DEX; melee with Finesse → higher of STR and DEX; other melee (including Thrown) → STR.
- **Proficient (auto):** `sheet.proficiencies.weapons` contains the weapon's category (`simple`, `Simple Weapons`, `martial`, `Martial Weapons`) or the weapon kind (case-insensitive, singular/plural tolerant). Improvised: not proficient.
- **To hit:** ability mod + (proficient ? PB : 0) + magicBonus + miscToHit. Uses effective abilities (`getEffectiveAbilities`).
- **Save DC** (when `save` is set): 8 + ability mod + PB. Shown as `DC 13` in the Hit / DC column.
- **Damage:** `<dice>+<mod + magicBonus + miscDamage>`; a negative total prints as `1d8-1`; a zero total prints dice only. Versatile shows a second line `1d10+3` labelled `Two-Handed`.
- **Range column:** ranged or Thrown → `normal (long)`; melee → `5 ft.`, or `10 ft.` with Reach, labelled `Reach`.
- **Mastery max (auto):** the highest count among the character's classes from the table above, using each class's level. 0 for other classes and when `sheet.ruleset === '2014'`. `maxOverride` replaces it.
- **Unarmed Strike** (always last row): STR mod + PB to hit; damage `1 + STR mod` bludgeoning, shown as a flat number (minimum 0).

## UI

All panels follow `docs/superpowers/specs/2026-10-31-visual-guidelines.md` and reuse the existing visual language of the app: `AccordionSection`, Title Case, borderless nested elements, background contrast only, `border-t border-white/5` subdivisions, two-click confirm for destructive actions. Nothing gets a new look: rows reuse the inventory item chip, toggles reuse the `Track Uses` pill, the mastery counter reuses `Attune: x/y`, and the detail card is the inventory's own `ItemDetailViewer`. The implementation plan's Visual Language table maps each element to its source.

### Right pane: `Weapons` accordion (above Spell Slots)

Layout sketch (not the visual style; the brackets stand for existing pills and icons):

```
Weapons                       [Mastery: 2/3] [Hide Unequipped] [Add]
 Attack              Range      Hit / DC   Damage      Notes
 [sword] Rapier [Vex]  5 ft.     +5         1d8+3       Martial, Finesse
   Melee Weapon        Reach                Piercing
 [sword] Shortbow [Vex] 80 (320) +5         1d6+3       Simple, Ammunition, Two-Handed
   Ranged Weapon                            Piercing
 [sword] Net           5 (15)    DC 13      —           Thrown, Special
 Unarmed Strike        5 ft.     +3         2           
                                            Bludgeoning
```

- **Rows:** every inventory item with a `weapon` block, equipped first, then by name. Each row is an inventory-style chip (card background, rarity glow on the right). Name plus a small type line (`Melee Weapon`, `Ranged Weapon`).
- **Equip toggle:** the row's sword icon, gold when equipped and dim when not. Unequipped rows are dimmed.
- **Hide Unequipped:** header toggle, saved in `sheet.weaponsPanel.hideUnequipped`.
- **Mastery badge:** a small pill with the weapon's mastery property, in the on style when its kind is mastered and the off style otherwise. Hidden when the mastery max is 0 and no kinds are mastered.
- **Mastery counter `Mastery: x/y`:** works like the inventory's `Attune: x/y`. Click to enter mastery mode, where clicking a row masters or unmasters its weapon kind and the max becomes editable. Over the max shows red.
- **Clicking a row** (outside mastery mode) expands an inline detail card: stats line, mastery rules text, item notes, and actions `Equip/Unequip`, `Edit`, two-click `Delete`. `Edit` opens the same item form used by the inventory, so the item is edited in one place.
- **Narrow widths:** Notes column moves into the expanded detail; Range and Damage stack their second lines.
- **Empty state:** `No weapons in inventory` with `+ Add Weapon`, which opens the inventory add form with the weapon section on.

### Inventory (`ItemsCard`)

- **Form:** unchanged layout plus a `Weapon` subdivision (`border-t border-white/5 pt-2 mt-2`), shown when the item has weapon data.
  - Turned on automatically when a catalogue weapon is picked, or manually with a `Use as Weapon` checkbox in the footer next to `Requires Attunement`.
  - **Summary state (default):** one read-only line, e.g. `Martial Melee · 1d8 Piercing · Finesse · Mastery: Vex`, plus `Equipped` and `Customize` pills.
  - **Customize state:** Base Weapon (searchable catalogue list, `Custom` allowed), Magic Bonus, Ability, Damage, Versatile (shown with the Versatile property), Damage Type, Range (shown for ranged or Thrown), property pills, Mastery, Misc To-Hit, Misc Damage, Proficient.
  - Picking a magic variant (`+1 Weapon`) opens the Weapon subdivision with Base Weapon highlighted as required and Magic Bonus prefilled. Picking the base renames the item `Rapier, +1` unless the name was edited.
- **Cards:** weapon items show a small sword icon (gold when equipped, dim when not) and `1d8 · Vex`.
- **Detail card:** stats line above notes and an `Equip/Unequip` button next to `Attune`.
- **Filters:** a `Weapons` pill that filters across categories.

### Character Builder

- Starting equipment strings (`Greataxe`, `4 Handaxes`) are matched against the catalogue (singularized) and get a `weapon` block and `equipped: true`.
- The builder records `sheet.ruleset`.
- Mastery kinds are left empty; the counter shows `0/3` so the player picks.

## Out of scope (later)

- Spending ammunition from the table (first version shows matching ammo quantity only if trivial; otherwise skip).
- Custom non-item attacks (species claws, Shadow Blade, Pact Weapon) via `+ Custom Attack`.
- Monk Martial Arts die on Unarmed Strike and monk weapons.
- Fighting Styles and other conditional bonuses (use Misc To-Hit / Misc Damage).

## Testing

- `weaponAttacks.js`: ability selection, proficiency matching, to-hit, damage formatting (positive, zero, negative, versatile), save DC, range/reach text, mastery max per class and level, 2014 ruleset, override.
- `fetch-items.mjs` weapon parsing as a pure function over sample 5etools entries.
- `storage.js`: weapon block normalization, defaults, `weaponMastery`/`weaponsPanel` defaults.
- `ItemsCard`: weapon subdivision visibility, catalogue autofill, customize, magic variant base selection, equip toggle, Weapons filter.
- `WeaponsCard`: rows, equip toggle, hide unequipped, mastery mode, detail card, delete two-click, Unarmed Strike.
- `characterGenerator`: starting weapons get weapon blocks; ruleset recorded.
- Regression: Features no longer renders `Weapon Masteries:`.
