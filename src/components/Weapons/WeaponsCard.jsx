import React, { useMemo, useRef, useState } from 'react';
import { Swords, Target, Eye, EyeOff, Plus, X, HandFist } from 'lucide-react';
import AccordionSection from '../Common/AccordionSection';
import ItemForm from '../Items/ItemForm';
import ItemDetailViewer from '../Items/ItemDetailViewer';
import useItemFormState from '../Items/useItemFormState';
import { getColorConfig } from '../Items/itemConfig';
import { WeaponDetailActions, MasteryReveal, WeaponStatsLine, getWeaponIcon } from '../Items/WeaponDetailExtras';
import useAccordionMount from '../../hooks/useAccordionMount';
import useFlipList from '../../hooks/useFlipList';
import useAnimatedWidth from '../../hooks/useAnimatedWidth';
import Expandable from '../Common/Expandable';
import CountPill from '../Common/CountPill';
import { PreparedBookmarkStrip } from '../Spellbook/SpellbookCard';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import { getCharacterClasses, getTotalCharacterLevel } from '../../utils/spellSlots';
import { findStandardMastery } from '../../utils/weaponMasteries';
import {
  canMasterWeapons,
  computeWeaponAttack,
  computeUnarmedStrike,
  getCharacterRuleset,
  getAutoMasteryMaxForSheet,
  getDamageTypeLabel,
  getMasteryLabel,
  getMasteryMax,
  getPropertyLabel,
  isKindMastered,
  isWeaponItemMastered,
  toggleWeaponItemMastery,
  weaponKindOf,
} from '../../utils/weaponAttacks';

// Shared by the column labels and every row so the columns line up. Notes drop below `sm`.
const GRID_COLS =
  'grid grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(0,1fr)_minmax(0,1.4fr)]';
// Extra left padding leaves room for the equipped bookmark strip, as on spell cards.
const ROW_X_PADDING = 'pl-5 pr-3';
const ROW_PADDING = `py-2 ${ROW_X_PADDING}`;
// Equipped rows (and Unarmed Strike, always equipped) get a soft ring and glow, like a prepared spell.
const EQUIPPED_ROW = 'ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]';

// Cells stretch to the row height so the dividers (Spellcasting card style) run top to bottom.
const FIRST_CELL = 'relative z-10 min-w-0 pr-2.5 flex flex-col justify-center';
const CELL = 'relative z-10 min-w-0 px-2.5 border-l border-white/5 flex flex-col justify-center';
const NOTES_CELL = 'relative z-10 min-w-0 px-2.5 border-l border-white/5 hidden sm:flex flex-col justify-center';

// Text tiers match the spell cards: 14px semibold names and values, 11px slate secondary text.
const NAME = 'text-sm font-semibold text-slate-100 leading-snug';
const VALUE = 'text-sm font-semibold text-slate-100 leading-snug';
const SUB_LABEL = 'text-[11px] text-slate-400 leading-4 mt-0.5';

// Column labels share the cell spacing, with a transparent divider so text lines up.
const LABEL = 'text-[10px] text-slate-400 font-medium';
const LABEL_CELL = 'min-w-0 px-2.5 border-l border-transparent';

const RANGED_PROPERTIES = ['thrown', 'ammunition'];

const formatToHit = (value) => (value >= 0 ? `+${value}` : String(value));

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

// Hover text for the Hit / DC cell: what adds up to the roll, and why the Proficiency Bonus is or isn't added.
function hitTitle(attack) {
  if (attack.saveDc !== null) return undefined;
  const proficiency = attack.proficient
    ? attack.proficiencySource
      ? `Proficient (${attack.proficiencySource})`
      : 'Proficient'
    : 'Not Proficient: add this weapon or its category in Proficiencies & Training';
  return [attack.toHitNote, proficiency].filter(Boolean).join('\n');
}

// Hover text for the Damage cell: every bonus in each damage line.
function damageTitle(attack) {
  const lines = [
    attack.damageNote,
    attack.versatileNote && `Two-Handed: ${attack.versatileNote}`,
    attack.thrownNote && `Thrown: ${attack.thrownNote}`,
    attack.altDamage && `${attack.altDamage.label}: ${attack.altDamage.text}`,
  ].filter(Boolean);
  return lines.length ? lines.join('\n') : undefined;
}

/**
 * Notes column: category, then property labels, with distances after Thrown or Ammunition.
 */
function weaponNotes(weapon) {
  const parts = [titleCase(weapon.category || 'simple')];
  const range = weapon.range && Number(weapon.range.normal) > 0 ? weapon.range : null;
  const rangeText = range ? `(${range.normal}${Number(range.long) > 0 ? `/${range.long}` : ''})` : '';
  for (const id of Array.isArray(weapon.properties) ? weapon.properties : []) {
    const label = getPropertyLabel(id);
    parts.push(rangeText && RANGED_PROPERTIES.includes(id) ? `${label} ${rangeText}` : label);
  }
  return parts.join(', ');
}

function MasteryBadge({ itemId, mastery, isMastered }) {
  const rule = findStandardMastery(mastery);
  return (
    <span
      data-testid={`mastery-badge-${itemId}`}
      data-mastered={isMastered ? 'true' : 'false'}
      title={rule ? `${rule.name}: ${rule.description}` : getMasteryLabel(mastery)}
      className={`px-1.5 py-px rounded text-[10px] font-medium leading-tight transition-colors ${
        isMastered ? 'bg-dnd-gold/15 text-dnd-gold' : 'bg-dnd-panel/70 text-slate-400'
      }`}
    >
      {getMasteryLabel(mastery)}
    </span>
  );
}

// Equipped reads like a prepared spell card: glowing bookmark strip, ring and soft glow
// (stronger while open). Unequipped is a plain card, not dimmed.
function WeaponRow({ rowRef, item, attack, isViewing, showMastery, isMastered, onActivate, onToggleEquip }) {
  const weapon = item.weapon;
  const colorCfg = getColorConfig(item.color || item.rarity);
  const isEquipped = item.equipped !== false;
  const WeaponIcon = getWeaponIcon(weapon);

  const activate = () => onActivate(item);

  return (
    <div
      ref={rowRef}
      role="button"
      tabIndex={0}
      aria-label={`View ${item.name}`}
      data-testid={`weapon-row-${item.id}`}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      }}
      className={`group relative ${GRID_COLS} ${ROW_PADDING} rounded-lg text-xs select-none transition-all overflow-hidden bg-dnd-card hover:bg-dnd-hover cursor-pointer ${
        isViewing
          ? 'ring-1 ring-white/30 shadow-[0_0_18px_rgba(255,255,255,0.12)]'
          : isEquipped
            ? EQUIPPED_ROW
            : 'shadow-sm'
      }`}
    >
      <div
        aria-hidden="true"
        style={{ background: colorCfg.glow }}
        className="absolute inset-0 pointer-events-none rounded-lg"
      />
      <PreparedBookmarkStrip isPrepared={isEquipped} />

      {/* Attack */}
      <div data-testid="weapon-col-attack" className={FIRST_CELL}>
        <div className="flex items-center space-x-1.5 min-w-0">
          <button
            type="button"
            aria-label={isEquipped ? `Unequip ${item.name}` : `Equip ${item.name}`}
            aria-pressed={isEquipped}
            title={isEquipped ? 'Equipped' : 'Not Equipped'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleEquip(item.id);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            className={`shrink-0 rounded p-2 -m-1.5 transition-colors cursor-pointer hover:bg-white/5 ${
              isEquipped ? 'text-dnd-gold' : 'text-slate-600 hover:text-slate-400'
            }`}
          >
            <WeaponIcon size={11} />
          </button>
          <div className="min-w-0">
            <div className={`${NAME} line-clamp-2 break-words`}>
              {item.name}
            </div>
            <div className="flex flex-wrap items-center gap-1 min-w-0 mt-0.5">
              <span className="text-[11px] text-slate-400 leading-4">
                {weapon.attackType === 'ranged' ? 'Ranged Weapon' : 'Melee Weapon'}
              </span>
              {showMastery && weapon.mastery && (
                <MasteryBadge itemId={item.id} mastery={weapon.mastery} isMastered={isMastered} />
              )}
            </div>
          </div>
        </div>
      </div>

      <AttackCells attack={attack} />

      {/* Notes */}
      <div data-testid="weapon-col-notes" className={NOTES_CELL}>
        <span className="text-[11px] text-slate-400 leading-snug">{weaponNotes(weapon)}</span>
      </div>
    </div>
  );
}

function AttackCells({ attack }) {
  return (
    <>
      {/* Range */}
      <div data-testid="weapon-col-range" className={CELL}>
        <div className={VALUE}>{attack.range.primary}</div>
        {attack.range.secondary && <div className={SUB_LABEL}>{attack.range.secondary}</div>}
      </div>

      {/* Hit / DC: the roll you make, so it keeps the gold accent */}
      <div data-testid="weapon-col-hit" className={CELL} title={hitTitle(attack)}>
        {attack.saveDc !== null ? (
          <>
            <div className="text-sm font-bold text-dnd-gold leading-snug">{`DC ${attack.saveDc}`}</div>
            <div className={SUB_LABEL}>{attack.ability.toUpperCase()}</div>
          </>
        ) : (
          <>
            <div className="text-sm font-bold text-dnd-gold leading-snug">{formatToHit(attack.toHit)}</div>
            {!attack.proficient && <div className={SUB_LABEL}>Not Proficient</div>}
          </>
        )}
      </div>

      {/* Damage */}
      <div data-testid="weapon-col-damage" className={CELL} title={damageTitle(attack)}>
        <div className={`${VALUE} break-words`}>{attack.damage}</div>
        {attack.damageType && <div className={SUB_LABEL}>{getDamageTypeLabel(attack.damageType)}</div>}
        {attack.versatileDamage && (
          <div className={`${SUB_LABEL} break-words`}>{`${attack.versatileDamage} Two-Handed`}</div>
        )}
        {attack.thrownDamage && (
          <div className={`${SUB_LABEL} break-words`}>{`${attack.thrownDamage} Thrown`}</div>
        )}
        {attack.altDamage && (
          <div className={`${SUB_LABEL} break-words`}>{`${attack.altDamage.text} ${attack.altDamage.label}`}</div>
        )}
      </div>
    </>
  );
}

/**
 * What adds up to the Hit and Damage numbers, in the detail card: hover text does not exist on touch.
 */
function AttackBreakdown({ attack }) {
  if (!attack) return null;
  const lines = [
    attack.saveDc !== null
      ? ['Save DC', `8 + ${attack.ability.toUpperCase()} + Proficiency = ${attack.saveDc}`]
      : ['Hit', `${attack.toHitNote}${attack.proficient ? '' : ' (Not Proficient)'}`],
    attack.damageNote && ['Damage', attack.damageNote],
    attack.versatileNote && ['Two-Handed', attack.versatileNote],
    attack.thrownNote && ['Thrown', attack.thrownNote],
  ].filter(Boolean);
  return (
    <dl data-testid="attack-breakdown" className="pt-2 mt-2 border-t border-white/5 space-y-0.5">
      {lines.map(([label, text]) => (
        <div key={label} className="flex gap-1.5 text-[11px] leading-relaxed">
          <dt className="shrink-0 font-semibold text-slate-300">{label}:</dt>
          <dd className="text-slate-400">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

function UnarmedStrikeRow({ rowRef, attack }) {
  return (
    <div
      ref={rowRef}
      data-testid="weapon-row-unarmed"
      className={`relative ${GRID_COLS} ${ROW_PADDING} rounded-lg text-xs select-none bg-dnd-card overflow-hidden ${EQUIPPED_ROW}`}
    >
      {/* Always equipped, the way a cantrip is always prepared */}
      <PreparedBookmarkStrip isPrepared />
      <div data-testid="weapon-col-attack" className={FIRST_CELL}>
        <div className="flex items-center space-x-1.5 min-w-0">
          {/* Same size and spot as a weapon row's equip toggle, in its equipped gold */}
          <span aria-hidden="true" className="shrink-0 p-0.5">
            <HandFist size={11} className="text-dnd-gold" />
          </span>
          <div className="min-w-0">
            <div className={NAME}>Unarmed Strike</div>
            <div className={SUB_LABEL}>Melee Attack</div>
          </div>
        </div>
      </div>
      <AttackCells attack={attack} />
      <div data-testid="weapon-col-notes" className={NOTES_CELL} />
    </div>
  );
}

function WeaponDetailPanel({
  viewingItem,
  isEditing,
  editFormProps,
  onClose,
  onStartEdit,
  onToggleEquip,
  onToggleMastery,
  onDelete,
  sheet,
  attackFor,
}) {
  const isOpen = Boolean(viewingItem);
  const { shouldRender, isClosing } = useAccordionMount(isOpen, 200);

  // Keep rendering the item while the card collapses
  const cachedItemRef = useRef(viewingItem);
  if (viewingItem) cachedItemRef.current = viewingItem;
  const item = viewingItem || cachedItemRef.current;

  if (!shouldRender || !item?.weapon) return null;

  const isMastered = isWeaponItemMastered(item, sheet);
  const attack = attackFor?.(item) || null;

  return (
    <ItemDetailViewer
      viewingItem={item}
      isEditing={isOpen && isEditing}
      editFormProps={editFormProps}
      isClosing={isClosing}
      onClose={onClose}
      onStartEdit={onStartEdit}
      onDelete={onDelete}
      extraActions={
        <WeaponDetailActions
          item={item}
          onToggleEquip={onToggleEquip}
          isMastered={isMastered}
          onToggleMastery={onToggleMastery}
        />
      }
      footer={<MasteryReveal itemId={item.id} weapon={item.weapon} isMastered={isMastered} />}
    >
      <WeaponStatsLine weapon={item.weapon} />
      <AttackBreakdown attack={attack} />
    </ItemDetailViewer>
  );
}

export default function WeaponsCard({ character, onUpdateCharacter, onShowToast }) {
  const sheet = character?.sheet || {};
  const items = Array.isArray(sheet.items) ? sheet.items : [];
  const hideUnequipped = Boolean(sheet.weaponsPanel?.hideUnequipped);
  const masteryKinds = Array.isArray(sheet.weaponMastery?.kinds) ? sheet.weaponMastery.kinds : [];
  const maxOverride = sheet.weaponMastery?.maxOverride;

  const classes = getCharacterClasses(character || {});
  const rawLevel = getTotalCharacterLevel(character || {});
  const totalLevel = Number.isFinite(rawLevel) && rawLevel > 0 ? rawLevel : 1;
  const ruleset = getCharacterRuleset(character);
  const masteryMax = getMasteryMax(sheet, classes, ruleset);
  const showMastery = canMasterWeapons(sheet, classes, ruleset);

  const [isAdding, setIsAdding] = useState(false);
  const [viewingItemId, setViewingItemId] = useState(null);
  const { containerRef: rowsRef, register: registerRow } = useFlipList();
  // The Hide/Show label changes length; tween its width instead of jumping.
  const hideToggleRef = useAnimatedWidth(hideUnequipped);

  const updateSheet = (patch) => {
    onUpdateCharacter?.({ ...character, sheet: { ...sheet, ...patch } });
  };
  const updateItems = (nextItems) => updateSheet({ items: nextItems });

  const itemForm = useItemFormState({ items, onUpdateItems: updateItems, isOpen: isAdding, ruleset });
  const { editingItemId } = itemForm;
  const addFormRef = useAutoScrollOnExpand(Boolean(isAdding && !editingItemId));
  const editFormRef = useAutoScrollOnExpand(Boolean(editingItemId));

  const weaponItems = useMemo(
    () =>
      items
        .filter((item) => item?.weapon)
        .sort((a, b) => {
          const equippedDiff = Number(b.equipped !== false) - Number(a.equipped !== false);
          return equippedDiff || String(a.name).localeCompare(String(b.name));
        }),
    [items]
  );
  const ownedKinds = new Set(weaponItems.map((item) => String(weaponKindOf(item)).trim().toLowerCase()));
  const orphanKinds = masteryKinds.filter(
    (kind) => typeof kind === 'string' && kind.trim() && !ownedKinds.has(kind.trim().toLowerCase())
  );
  const visibleWeapons = hideUnequipped ? weaponItems.filter((item) => item.equipped !== false) : weaponItems;
  const viewingItem = viewingItemId ? weaponItems.find((item) => item.id === viewingItemId) || null : null;

  const closeForm = () => {
    itemForm.reset();
    setIsAdding(false);
  };

  const openAddForm = () => {
    if (isAdding) {
      closeForm();
      return;
    }
    itemForm.reset();
    itemForm.formProps.toggleWeapon(true);
    setViewingItemId(null);
    setIsAdding(true);
  };

  const toggleEquip = (itemId) => {
    updateItems(items.map((item) => (item.id === itemId && item.weapon ? { ...item, equipped: item.equipped === false } : item)));
  };

  const toggleMasteryKind = (item) => {
    // Going over the count is allowed (the pill turns red), but said out loud
    if (!isWeaponItemMastered(item, sheet) && masteryKinds.length >= masteryMax) {
      onShowToast?.(`Over your Weapon Mastery count: ${masteryKinds.length + 1} of ${masteryMax}`, 'info');
    }
    updateSheet({ weaponMastery: toggleWeaponItemMastery(sheet.weaponMastery, item) });
  };

  const removeMasteryKind = (kind) => {
    const wanted = String(kind).trim().toLowerCase();
    const nextKinds = masteryKinds.filter((k) => String(k).trim().toLowerCase() !== wanted);
    updateSheet({ weaponMastery: { kinds: nextKinds, maxOverride: maxOverride ?? null } });
  };

  const setMaxOverride = (value) => {
    // Typing the class-feature count back in returns to Auto rather than pinning it.
    const next = typeof value === 'number' && value === getAutoMasteryMaxForSheet(sheet, classes, ruleset) ? null : value;
    updateSheet({ weaponMastery: { kinds: masteryKinds, maxOverride: next } });
  };

  const handleRowActivate = (item) => {
    if (editingItemId) itemForm.reset();
    setIsAdding(false);
    setViewingItemId((prev) => (prev === item.id ? null : item.id));
  };

  const handleDelete = (itemId) => {
    if (viewingItemId === itemId) setViewingItemId(null);
    if (editingItemId === itemId) itemForm.reset();
    updateItems(items.filter((item) => item.id !== itemId));
  };

  const handleSave = (e) => {
    const result = itemForm.submit(e);
    if (!result) return;
    if (!result.isNew) setViewingItemId(result.id);
    setIsAdding(false);
  };

  const unarmed = computeUnarmedStrike(sheet, totalLevel, { classes, ruleset });
  const allHidden = hideUnequipped && weaponItems.length > 0 && visibleWeapons.length === 0;

  return (
    <AccordionSection
      title="Weapons"
      icon={Swords}
      defaultOpen={true}
      className="mb-2.5"
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          {showMastery && (
            <CountPill
              icon={Target}
              label="Mastery"
              count={masteryKinds.length}
              max={masteryMax}
              countTestId="mastery-count"
              maxLabel="Max Weapon Mastery"
              maxRange={[0, 20]}
              onChangeMax={setMaxOverride}
              isCustomMax={typeof maxOverride === 'number'}
              onResetMax={() => setMaxOverride(null)}
            />
          )}

          {/* Labelled with the action a click takes, so the look stays the same in both states */}
          <button
            ref={hideToggleRef}
            type="button"
            aria-label={hideUnequipped ? 'Show Unequipped Weapons' : 'Hide Unequipped Weapons'}
            title={hideUnequipped ? 'Show unequipped weapons' : 'Hide unequipped weapons'}
            onClick={() => updateSheet({ weaponsPanel: { ...(sheet.weaponsPanel || {}), hideUnequipped: !hideUnequipped } })}
            className="flex items-center space-x-1 rounded-lg px-2 py-0.5 text-xs bg-dnd-card btn-hover text-slate-400"
          >
            {hideUnequipped ? (
              <Eye size={11} className="text-dnd-gold" />
            ) : (
              <EyeOff size={11} className="text-dnd-gold" />
            )}
            <span className="text-[11px] font-semibold text-slate-200">
              {hideUnequipped ? 'Show Unequipped' : 'Hide Unequipped'}
            </span>
          </button>

          <button
            type="button"
            aria-label="Add Weapon"
            onClick={openAddForm}
            className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-dnd-card btn-hover text-dnd-gold text-xs"
          >
            <Plus size={11} />
            <span className="text-[11px]">Add</span>
          </button>
        </div>
      }
    >
      <div className="space-y-1.5">
        {/* Kinds mastered with no weapon left in the inventory (deleted or renamed) */}
        <Expandable open={showMastery && orphanKinds.length > 0}>
          {orphanKinds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 px-0.5">
              <span className="text-[10px] text-slate-400 font-medium">Also Mastered:</span>
              {orphanKinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-label={`Unmaster ${kind}`}
                  title={`Unmaster ${kind}`}
                  onClick={() => removeMasteryKind(kind)}
                  className="group/kind inline-flex items-center gap-1 px-1.5 py-px rounded text-[10px] font-medium leading-tight bg-dnd-gold/15 text-dnd-gold cursor-pointer"
                >
                  <span>{kind}</span>
                  <X size={9} className="opacity-60 group-hover/kind:opacity-100" />
                </button>
              ))}
            </div>
          )}
        </Expandable>

        <Expandable
          open={isAdding && !editingItemId}
          outerRef={addFormRef}
          className="-mx-0.5 -mb-0.5"
          innerClassName="p-0.5"
        >
          <ItemForm
            {...itemForm.formProps}
            canMasterWeapons={showMastery}
            editingItemId={null}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        </Expandable>

        <WeaponDetailPanel
          viewingItem={viewingItem}
          isEditing={Boolean(editingItemId) && editingItemId === viewingItemId}
          editFormProps={{
            ...itemForm.formProps,
            canMasterWeapons: showMastery,
            formRef: editFormRef,
            onSubmit: handleSave,
            onCancel: closeForm,
            onDelete: () => handleDelete(editingItemId),
          }}
          onClose={() => {
            setViewingItemId(null);
            if (editingItemId) closeForm();
          }}
          onStartEdit={(item, e) => {
            e?.stopPropagation?.();
            itemForm.startEdit(item);
          }}
          onToggleEquip={toggleEquip}
          onToggleMastery={showMastery ? toggleMasteryKind : null}
          onDelete={handleDelete}
          sheet={sheet}
          attackFor={(item) => computeWeaponAttack(item, sheet, totalLevel, { classes, ruleset })}
        />

        <div
          data-testid="weapons-column-labels"
          className={`${GRID_COLS} ${ROW_X_PADDING}`}
        >
          <span data-testid="weapon-col-attack" className={`min-w-0 pr-2.5 ${LABEL}`}>Attack</span>
          <span data-testid="weapon-col-range" className={`${LABEL_CELL} ${LABEL}`}>Range</span>
          <span data-testid="weapon-col-hit" className={`${LABEL_CELL} ${LABEL}`}>Hit / DC</span>
          <span data-testid="weapon-col-damage" className={`${LABEL_CELL} ${LABEL}`}>Damage</span>
          <span data-testid="weapon-col-notes" className={`${LABEL_CELL} hidden sm:block ${LABEL}`}>Notes</span>
        </div>

        {weaponItems.length === 0 && (
          <div className="flex items-center gap-2 px-0.5 animate-fadeIn">
            <p className="text-[10px] text-slate-500 italic">No weapons in inventory</p>
            <button
              type="button"
              aria-label="+ Add Weapon"
              onClick={openAddForm}
              className="text-[10px] text-dnd-gold hover:underline cursor-pointer"
            >
              + Add Weapon
            </button>
          </div>
        )}

        {allHidden && (
          <div className="flex items-center gap-2 px-0.5 animate-fadeIn">
            <p className="text-[10px] text-slate-500 italic">All weapons are unequipped</p>
            <button
              type="button"
              onClick={() => updateSheet({ weaponsPanel: { ...(sheet.weaponsPanel || {}), hideUnequipped: false } })}
              className="text-[10px] text-dnd-gold hover:underline cursor-pointer"
            >
              Show
            </button>
          </div>
        )}

        {/* Rows slide to their new place when equipping or renaming reorders them */}
        <div ref={rowsRef} className="relative space-y-1.5">
        {visibleWeapons.map((item) => (
          <WeaponRow
            key={item.id}
            rowRef={registerRow(item.id)}
            item={item}
            attack={computeWeaponAttack(item, sheet, totalLevel, { classes, ruleset })}
            isViewing={viewingItemId === item.id}
            showMastery={showMastery}
            isMastered={isKindMastered(weaponKindOf(item), sheet)}
            onActivate={handleRowActivate}
            onToggleEquip={toggleEquip}
          />
        ))}

        <UnarmedStrikeRow rowRef={registerRow('__unarmed')} attack={unarmed} />
        </div>
      </div>
    </AccordionSection>
  );
}
