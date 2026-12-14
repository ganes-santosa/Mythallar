import React, { useRef, useState } from 'react';
import useAnimatedWidth from '../../hooks/useAnimatedWidth';
import { normalizeIntegerDraft } from '../../hooks/useNumericDraft';

const parseCount =(raw) => parseInt(String(raw).replace(/[^0-9]/g, ''), 10);

/**
 * The max number turned into an input. Valid values apply as you type; blur or Enter
 * finishes (clamping to the range), Escape puts the original value back.
 */
function MaxInput({ label, value, range, onChange, onDone }) {
  const [min, maxAllowed] = range;
  const startRef = useRef(value);
  const doneRef = useRef(false);
  const [draft, setDraft] = useState(value === null || value === undefined ? '' : String(value));

  const finish = (nextValue) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (nextValue !== undefined && nextValue !== value) onChange(nextValue);
    onDone();
  };

  const commit = (raw) => {
    const parsed = parseCount(raw);
    finish(Number.isNaN(parsed) ? undefined : Math.max(min, Math.min(maxAllowed, parsed)));
  };

  return (
    <input
      type="number"
      aria-label={label}
      min={min}
      max={maxAllowed}
      value={draft}
      autoFocus
      onClick={(e) => e.stopPropagation()}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        // Digits only, without leading zeros (`05` becomes `5`)
        const next = normalizeIntegerDraft(e.target.value.replace(/[^0-9]/g, ''));
        setDraft(next);
        const parsed = parseCount(next);
        if (!Number.isNaN(parsed) && parsed >= min && parsed <= maxAllowed && parsed !== value) onChange(parsed);
      }}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === ' ') e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit(e.currentTarget.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(startRef.current ?? undefined);
        }
      }}
      className="w-7 text-center rounded bg-dnd-panel text-dnd-gold font-bold text-[11px] focus:outline-none focus:ring-1 focus:ring-white/20 align-baseline py-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
}

/**
 * `Label: count / max` tracker pill (Prepared, Known, Attune, Mastery).
 *
 * The pill only reports the count. The max is the one editable part: a plain number,
 * written inline after `count / ` like ordinary text, that turns into an input in place,
 * with Auto beside it while a custom max is set.
 * `onToggle` makes the pill itself a toggle for a mode (attune mode); the max stops its
 * clicks from reaching the toggle.
 */
export default function CountPill({
  icon: Icon,
  label,
  count,
  max,
  countTestId,
  maxLabel,
  maxRange = [0, 20],
  onChangeMax,
  isCustomMax = false,
  onResetMax,
  onToggle,
  toggleLabel,
  toggleTitle,
  isActive = false,
  children,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const pillRef = useAnimatedWidth(`${isActive}-${isEditing}`);
  const isOver = typeof max === 'number' && count > max;
  const numberColor = isOver ? 'text-red-400' : isActive ? 'text-slate-950' : 'text-dnd-gold';

  let maxPart;
  if (isEditing) {
    maxPart = (
      <MaxInput label={maxLabel} value={max} range={maxRange} onChange={onChangeMax} onDone={() => setIsEditing(false)} />
    );
  } else if (onChangeMax) {
    maxPart = (
      <button
        type="button"
        aria-label={`Change ${maxLabel}`}
        title="Change max"
        onClick={(e) => {
          e.stopPropagation();
          setIsEditing(true);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={`inline align-baseline leading-[inherit] p-0 m-0 bg-transparent rounded font-bold hover:text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-dnd-gold/60 ${numberColor}`}
      >
        {max ?? '—'}
      </button>
    );
  } else {
    maxPart = <span className={`font-bold ${numberColor}`}>{max ?? '—'}</span>;
  }

  const toggleProps = onToggle
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': toggleLabel,
        'aria-pressed': isActive,
        title: toggleTitle,
        onClick: onToggle,
        onKeyDown: (e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        },
      }
    : {};

  return (
    <div className="flex items-center gap-1">
      <div
        ref={pillRef}
        data-testid="count-pill"
        {...toggleProps}
        className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg text-xs transition-colors shadow-sm ${
          isActive ? 'bg-dnd-gold text-slate-950 font-semibold' : `bg-dnd-card text-slate-300 ${onToggle ? 'btn-hover' : ''}`
        } ${onToggle ? 'cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-dnd-gold/60' : ''}`}
      >
        <Icon size={11} className={`shrink-0 ${isActive ? 'text-slate-950' : 'text-dnd-gold'}`} />
        {/* One line of text, "Label: 2 / 4", so every part shares the same baseline and spacing */}
        <span className="whitespace-nowrap text-[11px]">
          <span className={isActive ? 'text-slate-900 font-semibold' : 'text-slate-300'}>{label}:</span>{' '}
          <span data-testid={countTestId} className={`font-bold ${numberColor}`}>
            {`${count} /`}
          </span>{' '}
          {maxPart}
        </span>
        {/* Extra controls that belong to this count, e.g. a `?` hint */}
        {children && <span className="flex items-center">{children}</span>}
      </div>
      {isEditing && isCustomMax && onResetMax && (
        <button
          type="button"
          aria-label={`Reset ${maxLabel} to Auto`}
          title="Use the max from the rules"
          // Keeps focus in the max input, so it isn't closed before the click lands
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onResetMax();
            setIsEditing(false);
          }}
          className="text-[11px] text-slate-400 hover:text-dnd-gold transition-colors cursor-pointer"
        >
          Auto
        </button>
      )}
    </div>
  );
}
