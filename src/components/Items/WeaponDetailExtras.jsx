import React, { createContext, useContext } from 'react';
import { Sword, BowArrow, ShieldCheck, Target, Waypoints } from 'lucide-react';
import { getWeaponTags, getMasteryLabel } from '../../utils/weaponAttacks';
import { findStandardMastery } from '../../utils/weaponMasteries';
import Expandable from '../Common/Expandable';
import useAnimatedWidth from '../../hooks/useAnimatedWidth';

/**
 * Icon for a weapon: a bow for ranged weapons, a sword for melee ones.
 */
export function getWeaponIcon(weapon) {
  return weapon?.attackType === 'ranged' ? BowArrow : Sword;
}

/**
 * Inside this provider a DetailToggleButton renders as a plain, non-interactive box holding its
 * widest label. The item detail card stacks that copy, hidden, under the real buttons, so the group
 * always takes the width of its on states and toggling one cannot change where the row wraps.
 */
export const ToggleSizerContext = createContext(false);

/**
 * An on/off button for a detail card, styled like the spell card's Prepare / Prepared button.
 * `widestLabel` is the longer of its two labels (the on state).
 */
export function DetailToggleButton({ isOn, icon: Icon, label, widestLabel = label, ariaLabel, title, onToggle }) {
  const isSizer = useContext(ToggleSizerContext);
  const widthRef = useAnimatedWidth(isOn);
  if (isSizer) {
    return (
      <span className="flex items-center px-2 py-1 text-xs font-semibold">
        <Icon size={12} className="shrink-0 mr-1" />
        <span>{widestLabel}</span>
      </span>
    );
  }
  return (
    <button
      ref={widthRef}
      type="button"
      aria-label={ariaLabel}
      aria-pressed={isOn}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`flex items-center px-2 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
        isOn
          ? 'bg-white/10 text-white shadow-[0_0_8px_rgba(255,255,255,0.12)] ring-1 ring-white/20'
          : 'bg-dnd-panel hover:bg-white/10 text-slate-300 hover:text-white'
      }`}
    >
      <Icon size={12} className="shrink-0 mr-1" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Attune toggle for an item's detail card, in the same style as Equip and Master.
 * Same icon as the Attune count pill.
 */
export function ItemAttuneButton({ item, isAttuned, onToggleAttune }) {
  return (
    <DetailToggleButton
      isOn={isAttuned}
      icon={Waypoints}
      label={isAttuned ? 'Attuned' : 'Attune'}
      widestLabel="Attuned"
      ariaLabel={isAttuned ? `Unattune ${item.name}` : `Attune ${item.name}`}
      title={isAttuned ? 'Click to end attunement' : 'Click to attune'}
      onToggle={() => onToggleAttune(item.id)}
    />
  );
}

/**
 * Equip toggle for an item's detail card. A "check" icon like Prepare's BookCheck,
 * since the header already shows the weapon's own icon.
 */
export function WeaponEquipButton({ item, onToggleEquip }) {
  const isEquipped = item.equipped !== false;
  return (
    <DetailToggleButton
      isOn={isEquipped}
      icon={ShieldCheck}
      label={isEquipped ? 'Equipped' : 'Equip'}
      widestLabel="Equipped"
      ariaLabel={isEquipped ? `Unequip ${item.name}` : `Equip ${item.name}`}
      title={isEquipped ? 'Click to unequip' : 'Click to equip'}
      onToggle={() => onToggleEquip(item.id)}
    />
  );
}

/**
 * Master toggle for a weapon's detail card: masters or unmasters the weapon's kind.
 */
export function WeaponMasterButton({ item, isMastered, onToggleMastery }) {
  return (
    <DetailToggleButton
      isOn={isMastered}
      icon={Target}
      label={isMastered ? 'Mastered' : 'Master'}
      widestLabel="Mastered"
      ariaLabel={isMastered ? `Unmaster ${item.name}` : `Master ${item.name}`}
      title={isMastered ? 'Click to unmaster this weapon kind' : 'Click to master this weapon kind'}
      onToggle={() => onToggleMastery(item)}
    />
  );
}

/**
 * A weapon detail card's buttons: Equip, then Master when the weapon has a mastery
 * and the character can master weapons (`onToggleMastery` given).
 * The weapon toggles as a list, so the detail card can count them: two or more get a row of
 * their own, a single one stays on the name row.
 */
export function getWeaponDetailActions({ item, onToggleEquip, isMastered, onToggleMastery }) {
  const canMaster = Boolean(onToggleMastery && item.weapon?.mastery);
  const actions = [<WeaponEquipButton key="equip" item={item} onToggleEquip={onToggleEquip} />];
  if (canMaster) {
    actions.push(<WeaponMasterButton key="master" item={item} isMastered={isMastered} onToggleMastery={onToggleMastery} />);
  }
  return actions;
}

/**
 * Weapon stats as tag chips under a detail card's header. Mastery is never a chip:
 * `WeaponMasterySection` spells out the rules once the kind is mastered.
 */
export function WeaponStatsLine({ weapon }) {
  return (
    <div className="flex flex-wrap gap-1">
      {getWeaponTags(weapon, { omitMastery: true }).map((tag) => (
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
 * What a mastered weapon's mastery does, shown under the item's notes.
 */
export function WeaponMasterySection({ weapon }) {
  if (!weapon?.mastery) return null;
  const rule = findStandardMastery(weapon.mastery);
  return (
    <div data-testid="weapon-mastery-section" className="shrink-0 pt-2 mt-2 border-t border-white/5 text-xs">
      <div className="text-[11px] font-semibold text-dnd-gold">Mastery: {getMasteryLabel(weapon.mastery)}</div>
      <p className="mt-0.5 leading-relaxed text-slate-300">
        {rule ? rule.description : <span className="text-slate-500 italic text-[11px]">Custom mastery; no rules text recorded.</span>}
      </p>
    </div>
  );
}

/**
 * The mastery section under a weapon's notes: expands in when the weapon is mastered and
 * folds away when it isn't, with the standard accordion animation.
 * Keyed by item, so switching to another weapon swaps it in place at full size: the detail
 * card animates its own height to the new weapon, and a second animation inside it would
 * make that resize overshoot and snap back.
 */
export function MasteryReveal({ itemId, weapon, isMastered }) {
  if (!weapon?.mastery) return null;
  return (
    <Expandable key={itemId} open={isMastered} animateOnMount={false}>
      <WeaponMasterySection weapon={weapon} />
    </Expandable>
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
