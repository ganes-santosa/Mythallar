import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Shield, Sword, Wrench, Languages, X, Link2 } from 'lucide-react';
import useClickOutside from '../../hooks/useClickOutside';
import SuggestionInput from '../Common/SuggestionInput';
import Expandable from '../Common/Expandable';
import useFlipList from '../../hooks/useFlipList';
import { loadItemsCatalogue } from '../../utils/itemsCatalogue';
import { buildProficiencySuggestions, filterProficiencySuggestions } from '../../utils/proficiencySuggestions';
import { getFeatWeaponProficiencies } from '../../utils/weaponProficiency';

const NO_GRANTS = [];

const hasEntry = (list, value) => {
  const wanted = String(value || '').trim().toLowerCase();
  return list.some((entry) => String(entry).trim().toLowerCase() === wanted);
};

const CATEGORIES = [
  { key: 'armor', label: 'Armor', icon: Shield, placeholder: 'e.g. Shields' },
  { key: 'weapons', label: 'Weapons', icon: Sword, placeholder: 'e.g. Simple Weapons' },
  { key: 'tools', label: 'Tools', icon: Wrench, placeholder: "e.g. Thieves' Tools" },
  { key: 'languages', label: 'Languages', icon: Languages, placeholder: 'e.g. Draconic' },
];

function ProficiencyCategoryCard({
  category: { key, label, icon: Icon, placeholder },
  items = [],
  granted = [],
  suggestions = [],
  isEditing,
  isAdding,
  onOpenAdd,
  onCloseAdd,
  onAdd,
  onRemove,
}) {
  const [newVal, setNewVal] = useState('');
  const inputRef = useRef(null);
  const cardRef = useClickOutside(isAdding, () => {
    setNewVal('');
    onCloseAdd();
  });

  const close = () => {
    setNewVal('');
    onCloseAdd();
  };

  const addValue = (value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed) return;
    if (!hasEntry(items, trimmed)) onAdd(key, trimmed);
    setNewVal('');
    inputRef.current?.focus();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    addValue(newVal);
  };

  const matches = useMemo(
    () => filterProficiencySuggestions(newVal, suggestions, [...items, ...granted.map((g) => g.entry)]),
    [newVal, suggestions, items, granted]
  );
  const isEmpty = items.length === 0 && granted.length === 0;
  const { containerRef: chipsRef, register: registerChip } = useFlipList();

  return (
    <div
      ref={cardRef}
      className="bg-dnd-card p-2.5 rounded-lg space-y-1.5 flex flex-col justify-start shadow-sm"
    >
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
          <Icon size={12} className="text-dnd-gold" />
          <span>{label}</span>
        </span>
        {isEditing && (
          <button
            type="button"
            aria-label={`Add ${key} proficiency`}
            onClick={() => {
              if (isAdding) {
                setNewVal('');
                onCloseAdd();
              } else {
                onOpenAdd(key);
              }
            }}
            className="text-[10px] text-dnd-gold hover:text-dnd-gold-light font-medium"
          >
            + Add
          </button>
        )}
      </div>

      <Expandable open={Boolean(isEditing && isAdding)} className="-mx-0.5 -mb-0.5" innerClassName="px-0.5 pb-0.5">
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex items-center space-x-1 pt-1"
        >
          <div className="flex-1 min-w-0">
            <SuggestionInput
              inputRef={inputRef}
              aria-label={`New ${label} Proficiency`}
              placeholder={placeholder}
              value={newVal}
              onChange={(e) => setNewVal(e.target.value)}
              suggestions={matches}
              onSelectSuggestion={(suggestion) => setNewVal(suggestion.name)}
              onEnter={addValue}
              onEscape={close}
              autoFocus
              className="w-full min-w-0 px-2.5 py-1 rounded-lg bg-dnd-panel/70 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20"
            />
          </div>
          <button
            type="submit"
            className="px-2 py-0.5 rounded bg-dnd-gold text-slate-950 font-bold text-[11px]"
          >
            Add
          </button>
          <button
            type="button"
            onClick={close}
            className="px-1 py-0.5 rounded text-slate-400 hover:text-white text-[11px]"
          >
            Cancel
          </button>
        </form>
      </Expandable>

      {/* Chips slide aside and fade in as entries are added or removed */}
      <div ref={chipsRef} className="relative flex flex-wrap gap-1 min-h-[22px]">
        {isEmpty && !isAdding && (
          <span className="text-[10px] text-slate-500 italic">None</span>
        )}
        {items.map((item) => (
          <span
            key={item}
            ref={registerChip(item)}
            className="group inline-flex items-center px-2 py-0.5 rounded-md bg-dnd-panel/70 text-[11px] text-slate-300"
          >
            <span>{item}</span>
            {isEditing && (
              <button
                type="button"
                aria-label={`Remove ${item} ${key.slice(0, -1)}`}
                onClick={() => onRemove(key, item)}
                className="ml-1 text-slate-500 hover:text-red-400 opacity-60 group-hover:opacity-100"
              >
                <X size={9} />
              </button>
            )}
          </span>
        ))}
        {/* Granted by a feat: shown for reference, removed by removing the feat */}
        {granted.map(({ entry, source }) => (
          <span
            key={`granted-${entry}`}
            ref={registerChip(`granted:${entry}`)}
            data-testid="granted-proficiency"
            title={`From ${source}`}
            className="inline-flex items-center px-2 py-0.5 rounded-md bg-dnd-panel/70 text-[11px] text-slate-300"
          >
            <span>{entry}</span>
            <Link2 size={9} aria-hidden="true" className="ml-1 text-dnd-gold/70" />
          </span>
        ))}
      </div>
    </div>
  );
}

export default function ProficienciesCard({
  proficiencies = {},
  feats = [],
  isEditing = false,
  onUpdateProficiencies,
}) {
  const currentProf = proficiencies || {
    armor: [],
    weapons: [],
    tools: [],
    languages: [],
  };

  const [activeCategory, setActiveCategory] = useState(null);
  const [itemsCatalogue, setItemsCatalogue] = useState([]);

  // The weapon and tool suggestions come from the item catalogue, loaded on first edit.
  useEffect(() => {
    if (!isEditing || itemsCatalogue.length > 0) return undefined;
    let cancelled = false;
    loadItemsCatalogue()
      .then((items) => {
        if (!cancelled && Array.isArray(items) && items.length > 0) setItemsCatalogue(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isEditing, itemsCatalogue.length]);

  const suggestionLists = useMemo(() => buildProficiencySuggestions(itemsCatalogue), [itemsCatalogue]);

  // Feat grants the list doesn't already cover, e.g. Improvised Weapons from Tavern Brawler.
  const grantedWeapons = useMemo(() => {
    const manual = currentProf.weapons || [];
    const seen = new Set();
    return getFeatWeaponProficiencies({ feats }).filter(({ entry }) => {
      const key = entry.toLowerCase();
      if (hasEntry(manual, entry) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [feats, currentProf.weapons]);

  const handleAdd = (catKey, value) => {
    const existing = currentProf[catKey] || [];
    onUpdateProficiencies?.({
      ...currentProf,
      [catKey]: [...existing, value],
    });
  };

  const handleRemove = (catKey, item) => {
    const existing = currentProf[catKey] || [];
    onUpdateProficiencies?.({
      ...currentProf,
      [catKey]: existing.filter((i) => i !== item),
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {CATEGORIES.map((category) => (
          <ProficiencyCategoryCard
            key={category.key}
            category={category}
            items={currentProf[category.key] || []}
            granted={category.key === 'weapons' ? grantedWeapons : NO_GRANTS}
            suggestions={suggestionLists[category.key] || []}
            isEditing={isEditing}
            isAdding={activeCategory === category.key}
            onOpenAdd={(key) => setActiveCategory(key)}
            onCloseAdd={() => setActiveCategory(null)}
            onAdd={handleAdd}
            onRemove={handleRemove}
          />
        ))}
      </div>
    </div>
  );
}
