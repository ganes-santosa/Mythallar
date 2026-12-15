import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import SpellCard from './SpellCard';

// ponytail: ~24 collapsed spell cards (54px each); tune if card height changes
const HIDE_AFTER_PX = 6 * 54;
const SHOW_AFTER_PX = 3 * 54;

// Windowing (phone width only): each level's cards are cut into strips of CHUNK_SIZE. Only strips near the viewport
// render their cards; the rest hold their height with an empty block, so the Library keeps a small
// DOM (it was about 30,000 nodes with every card mounted) and the scrollbar does not move.
// ponytail: collapsed card is 54px with a 4px gap; a strip that has been on screen uses its measured height instead
const CHUNK_SIZE = 20;
const CARD_PX = 54;
const GAP_PX = 4;
const RENDER_MARGIN_PX = 800; // strips within this distance of the viewport render their cards
const INITIAL_CARDS = 40; // cards rendered before the first visibility report arrives

// Desktop keeps every card mounted: it has no swap delay to fix, and dragging the scrollbar or
// using find-in-page works best with the whole list in the page.
const PHONE_QUERY = '(max-width: 767px)';
const isPhoneWidth = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.(PHONE_QUERY)?.matches);

const estimateChunkHeight = (count) => count * CARD_PX + Math.max(0, count - 1) * GAP_PX;

function getLevelTitle(level) {
  if (level === 0) return 'Cantrips';
  const ordinals = ['th', 'st', 'nd', 'rd'];
  const v = level % 100;
  const ord = ordinals[(v - 20) % 10] || ordinals[v] || ordinals[0];
  return `${level}${ord} Level Spells`;
}

// One strip of cards, or the block that holds its place while it is away from the viewport.
const SpellChunk = React.memo(function SpellChunk({
  chunkKey,
  spells,
  isRendered,
  isLoading,
  placeholderHeight,
  spellbookSpellIds,
  notesMap,
  onSelectSpell,
  onAddToSpellbook,
  onDeleteHomebrew,
  onUpdateNote,
  expandedSpellId,
  onToggleSpell,
}) {
  if (!isRendered) {
    return (
      <div
        data-chunk={chunkKey}
        data-testid="spell-chunk-placeholder"
        data-loading={isLoading ? 'true' : 'false'}
        aria-hidden="true"
        className="spell-chunk-placeholder text-slate-500"
        style={{ height: `${placeholderHeight}px` }}
      >
        {isLoading && (
          <>
            <span className="spell-chunk-dot" style={{ '--dot-x': '-12px', '--dot-delay': '0ms' }} />
            <span className="spell-chunk-dot" style={{ '--dot-x': '0px', '--dot-delay': '150ms' }} />
            <span className="spell-chunk-dot" style={{ '--dot-x': '12px', '--dot-delay': '300ms' }} />
          </>
        )}
      </div>
    );
  }
  return (
    <div data-chunk={chunkKey} data-rendered="true" className="space-y-1">
      {spells.map((spell) => (
        <SpellCard
          key={spell.id}
          spell={spell}
          onSelect={onSelectSpell}
          onAddToSpellbook={onAddToSpellbook}
          onDeleteHomebrew={onDeleteHomebrew}
          onUpdateNote={onUpdateNote}
          note={notesMap[spell.id] || ''}
          isInSpellbook={spellbookSpellIds.has(spell.id)}
          isExpanded={expandedSpellId === spell.id}
          onToggleExpand={onToggleSpell}
        />
      ))}
    </div>
  );
});

const CatalogLevelGroup = React.memo(function CatalogLevelGroup({
  level,
  spells,
  chunks,
  renderedMask,
  loadingMask,
  heights,
  isOpen,
  onToggle,
  spellbookSpellIds,
  notesMap = {},
  onSelectSpell,
  onAddToSpellbook,
  onDeleteHomebrew,
  onUpdateNote,
  expandedSpellId,
  onToggleSpell,
}) {
  if (!spells || spells.length === 0) return null;

  return (
    <div className={`transition-all duration-200 last:mb-0 ${isOpen ? 'mb-3' : 'mb-1'}`}>
      {/* Level Divider / Accordion Trigger */}
      <button
        type="button"
        onClick={() => onToggle(level)}
        aria-label={isOpen ? `Collapse ${getLevelTitle(level)}` : `Expand ${getLevelTitle(level)}`}
        aria-expanded={isOpen}
        title={isOpen ? `Click to collapse ${getLevelTitle(level).toLowerCase()}` : `Click to expand ${getLevelTitle(level).toLowerCase()}`}
        className="flex items-center justify-between w-full py-1 px-2.5 text-xs font-semibold text-slate-300 hover:text-dnd-gold-light bg-dnd-panel/60 rounded transition-colors group"
      >
        <div className="flex items-center space-x-1.5">
          <ChevronDown
            size={13}
            className={`text-slate-400 group-hover:text-slate-200 transition-transform duration-200 ${
              isOpen ? '' : '-rotate-90'
            }`}
          />
          <span>{getLevelTitle(level)}</span>
        </div>
        <span className="text-[11px] text-slate-400 font-normal">
          {spells.length} {spells.length === 1 ? 'spell' : 'spells'}
        </span>
      </button>

      {/* Spells in this level, sorted alphabetically */}
      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${
          isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
        data-testid={`level-content-${level}`}
      >
        <div className="overflow-hidden -mx-1 px-1 -mb-1 pb-1">
          <div className="space-y-1 pt-1.5">
            {chunks.map((chunk, i) => (
              <SpellChunk
                key={chunk.key}
                chunkKey={chunk.key}
                spells={chunk.spells}
                isRendered={renderedMask[i] === '1'}
                isLoading={loadingMask[i] === '1'}
                placeholderHeight={heights[i]}
                spellbookSpellIds={spellbookSpellIds}
                notesMap={notesMap}
                onSelectSpell={onSelectSpell}
                onAddToSpellbook={onAddToSpellbook}
                onDeleteHomebrew={onDeleteHomebrew}
                onUpdateNote={onUpdateNote}
                expandedSpellId={chunk.ids.has(expandedSpellId) ? expandedSpellId : null}
                onToggleSpell={onToggleSpell}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

export default React.memo(function SpellList({
  spells,
  spellbookSpellIds = new Set(),
  notesMap = {},
  onSelectSpell,
  onAddToSpellbook,
  onDeleteHomebrew,
  onUpdateNote,
  onScrollDirection,
}) {
  // ponytail: reports 'up'/'down' (or 'top') after a 8px threshold; no debounce, upgrade if scroll events get heavy
  const lastTopRef = React.useRef(0);
  const peakRef = React.useRef(0); // scrollTop of the last downward scroll; show threshold counts up from here
  const anchorRef = React.useRef(0); // scrollTop where the last upward scroll ended; hide threshold counts from here
  const handleScroll = useCallback((e) => {
    if (!onScrollDirection) return;
    const top = e.currentTarget.scrollTop;
    const delta = top - lastTopRef.current;
    if (top <= 4) { anchorRef.current = 0; onScrollDirection('top'); }
    else if (delta > 8) { peakRef.current = top; if (top - anchorRef.current > HIDE_AFTER_PX) onScrollDirection('down'); }
    else if (delta < -8) { if (peakRef.current - top > SHOW_AFTER_PX) { anchorRef.current = top; onScrollDirection('up'); } }
    else return;
    lastTopRef.current = top;
  }, [onScrollDirection]);

  // Group spells by level (0-9) and sort alphabetically within each level
  const groupedSpells = useMemo(() => {
    const groups = {};
    for (let i = 0; i <= 9; i++) {
      groups[i] = [];
    }

    for (const spell of spells) {
      const lvl = typeof spell.level === 'number' ? spell.level : 0;
      if (!groups[lvl]) groups[lvl] = [];
      groups[lvl].push(spell);
    }

    for (const lvl of Object.keys(groups)) {
      groups[lvl].sort((a, b) => a.name.localeCompare(b.name));
    }

    return groups;
  }, [spells]);

  const [collapsedLevels, setCollapsedLevels] = useState({});
  const [expandedSpellId, setExpandedSpellId] = useState(null);

  const handleToggleSpell = useCallback((id) => {
    setExpandedSpellId((current) => (current === id ? null : id));
  }, []);

  const handleToggleLevel = useCallback((lvl) => {
    setCollapsedLevels((prev) => ({ ...prev, [lvl]: !prev[lvl] }));
  }, []);

  const activeLevels = useMemo(() => {
    return Object.keys(groupedSpells)
      .map(Number)
      .filter((lvl) => groupedSpells[lvl].length > 0)
      .sort((a, b) => a - b);
  }, [groupedSpells]);

  // --- Windowing ---
  const scrollRef = useRef(null);
  const [isPhone, setIsPhone] = useState(isPhoneWidth);
  useEffect(() => {
    const media = typeof window !== 'undefined' ? window.matchMedia?.(PHONE_QUERY) : null;
    if (!media?.addEventListener) return undefined;
    const onChange = () => setIsPhone(Boolean(media.matches));
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  const canWindow = isPhone && typeof IntersectionObserver !== 'undefined';
  // chunk key -> true (near the viewport) or false, as last reported by the observer
  const [nearMap, setNearMap] = useState(() => new Map());
  // chunk key -> height it had while its cards were rendered
  const measuredRef = useRef(new Map());
  const expandedRef = useRef(expandedSpellId);
  expandedRef.current = expandedSpellId;

  const chunksByLevel = useMemo(() => {
    // A new result set has different cards in each strip, so old measurements no longer apply.
    measuredRef.current = new Map();
    const out = {};
    for (const lvl of activeLevels) {
      const list = groupedSpells[lvl];
      const chunks = [];
      for (let i = 0; i < list.length; i += CHUNK_SIZE) {
        const slice = list.slice(i, i + CHUNK_SIZE);
        chunks.push({ key: `${lvl}:${i / CHUNK_SIZE}`, spells: slice, ids: new Set(slice.map((s) => s.id)) });
      }
      out[lvl] = chunks;
    }
    return out;
  }, [activeLevels, groupedSpells]);

  // Which strips render, in list order. Before the observer has reported on a strip, the first
  // INITIAL_CARDS cards render so the list never opens on an empty screen.
  const layout = useMemo(() => {
    const flat = [];
    let cardsBefore = 0;
    for (const lvl of activeLevels) {
      for (const chunk of chunksByLevel[lvl]) {
        const reported = nearMap.get(chunk.key);
        const rendered =
          !canWindow ||
          chunk.ids.has(expandedSpellId) ||
          (reported === undefined ? !collapsedLevels[lvl] && cardsBefore < INITIAL_CARDS : reported);
        flat.push({ lvl, chunk, rendered });
        if (!collapsedLevels[lvl]) cardsBefore += chunk.spells.length;
      }
    }
    const byLevel = {};
    flat.forEach((entry, i) => {
      const level = (byLevel[entry.lvl] ||= { renderedMask: '', loadingMask: '', heights: [] });
      // Only a strip next to rendered cards can scroll into view before it renders, so only it animates.
      const loading = !entry.rendered && Boolean(flat[i - 1]?.rendered || flat[i + 1]?.rendered);
      level.renderedMask += entry.rendered ? '1' : '0';
      level.loadingMask += loading ? '1' : '0';
      level.heights.push(measuredRef.current.get(entry.chunk.key) ?? estimateChunkHeight(entry.chunk.spells.length));
    });
    return byLevel;
  }, [activeLevels, chunksByLevel, nearMap, expandedSpellId, collapsedLevels, canWindow]);

  const chunkKeys = useMemo(
    () => activeLevels.flatMap((lvl) => chunksByLevel[lvl].map((c) => c.key)).join(','),
    [activeLevels, chunksByLevel]
  );

  useEffect(() => {
    const root = scrollRef.current;
    if (!canWindow || !root) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        setNearMap((prev) => {
          let next = prev;
          for (const entry of entries) {
            const key = entry.target?.dataset?.chunk;
            if (!key) continue;
            // The whole list is hidden (another mobile tab is showing): keep what is rendered, so
            // coming back shows the cards at once instead of rendering them again.
            if (entry.rootBounds && entry.rootBounds.width === 0 && entry.rootBounds.height === 0) continue;
            const height = entry.boundingClientRect?.height;
            // Remember the real height of a rendered strip (not while a card in it is expanded).
            if (
              entry.target.dataset.rendered === 'true' &&
              height > 0 &&
              !entry.target.querySelector?.('[aria-expanded="true"]')
            ) {
              measuredRef.current.set(key, Math.round(height));
            }
            if (prev.get(key) !== entry.isIntersecting) {
              if (next === prev) next = new Map(prev);
              next.set(key, entry.isIntersecting);
            }
          }
          return next;
        });
      },
      { root, rootMargin: `${RENDER_MARGIN_PX}px 0px` }
    );
    root.querySelectorAll('[data-chunk]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [canWindow, chunkKeys]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex justify-between items-center py-1 text-xs text-slate-400 font-medium md:pl-5">
        <span>Showing {spells.length} spells</span>
      </div>

      <div ref={scrollRef} data-testid="spell-list-scroll" onScroll={handleScroll} className="flex-1 min-h-0 overflow-y-auto custom-scroll [scrollbar-gutter:stable] md:pl-5 pr-1.5 max-md:px-1 max-md:pb-6 max-md:[scrollbar-gutter:auto] max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden space-y-1">
        {spells.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center text-slate-500">
            <p className="text-sm">No spells match your search or filter.</p>
            <p className="text-xs text-slate-600 mt-1">Try resetting filters.</p>
          </div>
        ) : (
          activeLevels.map((lvl) => (
            <CatalogLevelGroup
              key={lvl}
              level={lvl}
              spells={groupedSpells[lvl]}
              chunks={chunksByLevel[lvl]}
              renderedMask={layout[lvl].renderedMask}
              loadingMask={layout[lvl].loadingMask}
              heights={layout[lvl].heights}
              isOpen={!collapsedLevels[lvl]}
              onToggle={handleToggleLevel}
              spellbookSpellIds={spellbookSpellIds}
              notesMap={notesMap}
              onSelectSpell={onSelectSpell}
              onAddToSpellbook={onAddToSpellbook}
              onDeleteHomebrew={onDeleteHomebrew}
              onUpdateNote={onUpdateNote}
              expandedSpellId={expandedSpellId}
              onToggleSpell={handleToggleSpell}
            />
          ))
        )}
      </div>
    </div>
  );
});








