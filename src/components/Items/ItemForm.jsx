import React, { useRef } from 'react';
import { X, ChevronDown, Trash2 } from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import { normalizeIntegerDraft } from '../../hooks/useNumericDraft';
import SuggestionInput from '../Common/SuggestionInput';
import FloatingLayer, { DROPDOWN_SURFACE_CLASS } from '../Common/FloatingLayer';
import { ITEM_COLORS, getColorConfig } from './itemConfig';
import WeaponFields from './WeaponFields';
import Expandable from '../Common/Expandable';

export function ColorDropdown({
  color,
  setColor,
  isOpen,
  setIsOpen,
  dropdownRef,
  colors = ITEM_COLORS,
  align = 'right',
  className = '',
}) {
  const selectedConfig = colors.find((c) => c.id === color) || getColorConfig(color);
  const isNone = selectedConfig.id === 'none';
  const gridClass = colors.length > 6 ? 'grid-cols-4 w-[110px]' : 'grid-cols-3 w-[84px]';
  const buttonRef = useRef(null);

  return (
    <div className={`w-11 shrink-0 relative ${className}`} ref={dropdownRef}>
      <label className="block text-[10px] text-slate-400 mb-0.5 text-center">
        Color
      </label>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Select color tag"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-1 py-1 rounded bg-dnd-panel text-slate-200 text-xs flex items-center justify-center gap-1 hover:bg-dnd-panel/90 focus:outline-none focus:ring-1 focus:ring-white/20 transition-colors h-[26px]"
      >
        {isNone ? (
          <span className="w-3.5 h-3.5 rounded-full border border-slate-500/80 bg-transparent flex items-center justify-center relative overflow-hidden shadow-sm shrink-0">
            <span className="w-full h-[1.5px] bg-red-400/80 -rotate-45 block" />
          </span>
        ) : (
          <span className={`w-3.5 h-3.5 rounded-full ${selectedConfig.dot} shadow-sm shrink-0`} />
        )}
        <ChevronDown size={10} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <FloatingLayer
        anchorRef={buttonRef}
        open={isOpen}
        align={align === 'left' ? 'left' : 'right'}
        gap={6}
        className={`p-1.5 ${DROPDOWN_SURFACE_CLASS} grid ${gridClass} gap-1.5`}
      >
          {colors.map((c) => {
            const isSelected = color === c.id || (!color && c.id === 'none');
            const isSwatchNone = c.id === 'none';
            return (
              <button
                key={c.id}
                type="button"
                aria-label={`Select ${c.id}`}
                title={c.label}
                onClick={() => {
                  setColor(c.id);
                  setIsOpen(false);
                }}
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                  isSelected
                    ? 'ring-2 ring-white scale-110 shadow-sm'
                    : 'opacity-70 hover:opacity-100 hover:scale-105'
                }`}
              >
                {isSwatchNone ? (
                  <span className="w-3.5 h-3.5 rounded-full border border-slate-500/80 bg-transparent flex items-center justify-center relative overflow-hidden">
                    <span className="w-full h-[1.5px] bg-red-400/80 -rotate-45 block" />
                  </span>
                ) : (
                  <span className={`w-3.5 h-3.5 rounded-full ${c.dot}`} />
                )}
              </button>
            );
          })}
      </FloatingLayer>
    </div>
  );
}

// Discrete buckets 4, 8, 12, 16 lines for stepped height transitions
export function estimateLinesFromText(text) {
  if (!text || typeof text !== 'string' || !text.trim()) return 1;
  const rawLines = text.split('\n');
  let totalLines = 0;
  for (const line of rawLines) {
    // Desktop layout fits ~95-100 chars per line for text-xs leading-relaxed
    const wrapped = Math.max(1, Math.ceil(line.length / 98));
    totalLines += wrapped;
  }
  return totalLines;
}

export function getLineBucket(input) {
  const lineCount = typeof input === 'number' ? input : estimateLinesFromText(input);
  if (lineCount <= 4) return 4;
  if (lineCount <= 8) return 8;
  if (lineCount <= 12) return 12;
  return 16;
}

export function SteppedTextarea({ bucket, value, onChange, onScroll, className = '', style = {}, ...props }) {
  const textareaRef = useRef(null);
  const lineCount = estimateLinesFromText(value);
  const canScroll = lineCount > 16;

  // Lock internal scrollTop to 0 while <= 16 lines so browser caret auto-scroll
  // never shifts existing lines up before the CSS height transition catches up.
  React.useLayoutEffect(() => {
    if (!canScroll && textareaRef.current && textareaRef.current.scrollTop !== 0) {
      textareaRef.current.scrollTop = 0;
    }
  }, [value, bucket, canScroll]);

  return (
    <textarea
      ref={textareaRef}
      rows={bucket}
      value={value}
      onChange={(e) => {
        if (estimateLinesFromText(e.target.value) <= 16 && e.target.scrollTop !== 0) {
          e.target.scrollTop = 0;
        }
        onChange?.(e);
      }}
      onScroll={(e) => {
        if (!canScroll && e.currentTarget.scrollTop !== 0) {
          e.currentTarget.scrollTop = 0;
        }
        onScroll?.(e);
      }}
      style={{
        height: `${bucket * 19.5 + 12}px`,
        minHeight: `${bucket * 19.5 + 12}px`,
        maxHeight: `${Math.max(bucket, 16) * 19.5 + 12}px`,
        ...style,
      }}
      className={`w-full px-2 py-1.5 rounded bg-dnd-panel text-slate-200 text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-white/20 transition-[height,min-height] duration-300 ease-in-out resize-y ${
        canScroll ? 'overflow-y-auto custom-scroll' : 'overflow-y-hidden'
      } ${className}`}
      {...props}
    />
  );
}

function ItemFormDeleteButton({ itemName, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${itemName}` : `Delete ${itemName}`}
      title={armed ? `Click again to delete ${itemName}` : `Delete ${itemName}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`px-2 py-1 rounded text-xs transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-400 hover:text-red-400 bg-dnd-panel/70'
      }`}
    >
      <Trash2 size={12} className="inline mr-1" />
      <span>Delete</span>
    </button>
  );
}

export default function ItemForm({
  formRef,
  editingItemId,
  name,
  setName,
  nameError,
  setNameError,
  quantity,
  setQuantity,
  color,
  setColor,
  isColorMenuOpen,
  setIsColorMenuOpen,
  colorDropdownRef,
  category,
  setCategory,
  note,
  setNote,
  editBucket,
  requiresAttunement,
  setRequiresAttunement,
  suggestions = [],
  onSelectSuggestion,
  weapon = null,
  updateWeapon,
  toggleWeapon,
  canMasterWeapons = true,
  weaponCatalogue = [],
  pickBaseWeapon,
  requiresBaseWeapon = false,
  weaponBaseError = false,
  onSubmit,
  onCancel,
  onDelete,
}) {
  const idPrefix = editingItemId ? `itm-${editingItemId}` : 'itm';
  return (
    <form
      ref={formRef}
      noValidate
      data-testid={editingItemId ? 'item-edit-form' : 'item-add-form'}
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'submit') {
          e.preventDefault();
          e.target.blur();
        }
      }}
      className="p-2.5 rounded-lg bg-dnd-card space-y-2 text-xs shadow-sm ring-1 ring-dnd-gold/30 animate-fadeIn"
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-dnd-gold text-[11px]">
          {editingItemId ? 'Edit Item' : 'Add New Item'}
        </span>
        <button
          type="button"
          aria-label="Cancel"
          onClick={onCancel}
          className="text-slate-400 hover:text-white"
        >
          <X size={13} />
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2">
        {/* Item Name */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <label htmlFor={editingItemId ? `itm-name-${editingItemId}` : 'itm-name'} className="block text-[10px] text-slate-400">
              Item Name
            </label>
            {nameError && (
              <span className="text-[9px] text-red-400 font-semibold">Name required</span>
            )}
          </div>
          <SuggestionInput
            id={editingItemId ? `itm-name-${editingItemId}` : 'itm-name'}
            aria-label="Item Name"
            placeholder={weapon ? 'e.g. Sword of Answering' : 'e.g. Ring of Spell Storing'}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(false);
            }}
            suggestions={suggestions}
            onSelectSuggestion={onSelectSuggestion}
            className={`w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none transition-colors ${
              nameError
                ? 'border border-red-500/60 ring-1 ring-red-500/40'
                : 'focus:ring-1 focus:ring-white/20'
            }`}
          />
        </div>

        {/* Quantity */}
        <div className="w-14 shrink-0">
          <label htmlFor={editingItemId ? `itm-qty-${editingItemId}` : 'itm-qty'} className="block text-[10px] text-slate-400 mb-0.5 text-center">
            Qty
          </label>
          <input
            id={editingItemId ? `itm-qty-${editingItemId}` : 'itm-qty'}
            aria-label="Quantity"
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(normalizeIntegerDraft(e.target.value))}
            className="w-full px-1.5 py-1 rounded bg-dnd-panel text-slate-200 text-xs text-center focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>

        {/* Color Tag Dropdown */}
        <ColorDropdown
          color={color}
          setColor={setColor}
          isOpen={isColorMenuOpen}
          setIsOpen={setIsColorMenuOpen}
          dropdownRef={colorDropdownRef}
        />

        {/* Category */}
        <div className="w-40 shrink-0">
          <label htmlFor={editingItemId ? `itm-cat-${editingItemId}` : 'itm-cat'} className="block text-[10px] text-slate-400 mb-0.5">
            Category
          </label>
          <select
            id={editingItemId ? `itm-cat-${editingItemId}` : 'itm-cat'}
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]"
          >
            <option value="gear">Gear & Equipment</option>
            <option value="magic">Magic Item</option>
            <option value="consumable">Consumables</option>
            <option value="scroll">Spell Scrolls</option>
            <option value="component">Spell Components</option>
            <option value="other">Other</option>
          </select>
        </div>

        {/* Weapon: the item itself gains weapon stats */}
        {toggleWeapon && (
          <label className="shrink-0 sm:self-end flex items-center space-x-2 h-[26px] text-slate-300 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(weapon)}
              onChange={(e) => toggleWeapon(e.target.checked)}
              className="rounded bg-dnd-panel text-dnd-gold focus:ring-0"
            />
            <span>Weapon</span>
          </label>
        )}
      </div>

      {/* Weapon stats: more fields of the same item, shown while it is a weapon.
          The -m/p pair keeps focus rings visible inside the clipped, animating box. */}
      <Expandable open={Boolean(weapon)} className="-mx-0.5 -mb-0.5" innerClassName="px-0.5 pb-0.5">
        {weapon && (
          <WeaponFields
            key={editingItemId || 'new'}
            idPrefix={idPrefix}
            weapon={weapon}
            updateWeapon={updateWeapon}
            weaponCatalogue={weaponCatalogue}
            pickBaseWeapon={pickBaseWeapon}
            requiresBaseWeapon={requiresBaseWeapon}
            weaponBaseError={weaponBaseError}
            canMasterWeapons={canMasterWeapons}
          />
        )}
      </Expandable>

      {/* Description / Notes */}
      <div className={weapon ? 'pt-2 border-t border-white/5' : ''}>
        <label htmlFor={editingItemId ? `itm-note-${editingItemId}` : 'itm-note'} className="block text-[10px] text-slate-400 mb-0.5">
          Description / Notes
        </label>
        <SteppedTextarea
          id={editingItemId ? `itm-note-${editingItemId}` : 'itm-note'}
          aria-label="Item Description"
          bucket={editBucket}
          placeholder="Effects, charges, properties, or details..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <label className="flex items-center space-x-2 text-slate-300 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              aria-label="Requires Attunement"
              checked={requiresAttunement}
              onChange={(e) => setRequiresAttunement(e.target.checked)}
              className="rounded bg-dnd-panel text-dnd-gold focus:ring-0"
            />
            <span>Requires Attunement</span>
          </label>
        </div>

        <div className="flex items-center space-x-2">
          {editingItemId && onDelete && (
            <ItemFormDeleteButton itemName={name} onDelete={onDelete} />
          )}
          <button
            type="button"
            onClick={onCancel}
            className="px-2.5 py-1 rounded bg-dnd-panel text-slate-300 text-xs hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-3 py-1 rounded bg-dnd-gold text-slate-950 font-bold hover:bg-dnd-gold-light text-xs"
          >
            {editingItemId ? 'Update Item' : 'Save Item'}
          </button>
        </div>
      </div>
    </form>
  );
}
