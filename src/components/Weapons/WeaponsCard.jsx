import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Target, EyeOff, Plus, X } from 'lucide-react';
import AccordionSection from '../Common/AccordionSection';
import ItemForm from '../Items/ItemForm';
import ItemDetailViewer from '../Items/ItemDetailViewer';
import useItemFormState from '../Items/useItemFormState';
import { getColorConfig } from '../Items/itemConfig';
import { WeaponEquipButton, WeaponStatsLine, getWeaponIcon } from '../Items/WeaponDetailExtras';
import useAccordionMount from '../../hooks/useAccordionMount';
import useFlipList from '../../hooks/useFlipList';
import Expandable from '../Common/Expandable';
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
} from '../../utils/weaponAttacks';

// Shared by the column labels and every row so the columns line up. Notes drop below `sm`.
const GRID_COLS =
  'grid grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)_minmax(0,0.6fr)_minmax(0,1fr)_minmax(0,1.4fr)]';
const ROW_PADDING = 'py-2 px-3';

// Cells stretch to the row height so the dividers (Spellcasting card style) run top to bottom.
const FIRST_CELL = 'relative z-10 min-w-0 pr-2.5 flex flex-col justify-center';
const CELL = 'relative z-10 min-w-0 px-2.5 border-l border-white/5 flex flex-col justify-center';
const NOTES_CELL = 'relative z-10 min-w-0 px-2.5 border-l border-white/5 hidden sm:flex flex-col justify-center';

// Text tiers used across the app: 12px values, 10px medium sub-labels, 11px body notes.
const VALUE = 'font-semibold text-slate-200 leading-tight';
const SUB_LABEL = 'text-[10px] text-slate-400 font-medium leading-tight mt-0.5';

// Column labels share the cell spacing, with a transparent divider so text lines up.
const LABEL = 'text-[10px] text-slate-400 font-medium';
const LABEL_CELL = 'min-w-0 px-2.5 border-l border-transparent';

const RANGED_PROPERTIES = ['thrown', 'ammunition'];

const weaponKindOf = (item) => item.weapon?.kind || item.weapon?.baseItem || item.name;

const formatToHit = (value) => (value >= 0 ? `+${value}` : String(value));

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

// Hover text for the Hit / DC cell: says why the Proficiency Bonus is or isn't added.
function proficiencyTitle(attack) {
  if (attack.saveDc !== null) return undefined;
  if (attack.proficient) {
    return attack.proficiencySource ? `Proficient (${attack.proficiencySource})` : 'Proficient';
  }
  return 'Not Proficient: add this weapon or its category in Proficiencies & Training';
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

function MaxMasteryInput({ value, onChange }) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (rawVal) => {
    const parsed = parseInt(rawVal, 10);
    const valid = Number.isNaN(parsed) ? value : Math.max(0, Math.min(20, parsed));
    setDraft(String(valid));
    if (valid !== value) onChange(valid);
  };

  return (
    <input
      type="number"
      aria-label="Max Weapon Mastery"
      min="0"
      max="20"
      value={draft}
      onClick={(e) => e.stopPropagation()}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const next = e.target.value.replace(/[^0-9]/g, '');
        setDraft(next);
        const parsed = parseInt(next, 10);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 20) onChange(parsed);
      }}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === ' ') e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit(e.currentTarget.value);
          e.currentTarget.blur();
        }
      }}
      className="w-7 text-center rounded bg-dnd-panel text-dnd-gold font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-white/20 ml-1 py-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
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

function WeaponRow({ rowRef, item, attack, isViewing, isMasteryMode, showMastery, isMastered, onActivate, onToggleEquip }) {
  const weapon = item.weapon;
  const colorCfg = getColorConfig(item.color || item.rarity);
  const isEquipped = item.equipped !== false;
  const WeaponIcon = getWeaponIcon(weapon);
  const canToggleMastery = Boolean(weapon.mastery);
  const isClickable = !isMasteryMode || canToggleMastery;

  const activate = () => {
    if (isClickable) onActivate(item);
  };

  return (
    <div
      ref={rowRef}
      role="button"
      tabIndex={isClickable ? 0 : -1}
      aria-label={isMasteryMode ? `Toggle Mastery for ${item.name}` : `View ${item.name}`}
      aria-disabled={!isClickable}
      data-testid={`weapon-row-${item.id}`}
      onClick={activate}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      }}
      className={`group relative ${GRID_COLS} ${ROW_PADDING} rounded-lg text-xs select-none transition-all shadow-sm overflow-hidden ${
        isClickable ? 'cursor-pointer' : 'cursor-default'
      } ${isEquipped ? '' : 'opacity-60'} ${
        isViewing
          ? 'bg-dnd-card ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
          : 'bg-dnd-card hover:bg-dnd-hover'
      }`}
    >
      <div
        aria-hidden="true"
        style={{ background: colorCfg.glow }}
        className="absolute inset-0 pointer-events-none rounded-lg"
      />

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
            className={`shrink-0 rounded p-0.5 transition-colors cursor-pointer hover:bg-white/5 ${
              isEquipped ? 'text-dnd-gold' : 'text-slate-600 hover:text-slate-400'
            }`}
          >
            <WeaponIcon size={11} />
          </button>
          <div className="min-w-0">
            <div className={`font-semibold leading-tight line-clamp-2 break-words ${isViewing ? 'text-white' : 'text-slate-200'}`}>
              {item.name}
            </div>
            <div className="flex flex-wrap items-center gap-1 min-w-0 mt-0.5">
              <span className="text-[10px] text-slate-400 font-medium leading-tight">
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
      <div data-testid="weapon-col-hit" className={CELL} title={proficiencyTitle(attack)}>
        {attack.saveDc !== null ? (
          <>
            <div className="font-bold text-dnd-gold leading-tight">{`DC ${attack.saveDc}`}</div>
            <div className={SUB_LABEL}>{attack.ability.toUpperCase()}</div>
          </>
        ) : (
          <>
            <div className="font-bold text-dnd-gold leading-tight">{formatToHit(attack.toHit)}</div>
            {!attack.proficient && <div className={SUB_LABEL}>Not Proficient</div>}
          </>
        )}
      </div>

      {/* Damage */}
      <div data-testid="weapon-col-damage" className={CELL}>
        <div className={`${VALUE} break-words`}>{attack.damage}</div>
        {attack.damageType && <div className={SUB_LABEL}>{getDamageTypeLabel(attack.damageType)}</div>}
        {attack.versatileDamage && (
          <div className={`${SUB_LABEL} break-words`}>{`${attack.versatileDamage} Two-Handed`}</div>
        )}
      </div>
    </>
  );
}

function UnarmedStrikeRow({ rowRef, attack }) {
  return (
    <div
      ref={rowRef}
      data-testid="weapon-row-unarmed"
      className={`relative ${GRID_COLS} ${ROW_PADDING} rounded-lg text-xs select-none shadow-sm bg-dnd-card`}
    >
      <div data-testid="weapon-col-attack" className={FIRST_CELL}>
        <div className="flex items-center space-x-1.5 min-w-0">
          {/* Keeps the name aligned with rows that have an equip toggle */}
          <span aria-hidden="true" className="w-[15px] shrink-0" />
          <div className="min-w-0">
            <div className="font-semibold leading-tight text-slate-200">Unarmed Strike</div>
            <div className={SUB_LABEL}>Melee Attack</div>
          </div>
        </div>
      </div>
      <AttackCells attack={attack} />
      <div data-testid="weapon-col-notes" className={NOTES_CELL} />
    </div>
  );
}

function WeaponDetailPanel({ viewingItem, isEditing, editFormProps, onClose, onStartEdit, onToggleEquip, onDelete }) {
  const isOpen = Boolean(viewingItem);
  const { shouldRender, isClosing } = useAccordionMount(isOpen, 200);

  // Keep rendering the item while the card collapses
  const cachedItemRef = useRef(viewingItem);
  if (viewingItem) cachedItemRef.current = viewingItem;
  const item = viewingItem || cachedItemRef.current;

  if (!shouldRender || !item?.weapon) return null;

  return (
    <ItemDetailViewer
      viewingItem={item}
      isEditing={isOpen && isEditing}
      editFormProps={editFormProps}
      isClosing={isClosing}
      onClose={onClose}
      onStartEdit={onStartEdit}
      onDelete={onDelete}
      extraActions={<WeaponEquipButton item={item} onToggleEquip={onToggleEquip} />}
    >
      <WeaponStatsLine weapon={item.weapon} />
    </ItemDetailViewer>
  );
}

export default function WeaponsCard({ character, onUpdateCharacter }) {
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

  const [isMasteryMode, setIsMasteryMode] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [viewingItemId, setViewingItemId] = useState(null);
  const { containerRef: rowsRef, register: registerRow } = useFlipList();

  const updateSheet = (patch) => {
    onUpdateCharacter?.({ ...character, sheet: { ...sheet, ...patch } });
  };
  const updateItems = (nextItems) => updateSheet({ items: nextItems });

  const itemForm = useItemFormState({ items, onUpdateItems: updateItems, isOpen: isAdding });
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
    setIsMasteryMode(false);
    setIsAdding(true);
  };

  const toggleEquip = (itemId) => {
    updateItems(items.map((item) => (item.id === itemId && item.weapon ? { ...item, equipped: item.equipped === false } : item)));
  };

  const toggleMasteryKind = (item) => {
    const kind = weaponKindOf(item);
    const wanted = kind.trim().toLowerCase();
    const nextKinds = isKindMastered(kind, sheet)
      ? masteryKinds.filter((k) => String(k).trim().toLowerCase() !== wanted)
      : [...masteryKinds, kind];
    updateSheet({ weaponMastery: { kinds: nextKinds, maxOverride: maxOverride ?? null } });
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
    if (isMasteryMode) {
      toggleMasteryKind(item);
      return;
    }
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

  const unarmed = computeUnarmedStrike(sheet, totalLevel);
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
            <>
              {/* One pill; the max input sits beside the toggle button, never inside it. */}
              <div
                className={`flex items-center rounded-lg text-xs transition-colors shadow-sm ${
                  isMasteryMode
                    ? 'bg-dnd-gold text-slate-950 font-semibold shadow-sm pr-2'
                    : 'bg-dnd-card hover:bg-dnd-hover hover:ring-1 hover:ring-dnd-gold/40 text-slate-300'
                }`}
              >
                <button
                  type="button"
                  aria-label="Manage Weapon Mastery"
                  onClick={() => setIsMasteryMode((prev) => !prev)}
                  className={`flex items-center space-x-1.5 py-0.5 rounded-lg cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-dnd-gold/60 ${
                    isMasteryMode ? 'pl-2 pr-1' : 'px-2'
                  }`}
                  title={isMasteryMode ? 'Finish managing weapon mastery' : 'Click to manage weapon mastery'}
                >
                  <Target size={11} className={isMasteryMode ? 'text-slate-950' : 'text-dnd-gold'} />
                  <span className={`text-[11px] ${isMasteryMode ? 'text-slate-900 font-semibold' : 'text-slate-300'}`}>
                    Mastery:
                  </span>
                  <span
                    data-testid="mastery-count"
                    className={`text-[11px] font-bold ${
                      masteryKinds.length > masteryMax ? 'text-red-400' : isMasteryMode ? 'text-slate-950' : 'text-dnd-gold'
                    }`}
                  >
                    {masteryKinds.length} /{isMasteryMode ? '' : ` ${masteryMax}`}
                  </span>
                </button>
                {isMasteryMode && (
                  <span
                    className={`text-[11px] font-bold ${masteryKinds.length > masteryMax ? 'text-red-400' : 'text-slate-950'}`}
                  >
                    <MaxMasteryInput value={masteryMax} onChange={setMaxOverride} />
                  </span>
                )}
              </div>
              {isMasteryMode && typeof maxOverride === 'number' && (
                <button
                  type="button"
                  aria-label="Reset Mastery Max to Auto"
                  title="Use the mastery count from class features"
                  onClick={() => setMaxOverride(null)}
                  className="text-[11px] text-slate-400 hover:text-dnd-gold transition-colors cursor-pointer"
                >
                  Auto
                </button>
              )}
            </>
          )}

          <button
            type="button"
            aria-label="Hide Unequipped Weapons"
            aria-pressed={hideUnequipped}
            onClick={() => updateSheet({ weaponsPanel: { ...(sheet.weaponsPanel || {}), hideUnequipped: !hideUnequipped } })}
            className={`flex items-center space-x-1 rounded-lg px-2 py-0.5 text-xs transition-colors ${
              hideUnequipped ? 'bg-dnd-gold/15 text-dnd-gold' : 'bg-dnd-card text-slate-400 hover:text-dnd-gold'
            }`}
            title={hideUnequipped ? 'Show unequipped weapons' : 'Hide unequipped weapons'}
          >
            <EyeOff size={11} className="text-dnd-gold" />
            <span className={`text-[11px] font-semibold ${hideUnequipped ? 'text-dnd-gold' : 'text-slate-200'}`}>
              Hide Unequipped
            </span>
          </button>

          <button
            type="button"
            aria-label="Add Weapon"
            onClick={openAddForm}
            className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-dnd-card hover:bg-dnd-hover text-dnd-gold hover:text-dnd-gold-light text-xs transition-colors"
          >
            <Plus size={11} />
            <span className="text-[11px]">Add</span>
          </button>
        </div>
      }
    >
      <div className="space-y-1.5">
        <Expandable open={isMasteryMode}>
          <p className="text-[11px] text-slate-500 italic px-0.5">
            Click any weapon below to master or unmaster its kind.
          </p>
          {/* Kinds mastered with no weapon left in the inventory (deleted or renamed) */}
          {orphanKinds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 px-0.5 pt-1">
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
          viewingItem={isMasteryMode ? null : viewingItem}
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
          onDelete={handleDelete}
        />

        <div
          data-testid="weapons-column-labels"
          className={`${GRID_COLS} px-3`}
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
            attack={computeWeaponAttack(item, sheet, totalLevel)}
            isViewing={!isMasteryMode && viewingItemId === item.id}
            isMasteryMode={isMasteryMode}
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
