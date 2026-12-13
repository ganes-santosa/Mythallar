import React, { useState, useMemo, useEffect } from 'react';
import { X, ChevronDown } from 'lucide-react';
import SuggestionInput from '../Common/SuggestionInput';
import Expandable from '../Common/Expandable';
import useFlipList from '../../hooks/useFlipList';
import { matchItemSuggestions } from '../../utils/itemsCatalogue';
import { WEAPON_PROPERTIES, DAMAGE_TYPES } from '../../utils/weaponCatalogue';
import { STANDARD_WEAPON_MASTERIES } from '../../utils/weaponMasteries';

// Same on/off pill treatment as the Track Uses toggle in Character Features.
const pillClass = (isOn) =>
  `px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
    isOn ? 'bg-dnd-gold/15 text-dnd-gold' : 'bg-dnd-panel/70 text-slate-400 hover:text-slate-200'
  }`;

const labelClass = 'block text-[10px] text-slate-400 mb-0.5';
const inputClass =
  'w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20 h-[26px]';
const numberClass = `${inputClass} text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`;

const ABILITY_OPTIONS = [
  { value: 'str', label: 'STR' },
  { value: 'dex', label: 'DEX' },
  { value: 'con', label: 'CON' },
  { value: 'int', label: 'INT' },
  { value: 'wis', label: 'WIS' },
  { value: 'cha', label: 'CHA' },
];

// Unique property ids in display order (AF shares the Ammunition id).
const PROPERTY_OPTIONS = WEAPON_PROPERTIES.filter(
  (p, idx, all) => all.findIndex((other) => other.id === p.id) === idx
);

const toInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? 0 : n;
};

const signed = (n) => (n >= 0 ? `+${n}` : String(n));

/**
 * Short text for the collapsed Adjustments row: only values that differ from Auto.
 */
function adjustmentsHint(weapon) {
  const parts = [];
  if (weapon.magicBonus > 0) parts.push(`+${weapon.magicBonus} Bonus`);
  if (weapon.ability !== 'auto') parts.push(weapon.ability.toUpperCase());
  if (weapon.proficient === 'yes') parts.push('Proficient');
  if (weapon.proficient === 'no') parts.push('Not Proficient');
  if (weapon.save?.ability) parts.push(`${weapon.save.ability.toUpperCase()} Save`);
  if (weapon.miscToHit) parts.push(`${signed(weapon.miscToHit)} To-Hit`);
  if (weapon.miscDamage) parts.push(`${signed(weapon.miscDamage)} Damage`);
  return parts.join(' · ');
}

export default function WeaponFields({
  idPrefix = 'itm',
  weapon,
  updateWeapon,
  weaponCatalogue = [],
  pickBaseWeapon,
  requiresBaseWeapon = false,
  weaponBaseError = false,
  canMasterWeapons = true,
}) {
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [baseQuery, setBaseQuery] = useState(weapon?.baseItem || '');

  // Follow base weapon changes made elsewhere (e.g. picking another catalogue weapon by name).
  const currentBase = weapon?.baseItem || '';
  useEffect(() => {
    if (currentBase) setBaseQuery(currentBase);
  }, [currentBase]);

  const baseSuggestions = useMemo(
    () => matchItemSuggestions(baseQuery, weaponCatalogue, 8),
    [baseQuery, weaponCatalogue]
  );

  // Property pills slide aside and fade in as they're added or removed.
  const { containerRef: propertiesRef, register: registerProperty } = useFlipList();

  if (!weapon) return null;

  const hasBase = Boolean(weapon.baseItem);
  const properties = weapon.properties || [];
  const hasProp = (id) => properties.includes(id);
  const showRange = weapon.attackType === 'ranged' || hasProp('thrown');
  const availableProperties = PROPERTY_OPTIONS.filter((p) => !hasProp(p.id));
  const hint = adjustmentsHint(weapon);

  // Stat fields of the item itself: always editable, autofill only writes into them.
  return (
    <div data-testid="weapon-fields" className="space-y-2">
              {/* Base weapon, category, attack type */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <label htmlFor={`${idPrefix}-wpn-base`} className="block text-[10px] text-slate-400">
                      Base Weapon
                    </label>
                    {weaponBaseError && (
                      <span className="text-[9px] text-red-400 font-semibold">Base Weapon Required</span>
                    )}
                  </div>
                  <SuggestionInput
                    id={`${idPrefix}-wpn-base`}
                    aria-label="Base Weapon"
                    placeholder={requiresBaseWeapon ? 'Choose the weapon this item is, e.g. Longsword' : 'Custom, or search e.g. Longsword'}
                    value={baseQuery}
                    onChange={(e) => {
                      setBaseQuery(e.target.value);
                      if (!e.target.value.trim() && hasBase) updateWeapon({ baseItem: null });
                    }}
                    suggestions={baseSuggestions}
                    onSelectSuggestion={(entry) => {
                      setBaseQuery(entry.name);
                      pickBaseWeapon(entry);
                    }}
                    onBlur={() => {
                      // Text left in the field must match what's saved: a full weapon name picks
                      // it, anything else falls back to the current base (or custom, when none).
                      const typed = baseQuery.trim().toLowerCase();
                      if (!typed) return;
                      const match = weaponCatalogue.find((entry) => entry.name.toLowerCase() === typed);
                      if (match && match.name !== currentBase) {
                        setBaseQuery(match.name);
                        pickBaseWeapon(match);
                      } else {
                        setBaseQuery(match ? match.name : currentBase);
                      }
                    }}
                    className={`w-full px-2 py-1 rounded bg-dnd-panel text-slate-200 text-xs focus:outline-none transition-colors ${
                      weaponBaseError
                        ? 'border border-red-500/60 ring-1 ring-red-500/40'
                        : 'focus:ring-1 focus:ring-white/20'
                    }`}
                  />
                </div>
                <div className="w-24 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-cat`} className={labelClass}>Category</label>
                  <select
                    id={`${idPrefix}-wpn-cat`}
                    aria-label="Weapon Category"
                    value={weapon.category}
                    onChange={(e) => updateWeapon({ category: e.target.value })}
                    className={inputClass}
                  >
                    <option value="simple">Simple</option>
                    <option value="martial">Martial</option>
                    <option value="improvised">Improvised</option>
                  </select>
                </div>
                <div className="w-20 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-type`} className={labelClass}>Attack</label>
                  <select
                    id={`${idPrefix}-wpn-type`}
                    aria-label="Attack Type"
                    value={weapon.attackType}
                    onChange={(e) => updateWeapon({ attackType: e.target.value })}
                    className={inputClass}
                  >
                    <option value="melee">Melee</option>
                    <option value="ranged">Ranged</option>
                  </select>
                </div>
              </div>

              {/* Damage, range and mastery */}
              <div className="flex flex-wrap items-start gap-2">
                <div className="w-20 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-dmg`} className={labelClass}>Damage</label>
                  <input
                    id={`${idPrefix}-wpn-dmg`}
                    aria-label="Damage"
                    type="text"
                    placeholder="1d8"
                    value={weapon.damage}
                    onChange={(e) => updateWeapon({ damage: e.target.value.trim() })}
                    className={inputClass}
                  />
                </div>
                {hasProp('versatile') && (
                  <div className="w-20 shrink-0">
                    <label htmlFor={`${idPrefix}-wpn-vdmg`} className={labelClass}>Two-Handed</label>
                    <input
                      id={`${idPrefix}-wpn-vdmg`}
                      aria-label="Versatile Damage"
                      type="text"
                      placeholder="1d10"
                      value={weapon.versatileDamage}
                      onChange={(e) => updateWeapon({ versatileDamage: e.target.value.trim() })}
                      className={inputClass}
                    />
                  </div>
                )}
                <div className="w-32 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-dtype`} className={labelClass}>Damage Type</label>
                  <select
                    id={`${idPrefix}-wpn-dtype`}
                    aria-label="Damage Type"
                    value={weapon.damageType || ''}
                    onChange={(e) => updateWeapon({ damageType: e.target.value || null })}
                    className={inputClass}
                  >
                    {!weapon.damageType && <option value="">None</option>}
                    {DAMAGE_TYPES.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>
                {showRange && (
                  <>
                    <div className="w-16 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-rng`} className={labelClass}>Range</label>
                      <input
                        id={`${idPrefix}-wpn-rng`}
                        aria-label="Normal Range"
                        type="number"
                        min="0"
                        value={weapon.range?.normal || ''}
                        onChange={(e) =>
                          updateWeapon({ range: { normal: toInt(e.target.value), long: weapon.range?.long ?? 0 } })
                        }
                        className={numberClass}
                      />
                    </div>
                    <div className="w-16 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-lrng`} className={labelClass}>Long</label>
                      <input
                        id={`${idPrefix}-wpn-lrng`}
                        aria-label="Long Range"
                        type="number"
                        min="0"
                        value={weapon.range?.long || ''}
                        onChange={(e) =>
                          updateWeapon({ range: { normal: weapon.range?.normal ?? 0, long: toInt(e.target.value) } })
                        }
                        className={numberClass}
                      />
                    </div>
                  </>
                )}
                {canMasterWeapons && (
                  <div className="w-24 shrink-0">
                    <label htmlFor={`${idPrefix}-wpn-mastery`} className={labelClass}>Mastery</label>
                    <select
                      id={`${idPrefix}-wpn-mastery`}
                      aria-label="Mastery"
                      value={weapon.mastery || ''}
                      onChange={(e) => updateWeapon({ mastery: e.target.value || null })}
                      className={inputClass}
                    >
                      <option value="">None</option>
                      {STANDARD_WEAPON_MASTERIES.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Properties: only the ones the weapon has, plus a picker */}
              <div>
                <span className={labelClass}>Properties</span>
                <div ref={propertiesRef} className="relative flex flex-wrap items-center gap-1">
                  {properties.map((id) => {
                    const label = PROPERTY_OPTIONS.find((p) => p.id === id)?.label || id;
                    return (
                      <button
                        key={id}
                        ref={registerProperty(id)}
                        type="button"
                        aria-label={`Remove ${label}`}
                        title={`Remove ${label}`}
                        onClick={() => updateWeapon({ properties: properties.filter((p) => p !== id) })}
                        className={`${pillClass(true)} group/prop flex items-center gap-1`}
                      >
                        <span>{label}</span>
                        <X size={9} className="opacity-60 group-hover/prop:opacity-100" />
                      </button>
                    );
                  })}
                  {availableProperties.length > 0 && (
                    <select
                      ref={registerProperty('__add')}
                      aria-label="Add Property"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) updateWeapon({ properties: [...properties, e.target.value] });
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-dnd-panel/70 text-slate-400 hover:text-slate-200 cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20"
                    >
                      <option value="">+ Property</option>
                      {availableProperties.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Adjustments: per-character overrides, collapsed by default */}
              <div>
                <button
                  type="button"
                  aria-expanded={showAdjustments}
                  onClick={() => setShowAdjustments((prev) => !prev)}
                  className="flex items-center gap-1 text-[10px] text-slate-400 font-medium hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronDown
                    size={10}
                    className={`transition-transform duration-200 ${showAdjustments ? '' : '-rotate-90'}`}
                  />
                  <span>Adjustments</span>
                  {!showAdjustments && hint && <span className="text-dnd-gold font-normal">{hint}</span>}
                </button>

                <Expandable open={showAdjustments} className="-mx-0.5" innerClassName="px-0.5 pb-0.5">
                  <div className="flex flex-wrap items-start gap-2 mt-1.5">
                    <div className="w-14 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-bonus`} className={labelClass}>Bonus</label>
                      <select
                        id={`${idPrefix}-wpn-bonus`}
                        aria-label="Magic Bonus"
                        value={String(weapon.magicBonus || 0)}
                        onChange={(e) => updateWeapon({ magicBonus: toInt(e.target.value) })}
                        className={inputClass}
                      >
                        <option value="0">+0</option>
                        <option value="1">+1</option>
                        <option value="2">+2</option>
                        <option value="3">+3</option>
                      </select>
                    </div>
                    <div className="w-16 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-ability`} className={labelClass}>Ability</label>
                      <select
                        id={`${idPrefix}-wpn-ability`}
                        aria-label="Attack Ability"
                        value={weapon.ability}
                        onChange={(e) => updateWeapon({ ability: e.target.value })}
                        className={inputClass}
                      >
                        <option value="auto">Auto</option>
                        {ABILITY_OPTIONS.map((a) => (
                          <option key={a.value} value={a.value}>{a.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-prof`} className={labelClass}>Proficient</label>
                      <select
                        id={`${idPrefix}-wpn-prof`}
                        aria-label="Proficient"
                        value={weapon.proficient}
                        onChange={(e) => updateWeapon({ proficient: e.target.value })}
                        className={inputClass}
                      >
                        <option value="auto">Auto</option>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </select>
                    </div>
                    <div className="w-16 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-save`} className={labelClass}>Save</label>
                      <select
                        id={`${idPrefix}-wpn-save`}
                        aria-label="Save Ability"
                        value={weapon.save?.ability || ''}
                        onChange={(e) => updateWeapon({ save: e.target.value ? { ability: e.target.value } : null })}
                        className={inputClass}
                      >
                        <option value="">None</option>
                        {ABILITY_OPTIONS.map((a) => (
                          <option key={a.value} value={a.value}>{a.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-20 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-hit`} className={labelClass}>Misc To-Hit</label>
                      <input
                        id={`${idPrefix}-wpn-hit`}
                        aria-label="Misc To-Hit"
                        type="number"
                        value={weapon.miscToHit}
                        onChange={(e) => updateWeapon({ miscToHit: toInt(e.target.value) })}
                        className={numberClass}
                      />
                    </div>
                    <div className="w-20 shrink-0">
                      <label htmlFor={`${idPrefix}-wpn-mdmg`} className={labelClass}>Misc Damage</label>
                      <input
                        id={`${idPrefix}-wpn-mdmg`}
                        aria-label="Misc Damage"
                        type="number"
                        value={weapon.miscDamage}
                        onChange={(e) => updateWeapon({ miscDamage: toInt(e.target.value) })}
                        className={numberClass}
                      />
                    </div>
                  </div>
                </Expandable>
              </div>
    </div>
  );
}
