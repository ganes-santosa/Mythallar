import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import FloatingLayer, { DROPDOWN_LIST_CLASS, DROPDOWN_MAX_HEIGHT } from './FloatingLayer';
import useClickOutside from '../../hooks/useClickOutside';
import { filterFeatOptions } from '../../utils/featsCatalogue';

/**
 * Feat dropdown that turns into a search field when opened (Character Builder and Level Up).
 * Pick from the list, or type any name and press Enter for a homebrew feat.
 */
export default function FeatCombobox({
  value = '',
  onChange,
  options = [],
  buttonLabel = 'Select Feat',
  inputLabel = 'Feat',
  listLabel = 'Feat options',
  placeholderText = 'Select Feat',
  className = 'relative max-w-xs',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  const close = () => {
    setIsOpen(false);
    setQuery('');
  };
  const wrapperRef = useClickOutside(isOpen, close);
  const filtered = filterFeatOptions(options, query);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  const pick = (name) => {
    onChange?.(name);
    close();
  };

  return (
    <div ref={wrapperRef} className={className}>
      {!isOpen ? (
        <button
          type="button"
          aria-label={buttonLabel}
          onClick={() => {
            setQuery('');
            setIsOpen(true);
          }}
          className="w-full flex items-center justify-between gap-2 bg-dnd-panel rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-dnd-panel/80 transition-colors cursor-pointer shadow-sm"
        >
          <span className={`truncate font-medium ${value ? 'text-dnd-gold font-bold' : 'text-slate-300'}`}>
            {value || placeholderText}
          </span>
          <ChevronDown size={13} className="text-slate-400 shrink-0" />
        </button>
      ) : (
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            aria-label={inputLabel}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                close();
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (filtered.length > 0) pick(filtered[0].name);
                else if (query.trim()) pick(query.trim());
                else close();
              }
            }}
            placeholder={value || 'Type or select a feat...'}
            className="w-full bg-dnd-panel rounded-lg pl-2.5 pr-7 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 shadow-sm"
          />
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dnd-gold rotate-180 pointer-events-none"
          />
        </div>
      )}

      <FloatingLayer
        as="ul"
        anchorRef={wrapperRef}
        open={isOpen}
        maxHeight={DROPDOWN_MAX_HEIGHT}
        role="listbox"
        aria-label={listLabel}
        className={DROPDOWN_LIST_CLASS}
      >
        {filtered.length > 0 ? (
          filtered.map((item) => {
            const isSelected = value.trim().toLowerCase() === item.name.toLowerCase();
            const subtitle = [item.typeLine, item.source].filter(Boolean).join(' · ');
            return (
              <li
                key={`${item.name}-${item.source}`}
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(item.name);
                }}
                className={`px-2.5 py-1.5 cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  isSelected ? 'bg-dnd-hover text-dnd-gold' : 'text-slate-200 hover:bg-dnd-hover'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-100 truncate">{item.name}</div>
                  {subtitle && <div className="text-[10px] text-slate-400 truncate">{subtitle}</div>}
                </div>
                {item.trackedResource && (
                  <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-dnd-gold/15 text-dnd-gold">
                    {item.trackedResource.max} / {item.trackedResource.resetOn || 'LR'}
                  </span>
                )}
              </li>
            );
          })
        ) : (
          <li className="px-2.5 py-2 text-[11px] text-slate-400 italic">No matching feats found</li>
        )}
      </FloatingLayer>
    </div>
  );
}
