import React from 'react';
import { Check } from 'lucide-react';
import { SKILLS_DEFINITION } from '../../utils/dndCalculations';

const SKILL_LABELS = Object.fromEntries(SKILLS_DEFINITION.map((s) => [s.key, s.label]));
export const getSkillLabel = (key) => SKILL_LABELS[key] || key;

/**
 * Checkbox chips for picking up to `max` skills (Character Builder skill proficiencies,
 * Level Up expertise). Clicking a picked chip unpicks it; extra picks past `max` are ignored,
 * except with `max` 1, where a new pick replaces the old one. `getLabel` names chips that are not skills.
 */
export default function SkillPickChips({ skills = [], picked = [], max = 1, onChange, getLabel = getSkillLabel }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((sk) => {
        const isPicked = picked.includes(sk);
        return (
          <button
            key={sk}
            type="button"
            aria-pressed={isPicked}
            onClick={() => {
              if (isPicked) onChange?.(picked.filter((s) => s !== sk));
              else if (max === 1) onChange?.([sk]);
              else if (picked.length < max) onChange?.([...picked, sk]);
            }}
            className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shadow-sm ${
              isPicked
                ? 'bg-dnd-card ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)] text-slate-100 font-bold'
                : 'bg-dnd-card/70 text-slate-300 hover:bg-dnd-card'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 transition-colors ${
                isPicked ? 'bg-dnd-gold text-slate-950' : 'bg-white/5 border border-white/20'
              }`}
            >
              {isPicked && <Check size={11} strokeWidth={3} />}
            </span>
            <span>{getLabel(sk)}</span>
          </button>
        );
      })}
    </div>
  );
}
