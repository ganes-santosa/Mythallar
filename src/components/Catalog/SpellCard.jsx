import React, { useState } from 'react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import useAccordionMount from '../../hooks/useAccordionMount';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import SpellNoteSection from '../Common/SpellNoteSection';
import SourceHint from '../Common/SourceHint';
import {
  GripVertical,
  Clock,
  Compass,
  BookOpenCheck,
  ChevronDown,
  BookPlus,
  Check,
  Trash2,
} from 'lucide-react';

import abjurationIcon from '../../assets/abjuration.png';
import conjurationIcon from '../../assets/conjuration.png';
import divinationIcon from '../../assets/divination.png';
import enchantmentIcon from '../../assets/enchantment.png';
import evocationIcon from '../../assets/evocation.png';
import illusionIcon from '../../assets/illusion.png';
import necromancyIcon from '../../assets/necromancy.png';
import transmutationIcon from '../../assets/transmutation.png';

const SCHOOL_ICONS = {
  Abjuration: abjurationIcon,
  Conjuration: conjurationIcon,
  Divination: divinationIcon,
  Enchantment: enchantmentIcon,
  Evocation: evocationIcon,
  Illusion: illusionIcon,
  Necromancy: necromancyIcon,
  Transmutation: transmutationIcon,
};

const SCHOOL_COLORS = {
  Abjuration: 'text-[#6daef6] bg-[#6daef6]/15',
  Conjuration: 'text-[#ffb45b] bg-[#ffb45b]/15',
  Divination: 'text-[#b886f1] bg-[#b886f1]/15',
  Enchantment: 'text-[#f4a4d0] bg-[#f4a4d0]/15',
  Evocation: 'text-[#fa8c77] bg-[#fa8c77]/15',
  Illusion: 'text-[#a0adea] bg-[#a0adea]/15',
  Necromancy: 'text-[#95ef6e] bg-[#95ef6e]/15',
  Transmutation: 'text-[#ffe455] bg-[#ffe455]/15',
};

function SpellCard({
  spell,
  onSelect,
  onAddToSpellbook,
  onDeleteHomebrew,
  onUpdateNote,
  note = '',
  isInSpellbook,
  isExpanded: controlledExpanded,
  onToggleExpand,
}) {
  const [localExpanded, setLocalExpanded] = useState(false);
  const isExpanded = controlledExpanded ?? localExpanded;
  const { shouldRender, isClosing } = useAccordionMount(isExpanded, 200);
  const cardRef = useAutoScrollOnExpand(shouldRender);
  const { armed: deleteArmed, handleClick: handleDeleteClick } = useTwoClickConfirm(() => onDeleteHomebrew?.(spell.id));
  const isHomebrew = spell.source === 'Homebrew' || spell.source === 'Custom';
  const schoolColor = SCHOOL_COLORS[spell.school] || 'text-slate-400 bg-slate-500/15';
  const schoolIcon = SCHOOL_ICONS[spell.school];

  const handleDragStart = (e) => {
    e.dataTransfer.setData('text/plain', spell.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const toggleExpand = () => {
    if (onToggleExpand) onToggleExpand(spell.id);
    else setLocalExpanded((prev) => !prev);
    onSelect?.(spell);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleExpand();
    }
  };

  // Format components string
  const compList = [];
  if (spell.components?.v) compList.push('V');
  if (spell.components?.s) compList.push('S');
  if (spell.components?.m) {
    const mStr = typeof spell.components.m === 'string' ? `M (${spell.components.m})` : 'M';
    compList.push(mStr);
  }

  return (
    <div
      ref={cardRef}
      draggable
      onDragStart={handleDragStart}
      className={`catalog-spell-card rounded-lg bg-dnd-card transition-[box-shadow,background-color] duration-150 select-none overflow-hidden ${
        isExpanded ? 'shadow-[0_0_18px_rgba(255,255,255,0.12)] ring-1 ring-white/30' : 'hover:bg-dnd-hover/80'
      }`}
    >
      {/* Header Row (Click to toggle accordion) */}
      <div
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onClick={toggleExpand}
        className="group flex items-center justify-between gap-2 p-2.5 max-md:pl-5 sm:py-2 md:px-2.5 hover:bg-dnd-hover focus:outline-none focus:ring-1 focus:ring-white/20 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
          <span
            data-testid="spell-drag-handle"
            className="hidden md:inline-flex shrink-0 text-slate-500 group-hover:text-dnd-gold cursor-grab active:cursor-grabbing p-0.5"
            title="Drag to spellbook"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical size={14} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-sm text-slate-100 group-hover:text-dnd-gold-light transition-colors break-words sm:truncate leading-snug">
                {spell.name}
              </span>

              {spell.variantEra && (
                <span
                  className="shrink-0 whitespace-nowrap flex items-center text-[11px] font-medium px-1.5 py-0.2 rounded bg-dnd-panel/80 text-dnd-pewter"
                  title={spell.variantEra === 'Legacy' ? 'Pre-2024 version' : '2024 / 5.5e version'}
                >
                  {spell.variantEra}
                </span>
              )}

              {spell.variantSource && (
                <span
                  className="shrink-0 whitespace-nowrap flex items-center text-[11px] font-medium px-1.5 py-0.2 rounded bg-dnd-panel/80 text-dnd-pewter"
                  title={`From ${spell.variantSource}`}
                >
                  {spell.variantSource}
                </span>
              )}

              {(spell.source === 'Homebrew' || spell.source === 'Custom') && (
                <span
                  className="shrink-0 whitespace-nowrap text-[10px] font-medium tracking-wide px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300"
                  title="Homebrew spell"
                >
                  Homebrew
                </span>
              )}

              {isInSpellbook && (
                <span className="shrink-0 whitespace-nowrap inline-flex items-center text-[11px] text-dnd-gold bg-dnd-gold/10 px-1.5 py-0.2 rounded">
                  <BookOpenCheck size={11} className="mr-1 shrink-0" /> In Book
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] leading-4 text-slate-400 mt-0.5">
              <span className="inline-flex items-center whitespace-nowrap">
                <Clock size={11} className="mr-1 shrink-0" />
                {spell.time}
              </span>
              <span className="inline-flex items-center">
                <Compass size={11} className="mr-1 shrink-0" />
                {spell.range}
              </span>
              {spell.concentration && (
                <span className="text-amber-400 font-medium whitespace-nowrap" title="Concentration">
                  [C]
                </span>
              )}
              {spell.ritual && (
                <span className="text-blue-400 font-medium whitespace-nowrap" title="Ritual">
                  [R]
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 flex-shrink-0">
          {isExpanded && spell.specializations?.map((specialization) => (
            <span
              key={specialization}
              className="hidden sm:inline text-[8px] leading-tight px-1 py-0.5 rounded bg-purple-500/10 text-purple-300/70 tracking-wide"
            >
              {specialization}
            </span>
          ))}
          {isExpanded ? (
            <>
              <span className={`hidden sm:inline text-[11px] px-1.5 py-0.2 rounded font-medium ${schoolColor}`}>
                {spell.school}
              </span>
              {schoolIcon && (
                <span
                  className={`sm:hidden inline-flex items-center justify-center w-6 h-6 rounded ${schoolColor}`}
                  title={spell.school}
                >
                  <img
                    src={schoolIcon}
                    alt={spell.school}
                    className="w-4 h-4 object-contain select-none pointer-events-none"
                  />
                </span>
              )}
            </>
          ) : schoolIcon ? (
            <span
              className={`inline-flex items-center justify-center w-6 h-6 rounded ${schoolColor}`}
              title={spell.school}
            >
              <img
                src={schoolIcon}
                alt={spell.school}
                className="w-4 h-4 object-contain select-none pointer-events-none"
              />
            </span>
          ) : (
            <span className={`text-[11px] px-1.5 py-0.2 rounded font-medium ${schoolColor}`}>
              {spell.school}
            </span>
          )}
          <span className="text-[11px] px-1.5 py-0.2 rounded bg-dnd-panel/80 text-slate-300 font-medium whitespace-nowrap">
            {spell.level === 0 ? 'Cantrip' : `Lvl ${spell.level}`}
          </span>
          <ChevronDown
            size={15}
            className={`text-slate-400 transition-transform duration-300 ease-out ${
              isExpanded ? 'rotate-180 text-dnd-gold-light' : ''
            }`}
          />
        </div>
      </div>

      {/* Accordion Detail Body */}
      {shouldRender && (
        <div className={isClosing ? 'animate-accordion-up' : 'animate-accordion-down'}>
          <div className="overflow-hidden">
            <div className="p-3 bg-dnd-panel/40 text-xs text-slate-300 space-y-2.5">
            {/* Quick stats strip */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 p-2 rounded bg-dnd-panel/60 text-[11px]">
              <div>
                <span className="text-slate-400 block font-medium">Casting Time</span>
                <span className="text-slate-200 font-semibold">{spell.time}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Range</span>
                <span className="text-slate-200 font-semibold">{spell.range}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Components</span>
                <span className="text-slate-200 font-semibold">{compList.join(', ') || 'None'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Duration</span>
                <span className="text-slate-200 font-semibold">
                  {spell.concentration ? `Conc, ${spell.duration}` : spell.duration}
                </span>
              </div>
              <div className="col-span-2 lg:col-span-1">
                <span className="text-slate-400 block font-medium">Source</span>
                <SourceHint source={spell.source} />
              </div>
            </div>

            {/* Classes */}
            {Array.isArray(spell.classes) && spell.classes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                <span className="text-slate-400 font-medium mr-1">Classes:</span>
                {spell.classes.map((cls) => (
                  <span
                    key={cls}
                    className="px-1.5 py-0.2 rounded bg-dnd-panel/80 text-slate-300"
                  >
                    {cls}
                  </span>
                ))}
              </div>
            )}

            {/* Description entries */}
            <div className="space-y-1.5 text-slate-300 leading-relaxed text-xs">
              {spell.entries?.map((p, idx) => (
                <p key={idx} className="whitespace-pre-line">{p}</p>
              ))}
            </div>

            {/* Higher levels */}
            {spell.higherLevels && (
              <div className="pt-2">
                <span className="font-semibold text-dnd-gold-light block mb-0.5 text-[11px]">
                  At Higher Levels
                </span>
                <p className="text-slate-300">{spell.higherLevels}</p>
              </div>
            )}

            {/* Note Section & Bottom Action Bar */}
            {onUpdateNote ? (
              <SpellNoteSection
                note={note}
                spellName={spell.name}
                onSaveNote={(text) => onUpdateNote(spell.id, text)}
                trailingAction={
                  <div className="flex items-center gap-2">
                    {isHomebrew && onDeleteHomebrew && (
                      <button
                        type="button"
                        aria-label={deleteArmed ? `Click again to delete ${spell.name}` : `Delete homebrew spell ${spell.name}`}
                        onClick={(e) => { e.stopPropagation(); handleDeleteClick(); }}
                        className={`p-1 rounded-md transition-colors ${deleteArmed ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60' : 'text-slate-400 hover:text-red-400 hover:bg-red-950/30'}`}
                        title={deleteArmed ? 'Click again to delete' : 'Delete this homebrew spell permanently'}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    {isInSpellbook ? (
                      <span className="flex items-center text-[10px] font-medium bg-dnd-gold/15 text-dnd-gold px-1.5 py-0.5 rounded">
                        <Check size={11} className="mr-0.5" /> In Spellbook
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToSpellbook?.(spell.id);
                        }}
                        className="flex items-center px-1.5 py-0.5 rounded bg-dnd-gold hover:bg-dnd-gold-light text-slate-100 hover:text-slate-950 font-medium transition-colors text-[10px]"
                      >
                        <BookPlus size={11} className="mr-0.5" />
                        Add to Spellbook
                      </button>
                    )}
                  </div>
                }
              />
            ) : (
              <div className="pt-1.5 flex items-center justify-between">
                {isHomebrew && onDeleteHomebrew ? (
                  <button
                    type="button"
                    aria-label={deleteArmed ? `Click again to delete ${spell.name}` : `Delete homebrew spell ${spell.name}`}
                    onClick={(e) => { e.stopPropagation(); handleDeleteClick(); }}
                    className={`p-1 rounded-md transition-colors ${deleteArmed ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60' : 'text-slate-400 hover:text-red-400 hover:bg-red-950/30'}`}
                    title={deleteArmed ? 'Click again to delete' : 'Delete this homebrew spell permanently'}
                  >
                    <Trash2 size={14} />
                  </button>
                ) : (
                  <div />
                )}

                {isInSpellbook ? (
                  <span className="flex items-center text-[10px] font-medium bg-dnd-gold/15 text-dnd-gold px-1.5 py-0.5 rounded">
                    <Check size={11} className="mr-0.5" /> In Spellbook
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToSpellbook?.(spell.id);
                    }}
                    className="flex items-center px-1.5 py-0.5 rounded bg-dnd-gold hover:bg-dnd-gold-light text-slate-100 hover:text-slate-950 font-medium transition-colors text-[10px]"
                  >
                    <BookPlus size={11} className="mr-0.5" />
                    Add to Spellbook
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}

export default React.memo(SpellCard);


