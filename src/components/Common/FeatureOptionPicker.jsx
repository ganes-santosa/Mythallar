import React from 'react';
import SkillPickChips from './SkillPickChips';

/**
 * Pick one option of an either/or class feature (Divine Order, Blessed Strikes).
 * `group` comes from resolveFeatureOptions: { parent, options: [{ name, description }] }.
 */
export default function FeatureOptionPicker({ group, picked = null, onPick }) {
  const shown = picked ? group.options.filter((o) => o.name === picked) : group.options;
  return (
    <div className="space-y-1.5" data-testid={`option-picker-${group.parent}`}>
      <div className="text-[11px] font-medium text-slate-300">
        Choose Your {group.parent} ({picked ? 1 : 0}/1):
      </div>
      <SkillPickChips
        skills={group.options.map((o) => o.name)}
        picked={picked ? [picked] : []}
        max={1}
        onChange={(next) => onPick?.(next[0] || null)}
      />
      <div className="space-y-1">
        {shown.map((o) => (
          <p key={o.name} className="text-[11px] leading-relaxed text-slate-400 whitespace-pre-line">
            <span className="font-semibold text-slate-300">{o.name}:</span> {o.description}
          </p>
        ))}
      </div>
    </div>
  );
}
