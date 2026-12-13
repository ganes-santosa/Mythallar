import React from 'react';
import { Sword, BowArrow } from 'lucide-react';
import { getWeaponTags, getMasteryLabel } from '../../utils/weaponAttacks';

/**
 * Icon for a weapon: a bow for ranged weapons, a sword for melee ones.
 */
export function getWeaponIcon(weapon) {
  return weapon?.attackType === 'ranged' ? BowArrow : Sword;
}

/**
 * Equip toggle for an item's detail card; same shape as the Attune button,
 * borderless on-state per the zero-outlines rule.
 */
export function WeaponEquipButton({ item, onToggleEquip }) {
  const isEquipped = item.equipped !== false;
  return (
    <button
      type="button"
      aria-label={isEquipped ? `Unequip ${item.name}` : `Equip ${item.name}`}
      aria-pressed={isEquipped}
      onClick={(e) => {
        e.stopPropagation();
        onToggleEquip(item.id);
      }}
      className={`flex items-center space-x-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
        isEquipped
          ? 'bg-dnd-gold/15 text-dnd-gold'
          : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isEquipped ? 'bg-dnd-gold' : 'bg-slate-500'}`} />
      <span>{isEquipped ? 'Equipped' : 'Equip'}</span>
    </button>
  );
}

/**
 * Weapon stats as tag chips under a detail card's header; the mastery chip's tooltip holds its rules.
 */
export function WeaponStatsLine({ weapon }) {
  return (
    <div className="flex flex-wrap gap-1">
      {getWeaponTags(weapon).map((tag) => (
        <span
          key={tag.label}
          data-testid="weapon-tag"
          title={tag.title}
          className={`px-1.5 py-0.5 rounded bg-dnd-panel text-[10px] font-medium text-slate-300 ${tag.title ? 'cursor-help' : ''}`}
        >
          {tag.label}
        </span>
      ))}
    </div>
  );
}

/**
 * Sword icon marking a weapon item: gold when equipped, dim when not.
 */
export function WeaponItemIcon({ item, size = 11 }) {
  const isEquipped = item.equipped !== false;
  const Icon = getWeaponIcon(item.weapon);
  return (
    <span
      data-testid="weapon-icon"
      aria-label={isEquipped ? 'Equipped' : 'Not Equipped'}
      title={isEquipped ? 'Equipped' : 'Not Equipped'}
      className={`flex items-center justify-center shrink-0 transition-colors ${isEquipped ? 'text-dnd-gold' : 'text-slate-600'}`}
    >
      <Icon size={size} />
    </span>
  );
}

/**
 * Short stats for an inventory card, e.g. `1d8 · Vex`.
 */
export function shortWeaponStats(weapon) {
  if (!weapon) return '';
  return [weapon.damage, weapon.mastery ? getMasteryLabel(weapon.mastery) : '']
    .filter(Boolean)
    .join(' · ');
}
