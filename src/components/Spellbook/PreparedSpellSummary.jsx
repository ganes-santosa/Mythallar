import React, { useState } from 'react';
import { BookOpen, HelpCircle } from 'lucide-react';
import { getEffectiveMaxPreparedInfo, getEffectiveMaxKnownInfo, getMaxCastableSlotLevel } from '../../utils/spellSlots';
import useClickOutside from '../../hooks/useClickOutside';
import CountPill from '../Common/CountPill';

const MAX_LIMIT = 50;

/**
 * `Prepared: x / y` / `Known: x / y` tracker pill, the same `CountPill` as Attune and Mastery:
 * only the max number is clickable to change it. A `?` beside it shows the per-class breakdown.
 */
function SpellLimitBadge({ label, count, info, customKey, character, onUpdateCharacter }) {
  const [showHint, setShowHint] = useState(false);
  const hintRef = useClickOutside(showHint, () => setShowHint(false));
  const max = Number.isFinite(info.total) ? info.total : null;

  const setMax = (value) => onUpdateCharacter?.({ ...character, [customKey]: value });

  const resetToAuto = () => {
    if (!onUpdateCharacter) return;
    const next = { ...character };
    delete next[customKey];
    onUpdateCharacter(next);
  };

  return (
    <div ref={hintRef} className="relative flex items-center gap-1">
      <CountPill
        icon={BookOpen}
        label={label}
        count={count}
        max={max}
        countTestId={`${label.toLowerCase()}-count`}
        maxLabel={`Max ${label}`}
        maxRange={[0, MAX_LIMIT]}
        onChangeMax={onUpdateCharacter ? setMax : undefined}
        isCustomMax={info.isCustom}
        onResetMax={resetToAuto}
      >
        {/* Inside the pill, so the hint clearly belongs to this count */}
        <button
          type="button"
          aria-label={`${label} spells limit breakdown`}
          title={`How the ${label.toLowerCase()} limit is worked out`}
          onClick={() => setShowHint(!showHint)}
          className="-mr-0.5 p-0.5 rounded text-slate-500 hover:text-dnd-gold transition-colors cursor-pointer"
        >
          <HelpCircle size={10} />
        </button>
      </CountPill>
      {showHint && (
        <div className="absolute right-0 max-sm:left-0 max-sm:right-auto top-6 z-30 w-56 max-w-[calc(100vw-3rem)] p-2 rounded-lg bg-dnd-card shadow-xl text-[11px] text-slate-200 ring-1 ring-white/10">
          <div className="font-semibold text-dnd-gold mb-1">{label} Limit per Class</div>
          {info.isCustom ? (
            <p className="text-amber-300">Manually set to {info.total} spells.</p>
          ) : info.breakdown.length ? (
            info.breakdown.map((item, i) => (
              <div key={i} className="flex justify-between">
                <span>{item.formula}</span>
                <span>{item.amount}</span>
              </div>
            ))
          ) : (
            <p className="text-slate-400">No {label.toLowerCase()} caster classes.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function PreparedSpellSummary({ character, catalog, onUpdateCharacter }) {
  const preparedInfo = getEffectiveMaxPreparedInfo(character);
  const knownInfo = getEffectiveMaxKnownInfo(character);
  const maxSlotLevel = getMaxCastableSlotLevel(character);

  const isLeveledActive = (spell) => {
    if (spell.copying) return false;
    const item = catalog?.[spell.id];
    if (!item) return false;
    return typeof item.level === 'number' && item.level > 0 && item.level <= maxSlotLevel;
  };

  const preparedCount = (character?.spells || []).filter((s) => s.prepared && isLeveledActive(s)).length;
  const knownCount = (character?.spells || []).filter(isLeveledActive).length;

  const showPrepared = preparedInfo.hasPreparedCaster || preparedInfo.isCustom || !knownInfo.hasKnownCaster;
  const showKnown = knownInfo.hasKnownCaster || knownInfo.isCustom;

  return (
    <>
      {showPrepared && (
        <SpellLimitBadge
          label="Prepared"
          count={preparedCount}
          info={preparedInfo}
          customKey="customMaxPrepared"
          character={character}
          onUpdateCharacter={onUpdateCharacter}
        />
      )}
      {showKnown && (
        <SpellLimitBadge
          label="Known"
          count={knownCount}
          info={knownInfo}
          customKey="customMaxKnown"
          character={character}
          onUpdateCharacter={onUpdateCharacter}
        />
      )}
    </>
  );
}
