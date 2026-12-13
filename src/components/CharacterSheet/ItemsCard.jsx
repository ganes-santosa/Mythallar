import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Plus,
  X,
  ChevronDown,
  Blend,
  Waypoints,
  Circle,
  Search,
  Coins,
  Trash2,
} from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import { normalizeIntegerDraft } from '../../hooks/useNumericDraft';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import useAccordionMount from '../../hooks/useAccordionMount';
import useFlipList from '../../hooks/useFlipList';
import Expandable from '../Common/Expandable';
import ItemForm from '../Items/ItemForm';
import ItemDetailViewer from '../Items/ItemDetailViewer';
import useItemFormState from '../Items/useItemFormState';
import {
  WeaponEquipButton,
  WeaponStatsLine,
  WeaponItemIcon,
  shortWeaponStats,
} from '../Items/WeaponDetailExtras';
import { Sword } from 'lucide-react';
import {
  ITEM_COLORS,
  COLOR_ORDER,
  CATEGORY_ORDER,
  ITEM_CATEGORIES,
  getCategoryConfig,
  getColorConfig,
} from '../Items/itemConfig';

// Re-exported so existing imports from ItemsCard keep working.
export {
  OctahedronIcon,
  ITEM_COLORS,
  RESOURCE_COLORS,
  COLOR_ORDER,
  CATEGORY_ORDER,
  ITEM_CATEGORIES,
  getCategoryConfig,
  getCategoryIcon,
  getColorConfig,
} from '../Items/itemConfig';
export {
  ColorDropdown,
  estimateLinesFromText,
  getLineBucket,
  SteppedTextarea,
} from '../Items/ItemForm';

// Extracted so useTwoClickConfirm hook works per-row inside .map()
function ItemChipDeleteButton({ item, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(() => {
    onDelete?.(item.id);
  });

  return (
    <button
      type="button"
      aria-label={armed ? `Click again to delete ${item.name}` : `Delete ${item.name}`}
      title={armed ? `Click again to delete ${item.name}` : `Delete ${item.name}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClick();
      }}
      className={`ml-1.5 p-0.5 rounded transition-all cursor-pointer ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-600 hover:text-red-400'
      }`}
    >
      <Trash2 size={11} />
    </button>
  );
}

export function MaxAttunementInput({ value, onChange }) {
  const [draft, setDraft] = useState(String(value ?? 3));

  useEffect(() => {
    setDraft(String(value ?? 3));
  }, [value]);

  const commit = (rawVal) => {
    const candidate = rawVal !== undefined ? rawVal : draft;
    const parsed = parseInt(candidate, 10);
    const valid = Number.isNaN(parsed) ? (value ?? 3) : Math.max(1, Math.min(20, parsed));
    setDraft(String(valid));
    onChange?.(valid);
  };

  return (
    <input
      type="number"
      aria-label="Max Attunement"
      min="1"
      max="20"
      value={draft}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const next = normalizeIntegerDraft(e.target.value);
        setDraft(next);
        if (next !== '') {
          const parsed = parseInt(next, 10);
          if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 20) {
            onChange?.(parsed);
          }
        }
      }}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commit(e.currentTarget.value);
          e.currentTarget.blur();
        }
      }}
      className="w-7 text-center rounded bg-dnd-panel text-dnd-gold font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-white/20 ml-1 py-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
}

function CategoryDetailViewer({
  viewingItem,
  groupCategory,
  editingItemId,
  editFormProps,
  onClose,
  onStartEdit,
  onToggleAttune,
  onToggleEquip,
  onDelete,
}) {
  const isMatch =
    Boolean(viewingItem) &&
    (viewingItem.category === groupCategory ||
      (viewingItem.category === 'general' && groupCategory === 'gear'));

  const isEditingThisItem = isMatch && Boolean(editingItemId) && editingItemId === viewingItem?.id;

  const { shouldRender, isClosing } = useAccordionMount(isMatch, 200);

  // Keep rendering item data while accordion is collapsing
  const cachedItemRef = useRef(viewingItem);
  if (isMatch && viewingItem) {
    cachedItemRef.current = viewingItem;
  }
  const itemToDisplay = isMatch ? viewingItem : cachedItemRef.current;

  if (!shouldRender || !itemToDisplay) return null;

  return (
    <ItemDetailViewer
      viewingItem={itemToDisplay}
      isEditing={isEditingThisItem}
      editFormProps={editFormProps}
      isClosing={isClosing}
      onClose={onClose}
      onStartEdit={onStartEdit}
      onToggleAttune={onToggleAttune}
      onDelete={onDelete}
      extraActions={
        itemToDisplay.weapon ? <WeaponEquipButton item={itemToDisplay} onToggleEquip={onToggleEquip} /> : null
      }
    >
      {itemToDisplay.weapon ? <WeaponStatsLine weapon={itemToDisplay.weapon} /> : null}
    </ItemDetailViewer>
  );
}

export const CURRENCY_KEYS = ['cp', 'sp', 'ep', 'gp', 'pp'];

export const CURRENCY_CONFIG = {
  cp: { label: 'CP', name: 'Copper Pieces', color: '#CD7F32', text: 'text-[#CD7F32]', rate: 0.01 },
  sp: { label: 'SP', name: 'Silver Pieces', color: '#C0C6D4', text: 'text-[#C0C6D4]', rate: 0.1 },
  ep: { label: 'EP', name: 'Electrum Pieces', color: '#DCCFA1', text: 'text-[#DCCFA1]', rate: 0.5 },
  gp: { label: 'GP', name: 'Gold Pieces', color: '#F4D03F', text: 'text-[#F4D03F]', rate: 1 },
  pp: { label: 'PP', name: 'Platinum Pieces', color: '#A7D8F0', text: 'text-[#A7D8F0]', rate: 10 },
};

export const CURRENCY_KEYWORDS = [
  'currency',
  'currencies',
  'coin',
  'coins',
  'money',
  'wealth',
  'copper',
  'coppers',
  'cp',
  'silver',
  'silvers',
  'sp',
  'electrum',
  'electrums',
  'ep',
  'gold',
  'golds',
  'gp',
  'platinum',
  'platinums',
  'pp',
  'piece',
  'pieces',
];

export function isCurrencySearchMatch(query) {
  if (!query) return true;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const words = q.split(/\s+/);
  return CURRENCY_KEYWORDS.some((kw) => {
    if (kw.length <= 2) {
      return q === kw || words.includes(kw);
    }
    return kw.includes(q) || q.includes(kw);
  });
}

export function calculateTotalGold(currency = {}) {
  const cp = Math.max(0, Number(currency?.cp) || 0);
  const sp = Math.max(0, Number(currency?.sp) || 0);
  const ep = Math.max(0, Number(currency?.ep) || 0);
  const gp = Math.max(0, Number(currency?.gp) || 0);
  const pp = Math.max(0, Number(currency?.pp) || 0);
  const total = pp * 10 + gp + ep * 0.5 + sp * 0.1 + cp * 0.01;
  return Math.round(total * 100) / 100;
}

export function doesCurrencyFitSingleLine(val, cardWidth) {
  const str = String(val ?? '');
  const len = str.length;
  if (!cardWidth || cardWidth <= 0) {
    return len <= 4;
  }
  // Overhead on single line:
  // 12px card padding (px-1.5) + 4px gap + 15px unit label + 4px input padding = 35px
  // In text-xs font-semibold, average digit width is ~6.7px
  const requiredWidth = 35 + len * 6.7;
  return cardWidth >= requiredWidth;
}

export function CurrencyTracker({ currency = {}, onUpdateCurrency }) {
  const safeCurrency = {
    cp: currency?.cp ?? 0,
    sp: currency?.sp ?? 0,
    ep: currency?.ep ?? 0,
    gp: currency?.gp ?? 0,
    pp: currency?.pp ?? 0,
  };

  const gridRef = useRef(null);
  const [cardWidth, setCardWidth] = useState(0);

  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        const isSm = window.innerWidth >= 640;
        const gap = isSm ? 8 : 6;
        const colW = (rect.width - 4 * gap) / 5;
        setCardWidth(colW);
      }
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  const [tempValues, setTempValues] = useState({});

  const totalGold = useMemo(() => calculateTotalGold(safeCurrency), [safeCurrency]);
  const formattedTotal = useMemo(() => {
    return totalGold.toLocaleString('en-US', {
      minimumFractionDigits: totalGold % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }, [totalGold]);

  const isStacked = useMemo(() => {
    return CURRENCY_KEYS.some((key) => {
      const val = tempValues[key] !== undefined ? tempValues[key] : safeCurrency[key];
      return !doesCurrencyFitSingleLine(val, cardWidth);
    });
  }, [tempValues, safeCurrency, cardWidth]);

  const handleChange = (key, val) => {
    const normalized = val.replace(/^0+(?=\d)/, '');
    setTempValues((prev) => ({ ...prev, [key]: normalized }));
  };

  const handleBlur = (key) => {
    if (tempValues[key] !== undefined) {
      const parsed = Math.max(0, parseInt(tempValues[key], 10) || 0);
      onUpdateCurrency?.({
        ...safeCurrency,
        [key]: parsed,
      });
      setTempValues((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  return (
    <div className="space-y-1.5" data-testid="currency-tracker">
      {/* Category Header */}
      <div className="flex items-center justify-between text-xs px-1 text-slate-400 font-medium">
        <div className="flex items-center space-x-1.5">
          <Coins size={12} className="text-dnd-gold opacity-90" />
          <span className="text-[11px] font-semibold text-slate-300 tracking-wide">
            Currency
          </span>
        </div>
        <span className="text-[11px] font-normal text-slate-400">
          Total: <span className="font-semibold text-dnd-gold">{formattedTotal} gp</span>
        </span>
      </div>

      {/* Grid of Coins - Responsively Single Line or Two-Line Configuration */}
      <div ref={gridRef} className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {CURRENCY_KEYS.map((key) => {
          const cfg = CURRENCY_CONFIG[key];
          const displayVal =
            tempValues[key] !== undefined ? tempValues[key] : safeCurrency[key];
          const valLen = String(displayVal ?? '').length;

          return (
            <label
              key={key}
              title={`${displayVal} ${cfg.label}`}
              className={`bg-dnd-card hover:bg-dnd-hover transition-colors rounded-lg text-xs shadow-sm cursor-text min-w-0 ${
                isStacked
                  ? 'py-1 px-1 flex flex-col items-center justify-center gap-0.5 min-h-[42px]'
                  : 'py-1.5 px-1.5 sm:px-2 flex flex-row items-center justify-between gap-1 h-8'
              }`}
            >
              <span
                key="unit"
                style={{ color: cfg.color }}
                className={`text-[10px] font-bold tracking-wider shrink-0 select-none ${cfg.text} ${
                  isStacked ? 'order-1 leading-none' : 'order-2'
                }`}
              >
                {cfg.label}
              </span>
              <input
                key="input"
                type="number"
                min="0"
                aria-label={`${cfg.name} (${cfg.label})`}
                value={displayVal}
                onChange={(e) => handleChange(key, e.target.value)}
                onBlur={() => handleBlur(key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className={`w-full min-w-0 text-center bg-transparent font-semibold text-slate-100 focus:outline-none focus:ring-1 focus:ring-dnd-gold/50 rounded py-0 px-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                  isStacked
                    ? `order-2 ${
                        valLen >= 9
                          ? 'text-[9px]'
                          : valLen >= 7
                          ? 'text-[10px]'
                          : valLen >= 5
                          ? 'text-[11px]'
                          : 'text-xs'
                      }`
                    : 'order-1 text-xs py-0.5'
                }`}
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export default function ItemsCard({
  items = [],
  currency,
  onUpdateCurrency,
  maxAttunement = 3,
  onUpdateMaxAttunement,
  isAttuneMode: externalIsAttuneMode,
  onToggleAttuneMode,
  isAdding: externalIsAdding,
  onSetIsAdding,
  showFilters: externalShowFilters,
  onToggleFilters,
  filters: externalFilters,
  onFilterChange,
  hideHeaderActions = false,
  canMasterWeapons = true,
  onUpdateItems,
}) {
  const [internalIsAttuneMode, setInternalIsAttuneMode] = useState(false);
  const [internalIsAdding, setInternalIsAdding] = useState(false);
  const [internalShowFilters, setInternalShowFilters] = useState(false);
  const [internalFilters, setInternalFilters] = useState({ category: 'all', color: 'all', weaponsOnly: false });

  const isAttuneMode =
    externalIsAttuneMode !== undefined ? externalIsAttuneMode : internalIsAttuneMode;
  const setIsAttuneMode = onToggleAttuneMode || setInternalIsAttuneMode;
  const isAdding = externalIsAdding !== undefined ? externalIsAdding : internalIsAdding;
  const setIsAdding = onSetIsAdding || setInternalIsAdding;

  const showFilters =
    externalShowFilters !== undefined ? externalShowFilters : internalShowFilters;
  const setShowFilters = onToggleFilters || (() => setInternalShowFilters((prev) => !prev));

  const filters = externalFilters !== undefined ? externalFilters : internalFilters;
  const setFilters = onFilterChange || setInternalFilters;

  const selectedCategory = filters.category || 'all';
  const selectedColor = filters.color || 'all';
  const weaponsOnly = Boolean(filters.weaponsOnly);
  const isFiltered = selectedCategory !== 'all' || selectedColor !== 'all' || weaponsOnly;

  // Active viewed item & edit state
  const [viewingItemId, setViewingItemId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const safeItems = Array.isArray(items) ? items : [];
  const attunedCount = safeItems.filter((i) => i.requiresAttunement && i.attuned).length;

  // New/Edit item form state (shared with the Weapons panel)
  const itemForm = useItemFormState({ items: safeItems, onUpdateItems, isOpen: Boolean(isAdding) });
  const { editingItemId } = itemForm;

  const viewingItem = useMemo(() => {
    if (!viewingItemId) return null;
    return safeItems.find((i) => i.id === viewingItemId) || null;
  }, [safeItems, viewingItemId]);

  const addFormRef = useAutoScrollOnExpand(Boolean(isAdding && !editingItemId));
  const editFormRef = useAutoScrollOnExpand(Boolean(editingItemId));
  const filtersRef = useAutoScrollOnExpand(Boolean(showFilters));
  // Chips and category headers slide when items are added, removed, filtered or move category.
  const { containerRef: inventoryRef, register: registerEntry } = useFlipList();

  const toggleAttune = (itemId) => {
    const updated = safeItems.map((item) => {
      if (item.id !== itemId) return item;
      return {
        ...item,
        attuned: !item.attuned,
      };
    });
    onUpdateItems?.(updated);
  };

  const toggleEquip = (itemId) => {
    const updated = safeItems.map((item) =>
      item.id === itemId && item.weapon ? { ...item, equipped: item.equipped === false } : item
    );
    onUpdateItems?.(updated);
  };

  const handleStartEdit = (item, e) => {
    e?.stopPropagation?.();
    itemForm.startEdit(item);
  };

  const handleCancel = () => {
    itemForm.reset();
    setIsAdding(false);
  };

  useEffect(() => {
    if (editingItemId && editingItemId !== viewingItemId) {
      handleCancel();
    }
  }, [viewingItemId, editingItemId]);

  const handleDeleteItem = (itemId, e) => {
    e?.stopPropagation?.();
    if (viewingItemId === itemId) setViewingItemId(null);
    if (editingItemId === itemId) handleCancel();
    const updated = safeItems.filter((i) => i.id !== itemId);
    onUpdateItems?.(updated);
  };

  const handleSaveItem = (e) => {
    const result = itemForm.submit(e);
    if (!result) return;
    if (!result.isNew) {
      setViewingItemId(result.id);
    }
    setIsAdding(false);
  };

  const { groupedItems, totalFilteredCount } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = safeItems.filter((item) => {
      if (weaponsOnly && !item.weapon) {
        return false;
      }
      if (selectedCategory !== 'all') {
        const itemCat = item.category === 'general' ? 'gear' : item.category;
        if (itemCat !== selectedCategory) {
          return false;
        }
      }
      if (selectedColor !== 'all') {
        const itemColor = getColorConfig(item.color || item.rarity).id;
        if (itemColor !== selectedColor) {
          return false;
        }
      }
      if (query) {
        const nameMatch = (item.name || '').toLowerCase().includes(query);
        const noteMatch = (item.note || item.description || '').toLowerCase().includes(query);
        if (!nameMatch && !noteMatch) {
          return false;
        }
      }
      return true;
    });

    const groups = [];
    CATEGORY_ORDER.forEach((catKey) => {
      const itemsInCat = filtered
        .filter((item) => {
          const cat = item.category === 'general' ? 'gear' : item.category;
          return cat === catKey;
        })
        .sort((a, b) => {
          const colorA = getColorConfig(a.color || a.rarity).id;
          const colorB = getColorConfig(b.color || b.rarity).id;
          const orderA = COLOR_ORDER[colorA] ?? 99;
          const orderB = COLOR_ORDER[colorB] ?? 99;
          if (orderA !== orderB) return orderA - orderB;
          return a.name.localeCompare(b.name);
        });

      if (itemsInCat.length > 0) {
        groups.push({
          category: catKey,
          config: getCategoryConfig(catKey),
          items: itemsInCat,
        });
      }
    });

    return {
      groupedItems: groups,
      totalFilteredCount: filtered.length,
    };
  }, [safeItems, selectedCategory, selectedColor, weaponsOnly, searchQuery]);

  const isCurrencyVisible = useMemo(() => {
    if (selectedCategory !== 'all') return false;
    if (selectedColor !== 'all') return false;
    if (weaponsOnly) return false;
    return isCurrencySearchMatch(searchQuery);
  }, [selectedCategory, selectedColor, weaponsOnly, searchQuery]);

  const totalVisibleEntries = totalFilteredCount + (isCurrencyVisible ? 1 : 0);

  return (
    <div className="space-y-2.5">
      {/* Search Bar & Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
          <input
            type="text"
            aria-label="Search inventory"
            placeholder="Search inventory..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-7 pr-7 py-1 text-xs rounded-lg bg-dnd-card text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-dnd-gold transition-colors"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Header action bar (fallback when not mounted in AccordionSection) */}
      {!hideHeaderActions && (
        <div className="flex items-center justify-end pb-1 border-b border-white/5 text-xs">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              aria-label="Manage Attunement"
              onClick={() => setIsAttuneMode(!isAttuneMode)}
              className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg text-xs transition-colors shadow-sm cursor-pointer ${
                isAttuneMode
                  ? 'bg-dnd-gold text-slate-950 font-semibold shadow-sm'
                  : 'bg-dnd-card hover:bg-dnd-hover hover:ring-1 hover:ring-dnd-gold/40 text-slate-300'
              }`}
              title={isAttuneMode ? 'Finish managing attunement' : 'Click to manage attunement slots'}
            >
              <Waypoints size={11} className={isAttuneMode ? 'text-slate-950' : 'text-dnd-gold'} />
              <span className={`text-[11px] ${isAttuneMode ? 'text-slate-900 font-semibold' : 'text-slate-300'}`}>
                Attune:
              </span>
              <span
                className={`text-[11px] font-bold ${
                  isAttuneMode
                    ? 'text-slate-950'
                    : attunedCount > maxAttunement
                    ? 'text-red-400'
                    : 'text-dnd-gold'
                }`}
              >
                {attunedCount} /{' '}
                {isAttuneMode ? (
                  <MaxAttunementInput
                    value={maxAttunement}
                    onChange={(val) => onUpdateMaxAttunement?.(val)}
                  />
                ) : (
                  maxAttunement
                )}
              </span>
            </button>

            <button
              type="button"
              aria-label="Toggle Items Filters"
              onClick={() => setShowFilters((prev) => !prev)}
              className={`relative flex items-center space-x-1 bg-dnd-card rounded-lg px-2 py-0.5 text-xs transition-colors ${
                isFiltered ? 'ring-1 ring-dnd-gold/50 text-slate-100' : 'text-slate-400 hover:text-dnd-gold'
              }`}
              title="Filter items in inventory"
            >
              <Blend size={11} className="text-dnd-gold" />
              <span className="text-[11px] font-semibold text-slate-200">Filters</span>
              <ChevronDown size={10} className={`text-slate-400 transition-transform duration-200 ${showFilters ? '' : '-rotate-90'}`} />
            </button>

            <button
              type="button"
              aria-label="Add Item"
              onClick={() => {
                if (editingItemId) handleCancel();
                setIsAdding(!isAdding);
              }}
              className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-dnd-card hover:bg-dnd-hover text-dnd-gold hover:text-dnd-gold-light text-xs transition-colors"
            >
              <Plus size={11} />
              <span className="text-[11px]">Add</span>
            </button>
          </div>
        </div>
      )}

      {/* Attunement Mode Subtle Tip */}
      <Expandable open={isAttuneMode}>
        <p className="text-[11px] text-slate-500 italic px-0.5">
          Click any attunable item chip below to attune or unattune.
        </p>
      </Expandable>

      {/* Inline Add Item Form (New items only) */}
      <Expandable
        open={Boolean(isAdding && !editingItemId)}
        outerRef={addFormRef}
        className="-mx-0.5 -mb-0.5"
        innerClassName="p-0.5"
      >
        <ItemForm
          {...itemForm.formProps}
          canMasterWeapons={canMasterWeapons}
          editingItemId={null}
          onSubmit={handleSaveItem}
          onCancel={handleCancel}
        />
      </Expandable>

      {/* Expandable Items Filter Accordion */}
      <Expandable open={Boolean(showFilters)} outerRef={filtersRef} className="-mx-0.5 -mb-0.5" innerClassName="p-0.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs py-1 px-1.5 rounded-lg bg-dnd-card shadow-sm">
          {/* Category Filters */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Filter by All categories"
              onClick={() => setFilters({ ...filters, category: 'all', weaponsOnly: false })}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                selectedCategory === 'all' && !weaponsOnly
                  ? 'bg-dnd-gold text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-dnd-panel/60'
              }`}
            >
              All
            </button>
            <button
              type="button"
              aria-label="Filter by Weapons"
              aria-pressed={weaponsOnly}
              onClick={() => setFilters({ ...filters, weaponsOnly: !weaponsOnly })}
              className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                weaponsOnly
                  ? 'bg-dnd-gold text-slate-950 font-bold shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-dnd-panel/60'
              }`}
            >
              <Sword size={10} />
              <span>Weapons</span>
            </button>
            {ITEM_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-label={`Filter by ${cat.shortLabel}`}
                  onClick={() =>
                    setFilters({ ...filters, category: isSelected ? 'all' : cat.id })
                  }
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                    isSelected
                      ? 'bg-dnd-gold text-slate-950 font-bold shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-dnd-panel/60'
                  }`}
                >
                  <Icon size={10} />
                  <span>{cat.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Color Filter Dots */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Filter by All colors"
              title="All Colors"
              onClick={() => setFilters({ ...filters, color: 'all' })}
              className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                selectedColor === 'all'
                  ? 'text-dnd-gold font-bold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              All Colors
            </button>
            {ITEM_COLORS.map((c) => {
              const isSelected = selectedColor === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={`Filter by ${c.label}`}
                  title={`Filter by ${c.label}`}
                  onClick={() =>
                    setFilters({ ...filters, color: isSelected ? 'all' : c.id })
                  }
                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                    isSelected
                      ? 'ring-2 ring-white ring-offset-1 ring-offset-dnd-card scale-110'
                      : 'opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full ${c.dot}`} />
                </button>
              );
            })}
          </div>
        </div>
      </Expandable>

      {/* Items Inventory List */}
      <div ref={inventoryRef} className="relative space-y-2.5 min-h-[22px]">
        {/* Currency Category */}
        {isCurrencyVisible && (
          <CurrencyTracker currency={currency} onUpdateCurrency={onUpdateCurrency} />
        )}

        {/* Empty state when neither items nor currency matched */}
        {totalVisibleEntries === 0 && (
          safeItems.length === 0 && !searchQuery && !isFiltered && !isAdding ? (
            <span className="text-[10px] text-slate-500 italic">No items recorded</span>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 italic">
                {searchQuery ? `No items matching "${searchQuery}"` : 'No items match current filters'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFilters({ category: 'all', color: 'all', weaponsOnly: false });
                  setSearchQuery('');
                }}
                className="text-[10px] text-dnd-gold hover:underline"
              >
                Reset
              </button>
            </div>
          )
        )}

        {/* If safeItems is empty and we're not searching, show note below Currency */}
        {isCurrencyVisible && safeItems.length === 0 && !isAdding && !searchQuery && selectedCategory === 'all' && (
          <span className="text-[10px] text-slate-500 italic block pt-1.5 border-t border-white/5">No items recorded</span>
        )}

        {groupedItems.map((group, groupIdx) => {
          const CategoryIcon = group.config.icon;

          return (
            <div
              key={group.category}
              className={`space-y-1.5 ${(isCurrencyVisible || groupIdx > 0) ? 'pt-1.5 border-t border-white/5' : ''}`}
            >
              {/* Category Header */}
              <div
                ref={registerEntry(`group:${group.category}`)}
                className="flex items-center justify-between text-xs px-1 text-slate-400 font-medium"
              >
                <div className="flex items-center space-x-1.5">
                  <CategoryIcon size={12} className="text-dnd-gold opacity-90" />
                  <span className="text-[11px] font-semibold text-slate-300 tracking-wide">
                    {group.config.label}
                  </span>
                </div>
                <span className="text-[11px] font-normal text-slate-400">
                  {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {/* Inline Item Detail Viewer or In-Place Edit Form for this category */}
              <CategoryDetailViewer
                viewingItem={viewingItem}
                groupCategory={group.category}
                editingItemId={editingItemId}
                editFormProps={{
                  ...itemForm.formProps,
                  canMasterWeapons,
                  formRef: editFormRef,
                  onSubmit: handleSaveItem,
                  onCancel: handleCancel,
                  onDelete: () => handleDeleteItem(editingItemId),
                }}
                onClose={() => {
                  setViewingItemId(null);
                  if (editingItemId) handleCancel();
                }}
                onStartEdit={handleStartEdit}
                onToggleAttune={toggleAttune}
                onToggleEquip={toggleEquip}
                onDelete={handleDeleteItem}
              />

              {/* Grid of Items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-1.5">
                {group.items.map((item) => {
                  const isAttuned = Boolean(item.attuned && item.requiresAttunement);
                  const colorCfg = getColorConfig(item.color || item.rarity);
                  const isViewing = viewingItemId === item.id;

                  return (
                    <div
                      key={item.id}
                      ref={registerEntry(item.id)}
                      role="button"
                      tabIndex={0}
                      aria-label={`View ${item.name}`}
                      data-testid={`item-chip-${item.id}`}
                      onClick={() => {
                        if (isAttuneMode) {
                          toggleAttune(item.id);
                        } else {
                          if (editingItemId) {
                            handleCancel();
                          }
                          setViewingItemId((prev) => (prev === item.id ? null : item.id));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (isAttuneMode) {
                            toggleAttune(item.id);
                          } else {
                            if (editingItemId) {
                              handleCancel();
                            }
                            setViewingItemId((prev) => (prev === item.id ? null : item.id));
                          }
                        }
                      }}
                      className={`group relative flex items-center justify-between py-1.5 px-2.5 rounded-lg text-xs select-none transition-all shadow-sm cursor-pointer overflow-hidden ${
                        isViewing
                          ? 'bg-dnd-card ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                          : isAttuned
                          ? 'bg-dnd-card hover:bg-dnd-hover'
                          : 'bg-dnd-card hover:bg-dnd-hover text-slate-300'
                      }`}
                    >
                      {/* Ease-out gradient originating from the right side and ending at the 2/3 mark */}
                      <div
                        aria-hidden="true"
                        data-testid="item-right-gradient"
                        style={{
                          background: colorCfg.glow,
                        }}
                        className="absolute inset-0 pointer-events-none rounded-lg"
                      />

                      {/* Left: Item Name */}
                      <div className="relative z-10 flex items-center space-x-1.5 min-w-0">
                        {item.weapon && <WeaponItemIcon item={item} />}
                        <span
                          className={`font-semibold truncate ${
                            isViewing ? 'text-white' : isAttuned ? 'text-slate-100' : 'text-slate-200'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>

                      {/* Right: Quantity + Compact Attunement Ring Icon + Delete */}
                      <div className="relative z-10 flex items-center space-x-1.5 shrink-0 ml-2">
                        {item.weapon && shortWeaponStats(item.weapon) && (
                          <span className="text-[10px] text-slate-400">{shortWeaponStats(item.weapon)}</span>
                        )}
                        {item.quantity > 1 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-white/10 text-slate-300">
                            x{item.quantity}
                          </span>
                        )}
                        {item.requiresAttunement && (
                          <span
                            data-testid="attunement-icon"
                            title={isAttuned ? 'Attuned' : 'Requires Attunement'}
                            aria-label={isAttuned ? 'Attuned' : 'Requires attunement'}
                            className={`flex items-center justify-center transition-colors ${
                              isAttuned
                                ? 'text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.9)]'
                                : 'text-slate-600 group-hover:text-slate-400'
                            }`}
                          >
                            <Circle
                              size={11}
                              strokeWidth={isAttuned ? 2.5 : 2}
                              className={isAttuned ? 'fill-white/20' : ''}
                            />
                          </span>
                        )}
                        <ItemChipDeleteButton item={item} onDelete={handleDeleteItem} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
