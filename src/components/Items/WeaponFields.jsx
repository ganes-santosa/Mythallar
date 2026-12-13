import React, { useState, useMemo, useEffect } from 'react';
import { Sword } from 'lucide-react';
import SuggestionInput from '../Common/SuggestionInput';
import { matchItemSuggestions } from '../../utils/itemsCatalogue';
import { WEAPON_PROPERTIES, DAMAGE_TYPES } from '../../utils/weaponCatalogue';
import { STANDARD_WEAPON_MASTERIES } from '../../utils/weaponMasteries';
import { describeWeapon } from '../../utils/weaponAttacks';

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
const PROPERTY_PILLS = WEAPON_PROPERTIES.filter(
  (p, idx, all) => all.findIndex((other) => other.id === p.id) === idx
);

const toInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? 0 : n;
};

export default function WeaponFields({
  idPrefix = 'itm',
  weapon,
  updateWeapon,
  equipped,
  setEquipped,
  weaponCatalogue = [],
  pickBaseWeapon,
  requiresBaseWeapon = false,
  weaponBaseError = false,
}) {
  const [isCustomizing, setIsCustomizing] = useState(false);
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

  if (!weapon) return null;

  const hasBase = Boolean(weapon.baseItem);
  const showFields = isCustomizing || !hasBase;
  const properties = weapon.properties || [];
  const hasProp = (id) => properties.includes(id);
  const showRange = weapon.attackType === 'ranged' || hasProp('thrown');

  const toggleProperty = (id) => {
    updateWeapon({ properties: hasProp(id) ? properties.filter((p) => p !== id) : [...properties, id] });
  };

  return (
    <div data-testid="weapon-fields" className="pt-2 border-t border-white/5 space-y-2">
      <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
        <span className="flex items-center gap-1">
          <Sword size={10} className="text-amber-400" /> Weapon:
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={Boolean(equipped)}
            onClick={() => setEquipped(!equipped)}
            className={pillClass(equipped)}
          >
            Equipped
          </button>
          {hasBase && (
            <button
              type="button"
              aria-pressed={isCustomizing}
              onClick={() => setIsCustomizing((prev) => !prev)}
              className={pillClass(isCustomizing)}
            >
              Customize
            </button>
          )}
        </div>
      </div>

      {!showFields && (
        <p data-testid="weapon-summary" className="text-[11px] text-slate-300 px-0.5">
          {describeWeapon(weapon)}
        </p>
      )}

      {showFields && (
        <div className="space-y-2">
          {/* Base, category, attack type, magic bonus */}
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
            <div className="w-14 shrink-0">
              <label htmlFor={`${idPrefix}-wpn-bonus`} className={`${labelClass} text-center`}>Bonus</label>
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
          </div>

          {/* Damage and range */}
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
                <label htmlFor={`${idPrefix}-wpn-vdmg`} className={labelClass}>Versatile</label>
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
                value={weapon.damageType}
                onChange={(e) => updateWeapon({ damageType: e.target.value })}
                className={inputClass}
              >
                {DAMAGE_TYPES.map((d) => (
                  <option key={d.id} value={d.id}>{d.label}</option>
                ))}
              </select>
            </div>
            {showRange && (
              <>
                <div className="w-16 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-rng`} className={`${labelClass} text-center`}>Range</label>
                  <input
                    id={`${idPrefix}-wpn-rng`}
                    aria-label="Normal Range"
                    type="number"
                    min="0"
                    value={weapon.range?.normal ?? ''}
                    onChange={(e) =>
                      updateWeapon({ range: { normal: toInt(e.target.value), long: weapon.range?.long ?? 0 } })
                    }
                    className={numberClass}
                  />
                </div>
                <div className="w-16 shrink-0">
                  <label htmlFor={`${idPrefix}-wpn-lrng`} className={`${labelClass} text-center`}>Long</label>
                  <input
                    id={`${idPrefix}-wpn-lrng`}
                    aria-label="Long Range"
                    type="number"
                    min="0"
                    value={weapon.range?.long ?? ''}
                    onChange={(e) =>
                      updateWeapon({ range: { normal: weapon.range?.normal ?? 0, long: toInt(e.target.value) } })
                    }
                    className={numberClass}
                  />
                </div>
              </>
            )}
          </div>

          {/* Properties */}
          <div>
            <span className={labelClass}>Properties</span>
            <div className="flex flex-wrap gap-1">
              {PROPERTY_PILLS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={hasProp(p.id)}
                  onClick={() => toggleProperty(p.id)}
                  className={pillClass(hasProp(p.id))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mastery and attack overrides */}
          <div className="flex flex-wrap items-start gap-2">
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
            <div className="w-16 shrink-0">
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
            <div className="w-16 shrink-0">
              <label htmlFor={`${idPrefix}-wpn-hit`} className={`${labelClass} text-center`}>Misc To-Hit</label>
              <input
                id={`${idPrefix}-wpn-hit`}
                aria-label="Misc To-Hit"
                type="number"
                value={weapon.miscToHit}
                onChange={(e) => updateWeapon({ miscToHit: toInt(e.target.value) })}
                className={numberClass}
              />
            </div>
            <div className="w-16 shrink-0">
              <label htmlFor={`${idPrefix}-wpn-mdmg`} className={`${labelClass} text-center`}>Misc Damage</label>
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
        </div>
      )}
    </div>
  );
}
