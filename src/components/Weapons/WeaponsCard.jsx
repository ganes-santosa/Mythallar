import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Target, EyeOff, Plus } from 'lucide-react';
import AccordionSection from '../Common/AccordionSection';
import ItemForm from '../Items/ItemForm';
import ItemDetailViewer from '../Items/ItemDetailViewer';
import useItemFormState from '../Items/useItemFormState';
import { getColorConfig } from '../Items/itemConfig';
import { WeaponEquipButton, WeaponStatsLine, getWeaponIcon } from '../Items/WeaponDetailExtras';
import useAccordionMount from '../../hooks/useAccordionMount';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import { getCharacterClasses, getTotalCharacterLevel } from '../../utils/spellSlots';
import { findStandardMastery } from '../../utils/weaponMasteries';
import {
  canMasterWeapons,
  computeWeaponAttack,
  computeUnarmedStrike,
  getDamageTypeLabel,
  getMasteryLabel,
  getMasteryMax,
  getPropertyLabel,
  isKindMastered,
} from '../../utils/weaponAttacks';

// Shared by the column labels and every row so the columns line up.
const GRID_COLS =
  'grid grid-cols-[minmax(0,1.6fr)_0.7fr_0.6fr_0.9fr] sm:grid-cols-[minmax(0,1.6fr)_0.7fr_0.6fr_0.9fr_minmax(0,1.4fr)] gap-2';

const RANGED_PROPERTIES = ['thrown', 'ammunition'];

const weaponKindOf = (item) => item.weapon?.kind || item.weapon?.baseItem || item.name;

const formatToHit = (value) => (value >= 0 ? `+${value}` : String(value));

const titleCase = (value) => String(value || '').replace(/\b\w/g, (c) => c.toUpperCase());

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
      className={`px-1.5 rounded text-[10px] font-medium transition-colors ${
        isMastered ? 'bg-dnd-gold/15 text-dnd-gold' : 'bg-dnd-panel/70 text-slate-400'
      }`}
    >
      {getMasteryLabel(mastery)}
    </span>
  );
}

function WeaponRow({ item, attack, isViewing, isMasteryMode, showMastery, isMastered, onActivate, onToggleEquip }) {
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
      className={`group relative ${GRID_COLS} items-center py-1.5 px-2.5 rounded-lg text-xs select-none transition-all shadow-sm overflow-hidden ${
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
      <div className="relative z-10 flex items-center space-x-1.5 min-w-0">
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
          <div className={`font-semibold truncate ${isViewing ? 'text-white' : 'text-slate-200'}`}>{item.name}</div>
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-[10px] text-slate-400 truncate">
              {weapon.attackType === 'ranged' ? 'Ranged Weapon' : 'Melee Weapon'}
            </span>
            {showMastery && weapon.mastery && (
              <MasteryBadge itemId={item.id} mastery={weapon.mastery} isMastered={isMastered} />
            )}
          </div>
        </div>
      </div>

      <AttackCells attack={attack} />

      {/* Notes */}
      <div className="relative z-10 hidden sm:block min-w-0 text-[10px] text-slate-400 leading-snug">
        {weaponNotes(weapon)}
      </div>
    </div>
  );
}

function AttackCells({ attack }) {
  return (
    <>
      {/* Range */}
      <div className="relative z-10 min-w-0 leading-tight">
        <div className="text-slate-200">{attack.range.primary}</div>
        {attack.range.secondary && <div className="text-[10px] text-slate-400">{attack.range.secondary}</div>}
      </div>

      {/* Hit / DC */}
      <div className="relative z-10 min-w-0 leading-tight">
        {attack.saveDc !== null ? (
          <>
            <div className="font-bold text-dnd-gold">{`DC ${attack.saveDc}`}</div>
            <div className="text-[10px] text-slate-400">{attack.ability.toUpperCase()}</div>
          </>
        ) : (
          <div className="font-bold text-dnd-gold">{formatToHit(attack.toHit)}</div>
        )}
      </div>

      {/* Damage */}
      <div className="relative z-10 min-w-0 leading-tight">
        <div className="text-slate-200">{attack.damage}</div>
        {attack.damageType && <div className="text-[10px] text-slate-400">{getDamageTypeLabel(attack.damageType)}</div>}
        {attack.versatileDamage && (
          <div className="text-[10px] text-slate-400">{`${attack.versatileDamage} Two-Handed`}</div>
        )}
      </div>
    </>
  );
}

function UnarmedStrikeRow({ attack }) {
  return (
    <div
      data-testid="weapon-row-unarmed"
      className={`relative ${GRID_COLS} items-center py-1.5 px-2.5 rounded-lg text-xs select-none shadow-sm bg-dnd-card`}
    >
      <div className="relative z-10 flex items-center space-x-1.5 min-w-0">
        {/* Keeps the name aligned with rows that have an equip toggle */}
        <span aria-hidden="true" className="w-[15px] shrink-0" />
        <div className="min-w-0">
          <div className="font-semibold truncate text-slate-200">Unarmed Strike</div>
          <div className="text-[10px] text-slate-400 truncate">Melee Attack</div>
        </div>
      </div>
      <AttackCells attack={attack} />
      <div className="hidden sm:block" />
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

  const rule = item.weapon.mastery ? findStandardMastery(item.weapon.mastery) : null;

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
      {rule && (
        <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
          <span className="font-semibold text-slate-300">{`${rule.name}:`}</span> {rule.description}
        </p>
      )}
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
  const masteryMax = getMasteryMax(sheet, classes);
  const showMastery = canMasterWeapons(sheet, classes);

  const [isMasteryMode, setIsMasteryMode] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [viewingItemId, setViewingItemId] = useState(null);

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

  const setMaxOverride = (value) => {
    updateSheet({ weaponMastery: { kinds: masteryKinds, maxOverride: value } });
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
              <button
                type="button"
                aria-label="Manage Weapon Mastery"
                onClick={() => setIsMasteryMode((prev) => !prev)}
                className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg text-xs transition-colors shadow-sm cursor-pointer ${
                  isMasteryMode
                    ? 'bg-dnd-gold text-slate-950 font-semibold shadow-sm'
                    : 'bg-dnd-card hover:bg-dnd-hover hover:ring-1 hover:ring-dnd-gold/40 text-slate-300'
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
                  {masteryKinds.length} /{' '}
                  {isMasteryMode ? <MaxMasteryInput value={masteryMax} onChange={setMaxOverride} /> : masteryMax}
                </span>
              </button>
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
        {isMasteryMode && (
          <p className="text-[11px] text-slate-500 italic px-0.5 animate-fadeIn">
            Click any weapon below to master or unmaster its kind.
          </p>
        )}

        {isAdding && !editingItemId && (
          <ItemForm
            {...itemForm.formProps}
            canMasterWeapons={showMastery}
            formRef={addFormRef}
            editingItemId={null}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        )}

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
          className={`${GRID_COLS} px-2.5 text-[10px] text-slate-400 font-medium`}
        >
          <span>Attack</span>
          <span>Range</span>
          <span>Hit / DC</span>
          <span>Damage</span>
          <span className="hidden sm:block">Notes</span>
        </div>

        {weaponItems.length === 0 && (
          <div className="flex items-center gap-2 px-0.5">
            <p className="text-[10px] text-slate-500 italic">No weapons in inventory</p>
            <button
              type="button"
              aria-label="+ Add Weapon"
              onClick={openAddForm}
              className="text-[11px] text-dnd-gold hover:text-dnd-gold-light transition-colors cursor-pointer"
            >
              + Add Weapon
            </button>
          </div>
        )}

        {allHidden && (
          <div className="flex items-center gap-2 px-0.5">
            <p className="text-[10px] text-slate-500 italic">All weapons are unequipped</p>
            <button
              type="button"
              onClick={() => updateSheet({ weaponsPanel: { ...(sheet.weaponsPanel || {}), hideUnequipped: false } })}
              className="text-[11px] text-dnd-gold hover:text-dnd-gold-light transition-colors cursor-pointer"
            >
              Show
            </button>
          </div>
        )}

        {visibleWeapons.map((item) => (
          <WeaponRow
            key={item.id}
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

        <UnarmedStrikeRow attack={unarmed} />
      </div>
    </AccordionSection>
  );
}
