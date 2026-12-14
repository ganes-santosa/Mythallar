import React, { useState, useEffect } from 'react';
import {
  ArrowUpCircle,
  ArrowRight,
  X,
  Check,
  ListChecks,
  Info,
  ChevronLeft,
  ChevronRight,
  Heart,
  Sparkles,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { useScrollLock } from '../../hooks/useScrollLock';
import { getCharacterClasses, getTotalCharacterLevel } from '../../utils/spellSlots';
import { getLevelUpChecklist, getSubclassLevel, getSubclassLabel, isAsiLevel } from '../../utils/levelUpRules';
import { loadBuilderData } from '../../utils/builderData';
import { autoAddSubclassNote } from '../../utils/subclassNotes';
import { getHpMiscBonus, planLevelUp, undoLevelUp } from '../../utils/levelUp';
import { checkMulticlassRequirements, getMulticlassRequirementText } from '../../utils/multiclass';
import { formatModifier, getAbilityModifier, getClassHitDie, getEffectiveAbilities } from '../../utils/dndCalculations';
import {
  ASI_FEAT_NAME,
  buildFeatOptions,
  findCatalogFeat,
  getFeatStatChoiceConfig,
  loadFeatsCatalogue,
  statChoiceToModifiers,
} from '../../utils/featsCatalogue';
import FeatCombobox from '../Common/FeatCombobox';
import SlotNumber from '../Common/SlotNumber';
import SkillPickChips from '../Common/SkillPickChips';
import FeatureOptionPicker from '../Common/FeatureOptionPicker';
import { AirplaneHelix45degIcon } from '../CharacterSheet/ResourcesCard';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';

function CompassRoseIcon({ size = 13, className = '', ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M249.94,120.24l-27.05-6.76a95.86,95.86,0,0,0-80.37-80.37l-6.76-27a8,8,0,0,0-15.52,0l-6.76,27.05a95.86,95.86,0,0,0-80.37,80.37l-27,6.76a8,8,0,0,0,0,15.52l27.05,6.76a95.86,95.86,0,0,0,80.37,80.37l6.76,27.05a8,8,0,0,0,15.52,0l6.76-27.05a95.86,95.86,0,0,0,80.37-80.37l27.05-6.76a8,8,0,0,0,0-15.52Zm-95.49,22.9L139.31,128l15.14-15.14L215,128Zm-52.9,0L41,128l60.57-15.14L116.69,128ZM205.77,109.2,158.6,97.4,146.8,50.23A79.88,79.88,0,0,1,205.77,109.2Zm-62.63-7.65L128,116.69l-15.14-15.14L128,41ZM109.2,50.23,97.4,97.4,50.23,109.2A79.88,79.88,0,0,1,109.2,50.23Zm-59,96.57L97.4,158.6l11.8,47.17A79.88,79.88,0,0,1,50.23,146.8Zm62.63,7.65L128,139.31l15.14,15.14L128,215Zm33.94,51.32,11.8-47.17,47.17-11.8A79.88,79.88,0,0,1,146.8,205.77Z" />
    </svg>
  );
}

const ALL_CLASSES = [
  'Artificer',
  'Barbarian',
  'Bard',
  'Cleric',
  'Druid',
  'Fighter',
  'Monk',
  'Paladin',
  'Ranger',
  'Rogue',
  'Sorcerer',
  'Warlock',
  'Wizard',
];

const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'];

/** Spell slot rows that change with this level: shared slots and Pact Magic. */
function slotChanges(slots) {
  const rows = [];
  const add = (before = {}, after = {}, prefix) => {
    for (let lvl = 1; lvl <= 9; lvl += 1) {
      const from = Number(before[lvl]) || 0;
      const to = Number(after[lvl]) || 0;
      if (from !== to) rows.push({ label: `${prefix}${ORDINALS[lvl - 1]} Level Slots`, from, to });
    }
  };
  add(slots?.before?.shared, slots?.after?.shared, '');
  add(slots?.before?.pact, slots?.after?.pact, 'Pact ');
  return rows;
}

function ReviewSection({ icon: Icon, title, children }) {
  return (
    <div className="pt-2 border-t border-white/5 space-y-1.5">
      <span className="flex items-center gap-1.5 text-xs font-bold text-dnd-gold">
        <Icon size={13} />
        {title}
      </span>
      <ul className="space-y-1 text-xs">{children}</ul>
    </div>
  );
}

export default function LevelUpModal({
  isOpen,
  onClose,
  character,
  initialMode = 'levelup',
  onConfirmLevelUp,
  onUpdateCharacter,
  onShowToast,
}) {
  useScrollLock(isOpen);

  const classes = getCharacterClasses(character);
  const totalLevel = Number.isFinite(getTotalCharacterLevel(character))
    ? getTotalCharacterLevel(character)
    : 1;

  const unselectedClasses = ALL_CLASSES.filter(
    (cls) => !classes.some((c) => c.className === cls)
  );

  const [mode, setMode] = useState(initialMode);
  const [step, setStep] = useState('class');
  const [levelUpTarget, setLevelUpTarget] = useState(classes[0]?.className || 'Wizard');
  const [newMulticlassChoice, setNewMulticlassChoice] = useState(unselectedClasses[0] || 'Fighter');
  const [guideClass, setGuideClass] = useState(classes[0]?.className || 'Wizard');
  const [guideClassLevel, setGuideClassLevel] = useState(classes[0]?.level || 1);

  const [allClasses, setAllClasses] = useState([]);
  const [chosenSubclass, setChosenSubclass] = useState('');
  const [isCustomSubclass, setIsCustomSubclass] = useState(false);
  const [customSubclassText, setCustomSubclassText] = useState('');
  const [dieDraft, setDieDraft] = useState('');
  const [hpMethod, setHpMethod] = useState('avg');
  const [isEditingDie, setIsEditingDie] = useState(false);
  const [miscDraft, setMiscDraft] = useState('0');
  const [spinToken, setSpinToken] = useState(0);
  const [featsCatalogue, setFeatsCatalogue] = useState([]);
  const [featName, setFeatName] = useState('');
  const [asiFirst, setAsiFirst] = useState('');
  const [asiSecond, setAsiSecond] = useState('');
  const [featStatChoice, setFeatStatChoice] = useState('none');
  const [skillPicks, setSkillPicks] = useState({});
  const [optionPicks, setOptionPicks] = useState({});

  useEffect(() => {
    let active = true;
    loadFeatsCatalogue()
      .then((list) => {
        if (active) setFeatsCatalogue(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadBuilderData()
      .then((data) => {
        if (!active) return;
        if (data?.classes && data.classes.length > 0) {
          setAllClasses(data.classes);
        } else {
          import('../../../public/data/classes.json')
            .then((m) => {
              if (active && m.default) setAllClasses(m.default);
            })
            .catch(() => {});
        }
      })
      .catch(() => {
        if (active) {
          import('../../../public/data/classes.json')
            .then((m) => {
              if (active && m.default) setAllClasses(m.default);
            })
            .catch(() => {});
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const ruleset = character?.ruleset || '2024';
  const targetClassName = levelUpTarget === '__new_class__' ? newMulticlassChoice : levelUpTarget;
  const targetClassIdx = classes.findIndex((c) => c.className === targetClassName);
  const currentLevel = targetClassIdx >= 0 ? classes[targetClassIdx].level : 0;
  const nextLevel = targetClassIdx >= 0 ? currentLevel + 1 : 1;
  const reqSubclassLevel = getSubclassLevel(targetClassName, ruleset);
  const currentClassSubclass = (targetClassIdx >= 0 ? classes[targetClassIdx]?.subclass : '')
    || (targetClassIdx === 0 ? character?.sheet?.identity?.subclass : '')
    || '';
  // A subclass is chosen once, at the subclass level (or later if it was skipped), then kept.
  // Changing it afterwards is a manual edit on the sheet, not part of leveling up.
  const isSubclassEligible = nextLevel >= reqSubclassLevel && !currentClassSubclass;

  // Class data and subclasses for target class
  const classRecord = allClasses.find((c) => c.name === targetClassName && (!ruleset || c.edition === ruleset))
    || allClasses.find((c) => c.name === targetClassName);
  const availableSubclasses = classRecord?.subclasses || [];

  const undoLevelUpAction = () => {
    if (!character?.levelUpUndo) return;
    onUpdateCharacter?.(undoLevelUp(character));
    onShowToast?.(`Undid level up (${character.levelUpUndo.label})`, 'success');
    onClose();
  };
  const { armed: undoArmed, handleClick: handleUndoClick } = useTwoClickConfirm(undoLevelUpAction);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep('class');
      const defaultTarget = classes[0]?.className || 'Wizard';
      setLevelUpTarget(defaultTarget);
      setGuideClass(defaultTarget);
      setGuideClassLevel(classes[0]?.level || 1);
      setNewMulticlassChoice(unselectedClasses[0] || 'Fighter');
      setChosenSubclass(currentClassSubclass || '');
      setIsCustomSubclass(false);
      setCustomSubclassText('');
    }
  }, [isOpen, initialMode, character?.id]);

  useEffect(() => {
    if (isOpen) {
      setChosenSubclass(currentClassSubclass || '');
      setIsCustomSubclass(false);
      setCustomSubclassText('');
    }
  }, [levelUpTarget, newMulticlassChoice, currentClassSubclass]);

  if (!isOpen || !character) return null;

  const effectiveAbilities = getEffectiveAbilities(character.sheet?.abilities || character.abilities || {}, character.sheet?.feats || []);
  const conMod = getAbilityModifier(effectiveAbilities.con);
  const hitDie = classRecord?.hitDie || parseInt(getClassHitDie(targetClassName).replace(/\D/g, ''), 10) || 8;
  const averageDie = Math.floor(hitDie / 2) + 1;
  const pickedSubclass = (isCustomSubclass ? customSubclassText : chosenSubclass).trim();
  const parsedDie = parseInt(dieDraft, 10);
  const dieValue = Number.isFinite(parsedDie) && parsedDie > 0 ? parsedDie : averageDie;
  const miscBonus = parseInt(miscDraft, 10) || 0;
  const hpGain = Math.max(1, dieValue + conMod + miscBonus);

  // ASI or feat for this level (picked here instead of in the checklist)
  const asiDue = isAsiLevel(targetClassName, nextLevel);
  // Only what an ASI level can give: no Fighting Style feats, Epic Boons from level 19
  const featOptions = buildFeatOptions(featsCatalogue, ruleset, { pinAsi: true, levelUp: totalLevel + 1 });
  const isAsiPick = featName.trim().toLowerCase() === ASI_FEAT_NAME.toLowerCase();
  const featEntry = featName
    ? featOptions.find((f) => f.name.toLowerCase() === featName.trim().toLowerCase())
      || findCatalogFeat(featName, featsCatalogue, ruleset)
    : null;
  const featStatConfig = featEntry && !isAsiPick ? getFeatStatChoiceConfig(featEntry) : null;
  let featStatModifiers;
  if (isAsiPick) {
    featStatModifiers = {};
    for (const key of [asiFirst, asiSecond]) {
      if (key) featStatModifiers[key] = (featStatModifiers[key] || 0) + 1;
    }
  } else if (featStatConfig?.hasCatalogAsi) {
    featStatModifiers = statChoiceToModifiers(featStatChoice);
  }
  const featInput = asiDue && featName.trim()
    ? { name: featName.trim(), entry: featEntry || undefined, statModifiers: featStatModifiers }
    : null;
  const baseScores = getEffectiveAbilities(character.sheet?.abilities || character.abilities || {}, character.sheet?.feats || []);

  const buildPlan = () =>
    planLevelUp({
      character,
      classRecord,
      className: targetClassName,
      subclass: pickedSubclass,
      hpGain,
      feat: featInput,
      skillPicks,
      optionPicks,
    });

  // Multiclassing asks for 13 in the new class's and every current class's primary ability (advice, not a block)
  const isNewClassTarget = levelUpTarget === '__new_class__' && classes.length > 0;
  const multiclassNeeds = isNewClassTarget ? getMulticlassRequirementText(targetClassName) : '';
  const multiclassCheck = isNewClassTarget
    ? checkMulticlassRequirements({ classes, newClassName: targetClassName, abilities: baseScores })
    : { met: true, unmet: [] };

  const handleNext = () => {
    if (totalLevel >= 20) return;
    setDieDraft(String(averageDie));
    setHpMethod('avg');
    setIsEditingDie(false);
    setMiscDraft(String(getHpMiscBonus(character.sheet || {}, targetClassName)));
    setFeatName('');
    setAsiFirst('');
    setAsiSecond('');
    setFeatStatChoice('none');
    setSkillPicks({});
    setOptionPicks({});
    setStep('review');
  };

  const handleHpMethod = (method) => {
    setIsEditingDie(false);
    setHpMethod(method);
    if (method === 'max') setDieDraft(String(hitDie));
    else if (method === 'avg') setDieDraft(String(averageDie));
    else {
      setDieDraft(String(Math.floor(Math.random() * hitDie) + 1));
      setSpinToken((t) => t + 1);
    }
  };

  const handlePickFeat = (name) => {
    setFeatName(name);
    setAsiFirst('');
    setAsiSecond('');
    const entry = buildFeatOptions(featsCatalogue, ruleset, { pinAsi: true, levelUp: totalLevel + 1 })
      .find((f) => f.name.toLowerCase() === String(name).toLowerCase());
    setFeatStatChoice(entry ? getFeatStatChoiceConfig(entry).defaultChoice : 'none');
  };

  const handlePerformLevelUp = () => {
    if (totalLevel >= 20) {
      onClose();
      return;
    }

    const { next } = buildPlan();

    if (isSubclassEligible && !pickedSubclass) {
      const subclassTaskId = `subclass-${targetClassName}-${reqSubclassLevel}`;
      const checklist = { ...(next.levelUpChecklist || {}) };
      delete checklist[subclassTaskId];
      next.levelUpChecklist = checklist;
    }

    let finalChar = next;
    const finalSubclass = pickedSubclass || currentClassSubclass;
    if (finalSubclass) {
      const subObj = availableSubclasses.find(
        (s) => s.name === finalSubclass || s.shortName === finalSubclass
      );
      const prevNotesCount = Array.isArray(next.sheet?.notes) ? next.sheet.notes.length : 0;
      finalChar = autoAddSubclassNote({
        character: next,
        className: targetClassName,
        subclassName: finalSubclass,
        subclassObj: subObj,
      });
      const nextNotesCount = Array.isArray(finalChar.sheet?.notes) ? finalChar.sheet.notes.length : 0;
      if (nextNotesCount > prevNotesCount) {
        onShowToast?.(`Added ${finalSubclass} features to Notes`, 'success');
      }
    }

    onConfirmLevelUp(finalChar);
    onClose();
  };

  const handleSelectGuideClass = (clsItem) => {
    setGuideClass(clsItem.className);
    setGuideClassLevel(clsItem.level);
  };

  const checklistTasks = getLevelUpChecklist({
    className: guideClass,
    classLevel: guideClassLevel,
    totalLevel,
    conMod,
    ruleset,
  });

  const checklistState = character.levelUpChecklist || {};

  const handleToggleTask = (taskId) => {
    const nextState = {
      ...checklistState,
      [taskId]: !checklistState[taskId],
    };
    onUpdateCharacter({
      ...character,
      levelUpChecklist: nextState,
    });
  };

  const handleDismissAll = () => {
    const nextState = { ...checklistState };
    for (const task of checklistTasks) {
      if (task.type !== 'passive') {
        nextState[task.id] = true;
      }
    }
    onUpdateCharacter({
      ...character,
      levelUpChecklist: nextState,
    });
    onClose();
  };

  const summary = mode === 'levelup' && step === 'review' ? buildPlan().summary : null;
  const visibleChoices = (summary?.choices || []).filter((t) => !(asiDue && t.id.startsWith('asi-')));

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in overscroll-contain">
      <div className="bg-dnd-card rounded-2xl p-4 sm:p-5 max-w-md w-full shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-white/5">
          <div className="flex items-center space-x-2">
            {mode === 'levelup' ? (
              <ArrowUpCircle size={18} className="text-dnd-gold" />
            ) : (
              <ListChecks size={18} className="text-dnd-gold" />
            )}
            <h3 className="text-sm sm:text-base font-bold text-dnd-ivory font-display">
              {mode === 'levelup' ? 'Level Up!' : 'Level-Up Checklist'}
            </h3>
            {mode === 'levelup' && step === 'review' && (
              <span className="text-xs text-slate-400 ml-1 font-normal">
                {targetClassName} Lvl {nextLevel}
              </span>
            )}
            {mode === 'guide' && (
              <span className="text-xs text-slate-400 ml-1 font-normal">
                {guideClass} Lvl {guideClassLevel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-200 transition-colors"
            title="Close"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Mode 1, Step 1: Class Selection */}
        {mode === 'levelup' && step === 'class' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-300 font-medium">
              Choose Class for Level {totalLevel + 1}:
            </p>

            <div className="space-y-2">
              {/* Existing classes */}
              {classes.map((c) => (
                <label
                  key={c.className}
                  className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all text-xs ${
                    levelUpTarget === c.className
                      ? 'bg-dnd-panel shadow-sm ring-1 ring-white/20 text-dnd-ivory'
                      : 'bg-dnd-panel/40 text-slate-300 hover:bg-dnd-panel/70'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <input
                      type="radio"
                      name="levelUpClassChoice"
                      value={c.className}
                      checked={levelUpTarget === c.className}
                      onChange={() => setLevelUpTarget(c.className)}
                      className="text-dnd-gold focus:ring-0 cursor-pointer"
                    />
                    <span className="font-semibold text-slate-100">{c.className}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">
                    Lvl {c.level} → <span className="text-dnd-gold font-bold">Lvl {c.level + 1}</span>
                  </span>
                </label>
              ))}

              {/* Multiclass into new class option */}
              {unselectedClasses.length > 0 && totalLevel < 20 && (
                <label
                  className={`flex flex-col gap-2 p-2.5 rounded-lg cursor-pointer transition-all text-xs ${
                    levelUpTarget === '__new_class__'
                      ? 'bg-dnd-panel shadow-sm ring-1 ring-white/20 text-dnd-ivory'
                      : 'bg-dnd-panel/40 text-slate-300 hover:bg-dnd-panel/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <input
                        type="radio"
                        name="levelUpClassChoice"
                        value="__new_class__"
                        checked={levelUpTarget === '__new_class__'}
                        onChange={() => setLevelUpTarget('__new_class__')}
                        className="text-dnd-gold focus:ring-0 cursor-pointer"
                      />
                      <span className="font-semibold text-slate-100">+ New Class (Multiclass)</span>
                    </div>
                    <span className="text-[11px] text-dnd-gold font-bold">Lvl 1</span>
                  </div>

                  {levelUpTarget === '__new_class__' && (
                    <select
                      value={newMulticlassChoice}
                      onChange={(e) => setNewMulticlassChoice(e.target.value)}
                      className="mt-1 w-full bg-dnd-card rounded px-2.5 py-1 text-xs text-slate-100 focus:outline-none cursor-pointer"
                      aria-label="Select new multiclass"
                    >
                      {unselectedClasses.map((cls) => (
                        <option key={cls} value={cls} className="bg-dnd-panel">
                          {cls}
                        </option>
                      ))}
                    </select>
                  )}
                  {levelUpTarget === '__new_class__' && multiclassNeeds && (
                    <p data-testid="multiclass-requirements" className="text-[11px] leading-snug text-slate-400">
                      {targetClassName} Needs {multiclassNeeds}
                      {!multiclassCheck.met && (
                        <span className="block text-amber-400">
                          Not Met: {multiclassCheck.unmet.map((u) => `${u.className} (${u.have})`).join(', ')}
                        </span>
                      )}
                    </p>
                  )}
                </label>
              )}
            </div>

            {/* Subclass Selection Prompt when leveling to or beyond subclass level */}
            {isSubclassEligible && (
              <div className="p-3 rounded-xl bg-dnd-panel/60 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <CompassRoseIcon size={13} className="text-dnd-gold shrink-0" />
                    <span className="text-xs font-bold text-dnd-gold">
                      Choose {getSubclassLabel(targetClassName)}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-medium bg-dnd-card/80 px-1.5 py-0.5 rounded shadow-sm">
                    Level {reqSubclassLevel}+
                  </span>
                </div>

                <p className="text-[11px] text-slate-300 leading-snug">
                  {nextLevel === reqSubclassLevel
                    ? `You've unlocked your subclass! Select your ${getSubclassLabel(targetClassName)}:`
                    : `You haven't chosen your ${getSubclassLabel(targetClassName)} yet. Select it now to get its features so far:`}
                </p>

                <select
                  aria-label={`Select ${getSubclassLabel(targetClassName)}`}
                  value={isCustomSubclass ? '__custom__' : (chosenSubclass || '')}
                  onChange={(e) => {
                    if (e.target.value === '__custom__') {
                      setIsCustomSubclass(true);
                    } else {
                      setIsCustomSubclass(false);
                      setChosenSubclass(e.target.value);
                    }
                  }}
                  className="w-full bg-dnd-card rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 cursor-pointer shadow-sm"
                >
                  <option value="" className="bg-dnd-panel">-- Select Subclass --</option>
                  {availableSubclasses.map((s) => (
                    <option key={s.id || `${s.name}-${s.source}`} value={s.name} className="bg-dnd-panel">
                      {s.name} {s.source ? `(${s.source})` : ''}
                    </option>
                  ))}
                  <option value="__custom__" className="bg-dnd-panel">+ Custom / Other Subclass</option>
                </select>

                {isCustomSubclass && (
                  <input
                    type="text"
                    placeholder="Custom subclass name..."
                    value={customSubclassText}
                    onChange={(e) => setCustomSubclassText(e.target.value)}
                    className="w-full bg-dnd-card rounded-lg px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 placeholder:text-slate-500"
                    aria-label="Custom Subclass Name"
                  />
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2">
              {character.levelUpUndo ? (
                <button
                  type="button"
                  onClick={handleUndoClick}
                  aria-label={undoArmed ? `Click again to undo level up (${character.levelUpUndo.label})` : `Undo Level Up (${character.levelUpUndo.label})`}
                  title={undoArmed ? `Click again to undo level up (${character.levelUpUndo.label})` : `Restore the character as it was before ${character.levelUpUndo.label}`}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    undoArmed
                      ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
                      : 'text-slate-400 bg-dnd-panel/40 hover:bg-dnd-panel'
                  }`}
                >
                  <Undo2 size={13} />
                  Undo Level Up
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg bg-dnd-panel/60 hover:bg-dnd-panel text-slate-300 text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={totalLevel >= 20}
                  className="flex items-center px-3.5 py-1.5 rounded-lg bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 font-semibold text-xs transition-colors shadow disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight size={13} className="ml-0.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mode 1, Step 2: Review */}
        {mode === 'levelup' && step === 'review' && summary && (
          <div className="space-y-3">
            <div className="space-y-3 max-h-[55vh] overflow-y-auto p-1">
              {/* Hit Points */}
              <div className="p-3 rounded-xl bg-dnd-panel/60 space-y-3">
                <span className="flex items-center gap-1.5 text-xs font-bold text-dnd-gold">
                  <Heart size={13} />
                  Hit Points
                </span>

                {/* Current -> Next Level */}
                <div className="flex items-center justify-center gap-4 text-center">
                  <div className="w-20 space-y-0.5">
                    <div className="text-2xl font-bold text-slate-300 tabular-nums">{summary.hp.from}</div>
                    <div className="text-[11px] text-slate-400">Current Max</div>
                  </div>
                  <div className="flex flex-col items-center text-dnd-gold -mt-4">
                    <span data-testid="hp-increase" className="text-xs font-bold tabular-nums">
                      +<SlotNumber value={summary.hp.to - summary.hp.from} spinToken={spinToken} />
                    </span>
                    <ArrowRight size={22} />
                  </div>
                  <div className="w-20 space-y-0.5">
                    <div data-testid="hp-next-level" className="text-2xl font-bold text-dnd-gold tabular-nums">
                      <SlotNumber value={summary.hp.to} spinToken={spinToken} />
                    </div>
                    <div className="text-[11px] text-slate-400">Next Level Max</div>
                  </div>
                </div>

                {/* HP Increase = die + CON + misc */}
                <div className="pt-2 border-t border-white/5 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-300 text-center">HP Increase</div>
                  <div className="flex items-start justify-center gap-1.5 text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      {isEditingDie ? (
                        <input
                          type="number"
                          min={1}
                          max={hitDie}
                          inputMode="numeric"
                          autoFocus
                          value={dieDraft}
                          onChange={(e) => setDieDraft(e.target.value)}
                          onFocus={(e) => e.target.select()}
                          onBlur={() => {
                            setIsEditingDie(false);
                            setHpMethod('custom');
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
                          }}
                          aria-label="Hit Die Roll"
                          className="w-12 h-9 bg-dnd-card rounded-lg text-lg font-bold text-center text-dnd-ivory tabular-nums focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEditingDie(true)}
                          aria-label="Edit Hit Die Roll"
                          title="Rolled a real die? Click to type it in"
                          className="w-12 h-9 bg-dnd-card rounded-lg text-lg font-bold text-center text-dnd-ivory tabular-nums shadow-sm hover:bg-dnd-card/70 transition-colors"
                        >
                          <SlotNumber value={dieValue} spinToken={spinToken} />
                        </button>
                      )}
                      <span className="text-[10px] text-slate-400">d{hitDie} Roll</span>
                    </div>
                    <span className="h-9 flex items-center text-slate-500">+</span>
                    <div className="flex flex-col items-center gap-0.5">
                      <div data-testid="hp-con-mod" className="w-12 h-9 flex items-center justify-center text-lg font-semibold text-slate-300 tabular-nums">
                        {formatModifier(conMod)}
                      </div>
                      <span className="text-[10px] text-slate-400">CON Mod</span>
                    </div>
                    <span className="h-9 flex items-center text-slate-500">+</span>
                    <div className="flex flex-col items-center gap-0.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={miscDraft}
                        onChange={(e) => setMiscDraft(e.target.value)}
                        onFocus={(e) => e.target.select()}
                        aria-label="Misc Bonus"
                        title="Extra HP per level (Tough +2, Dwarven Toughness +1)"
                        className="w-12 h-9 bg-dnd-card rounded-lg text-lg font-semibold text-center text-slate-100 tabular-nums focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <span className="text-[10px] text-slate-400">Misc Bonus</span>
                    </div>
                    <span className="h-9 flex items-center text-slate-500">=</span>
                    <div className="flex flex-col items-center gap-0.5">
                      <div className="w-12 h-9 flex items-center justify-center text-lg font-bold text-dnd-gold tabular-nums">
                        +<SlotNumber value={hpGain} spinToken={spinToken} />
                      </div>
                      <span className="text-[10px] text-slate-400">Per Level</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-1.5">
                    {[
                      { key: 'max', label: 'Max', title: `Take the max (${hitDie})` },
                      { key: 'avg', label: 'Avg', title: `Take the average (${averageDie})` },
                      { key: 'roll', label: 'Roll', title: `Roll 1d${hitDie}` },
                    ].map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => handleHpMethod(m.key)}
                        title={m.title}
                        className={`min-w-[3.5rem] px-2.5 py-1 rounded-lg text-xs transition-colors ${
                          hpMethod === m.key
                            ? 'bg-dnd-gold text-slate-950 font-semibold shadow-sm'
                            : 'bg-dnd-card text-slate-300 hover:bg-dnd-card/70'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(summary.hp.conBonus !== 0 || summary.hp.featBonus > 0 || summary.hp.featureBonus > 0) && (
                  <p className="text-[11px] text-slate-400 text-center">
                    {summary.hp.conBonus !== 0 && <>{summary.hp.conBonus > 0 ? '+' : ''}{summary.hp.conBonus} from the higher CON (every level). </>}
                    {summary.hp.featBonus > 0 && <>+{summary.hp.featBonus} from Tough (every level). </>}
                    {summary.hp.featureBonus > 0 && <>+{summary.hp.featureBonus} from Draconic Resilience (every Sorcerer level).</>}
                  </p>
                )}
              </div>

              {asiDue && (
                <ReviewSection icon={ArrowUpCircle} title="Ability Score Improvement or Feat">
                  <li>
                    <FeatCombobox
                      value={featName}
                      onChange={handlePickFeat}
                      options={featOptions}
                      buttonLabel="Select ASI or Feat"
                      inputLabel="ASI or Feat"
                      placeholderText="Choose ASI or Feat"
                      className="relative"
                    />
                  </li>
                  {isAsiPick && (
                    <li className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: 'First Ability Increase', value: asiFirst, set: setAsiFirst, other: asiSecond },
                          { label: 'Second Ability Increase', value: asiSecond, set: setAsiSecond, other: asiFirst },
                        ].map((sel) => (
                          <select
                            key={sel.label}
                            aria-label={sel.label}
                            value={sel.value}
                            onChange={(e) => sel.set(e.target.value)}
                            className="w-full bg-dnd-panel rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 cursor-pointer shadow-sm"
                          >
                            <option value="" className="bg-dnd-panel">+1 to…</option>
                            {ABILITY_KEYS.map((k) => {
                              // An ASI cannot raise a score above 20
                              const atCap = baseScores[k] + (sel.other === k ? 1 : 0) >= 20;
                              return (
                                <option key={k} value={k} disabled={atCap && sel.value !== k} className="bg-dnd-panel">
                                  +1 {k.toUpperCase()} ({baseScores[k]}{atCap ? ', Max 20' : ''})
                                </option>
                              );
                            })}
                          </select>
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-400">Pick the same ability twice for +2.</p>
                    </li>
                  )}
                  {featStatConfig?.hasCatalogAsi && (
                    <li>
                      <select
                        aria-label="Feat Ability Increase"
                        value={featStatChoice}
                        onChange={(e) => setFeatStatChoice(e.target.value)}
                        className="w-full bg-dnd-panel rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 cursor-pointer shadow-sm"
                      >
                        {featStatConfig.options.map((o) => (
                          <option key={o.value} value={o.value} className="bg-dnd-panel">
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  )}
                  {featStatModifiers && Object.keys(featStatModifiers).length > 0 && (
                    <li className="flex flex-wrap gap-x-3 text-slate-300">
                      {Object.entries(featStatModifiers).map(([k, v]) => (
                        <span key={k}>
                          {k.toUpperCase()} {baseScores[k]} → {baseScores[k] + v}
                        </span>
                      ))}
                    </li>
                  )}
                  {featEntry?.typeLine && !isAsiPick && (
                    <li className="text-[11px] text-slate-400">{featEntry.typeLine}</li>
                  )}
                  {!featName && (
                    <li className="text-[11px] text-slate-500">Skip it to decide later in the Level-Up Checklist.</li>
                  )}
                </ReviewSection>
              )}

              {summary.multiclass?.proficiencies?.length > 0 && (
                <ReviewSection icon={Sparkles} title="Proficiencies Gained">
                  <li data-testid="multiclass-proficiencies" className="text-slate-100">
                    {summary.multiclass.proficiencies.join(', ')}
                  </li>
                </ReviewSection>
              )}

              {summary.skillChoices.map((choice) => {
                const picked = skillPicks[choice.name] || [];
                const what = choice.kind === 'expertise' ? 'Expertise' : 'Proficiency';
                return (
                  <ReviewSection key={choice.name} icon={Sparkles} title={choice.name}>
                    <li className="text-[11px] leading-relaxed text-slate-400 whitespace-pre-line">{choice.description}</li>
                    <li className="text-[11px] font-medium text-slate-300">
                      Choose {choice.count} Skill{choice.count > 1 ? 's' : ''} for {what} ({picked.length}/{choice.count}):
                    </li>
                    <li>
                      {choice.eligible.length > 0 ? (
                        <SkillPickChips
                          skills={choice.eligible}
                          picked={picked}
                          max={choice.count}
                          onChange={(next) => setSkillPicks((prev) => ({ ...prev, [choice.name]: next }))}
                        />
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          No eligible skills yet. Set your skill proficiencies in the sheet, then pick it from the feature.
                        </span>
                      )}
                    </li>
                    {choice.keepEntry && (
                      <li className="text-[11px] text-slate-500">The rest of {choice.name} is added to Features.</li>
                    )}
                  </ReviewSection>
                );
              })}

              {(summary.optionChoices || []).map((group) => (
                <ReviewSection key={group.parent} icon={Sparkles} title={group.parent}>
                  <li className="text-[11px] leading-relaxed text-slate-400 whitespace-pre-line">{group.description}</li>
                  <li>
                    <FeatureOptionPicker
                      group={group}
                      picked={group.picked}
                      onPick={(name) => setOptionPicks((prev) => ({ ...prev, [group.parent]: name }))}
                    />
                  </li>
                </ReviewSection>
              ))}

              {summary.newFeatures.length > 0 && (
                <ReviewSection icon={AirplaneHelix45degIcon} title="New Features">
                  {summary.newFeatures.map((f) => (
                    <li key={f.name} className="flex items-center justify-between gap-2">
                      <span className="text-slate-100">{f.name}</span>
                      {f.tracked && (
                        <span className="text-[10px] text-dnd-gold bg-dnd-card px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap">
                          {f.max} / {f.resetOn === 'SR' ? 'Short Rest' : 'Long Rest'}
                        </span>
                      )}
                    </li>
                  ))}
                </ReviewSection>
              )}

              {summary.upgradedFeatures.length > 0 && (
                <ReviewSection icon={TrendingUp} title="Improved Features">
                  {summary.upgradedFeatures.map((f) => (
                    <li key={f.name} className="text-slate-100">
                      {f.name}
                      <span className="text-slate-400"> (Level {f.level} text added)</span>
                    </li>
                  ))}
                </ReviewSection>
              )}

              {(summary.resourceChanges.length > 0 || slotChanges(summary.slots).length > 0) && (
                <ReviewSection icon={TrendingUp} title="More Uses">
                  {summary.resourceChanges.map((r) => (
                    <li key={r.name} className="flex items-center justify-between gap-2">
                      <span className="text-slate-100">{r.name}</span>
                      <span className="text-slate-400">
                        {r.from} → <span className="text-dnd-gold font-semibold">{r.to}</span>
                      </span>
                    </li>
                  ))}
                  {slotChanges(summary.slots).map((s) => (
                    <li key={s.label} className="flex items-center justify-between gap-2">
                      <span className="text-slate-100">{s.label}</span>
                      <span className="text-slate-400">
                        {s.from} → <span className="text-dnd-gold font-semibold">{s.to}</span>
                      </span>
                    </li>
                  ))}
                </ReviewSection>
              )}

              {visibleChoices.length > 0 && (
                <ReviewSection icon={ListChecks} title="Still To Choose">
                  {visibleChoices.map((t) => (
                    <li key={t.id} className="text-slate-300">
                      {t.title}
                    </li>
                  ))}
                </ReviewSection>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setStep('class')}
                className="flex items-center px-3 py-1.5 rounded-lg bg-dnd-panel/60 hover:bg-dnd-panel text-slate-300 text-xs transition-colors"
              >
                <ChevronLeft size={13} className="mr-0.5" />
                Back
              </button>
              <button
                type="button"
                onClick={handlePerformLevelUp}
                className="px-3.5 py-1.5 rounded-lg bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 font-semibold text-xs transition-colors shadow"
              >
                Level Up
              </button>
            </div>
          </div>
        )}

        {/* Mode 2: Level Guide Checklist */}
        {mode === 'guide' && (
          <div className="space-y-3">
            {/* Multiclass class tabs if character has multiple classes */}
            {classes.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                {classes.map((clsItem) => (
                  <button
                    key={clsItem.className}
                    type="button"
                    onClick={() => handleSelectGuideClass(clsItem)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      guideClass === clsItem.className
                        ? 'bg-dnd-gold text-slate-950 shadow-sm'
                        : 'bg-dnd-panel text-slate-300 hover:text-dnd-ivory'
                    }`}
                  >
                    {clsItem.className} (Lvl {clsItem.level})
                  </button>
                ))}
              </div>
            )}

            <p className="text-xs text-slate-300">
              Pending choices for your character sheet from your recent level-up:
            </p>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {checklistTasks.map((task) => {
                const isAction = task.type !== 'passive';
                const isChecked = Boolean(checklistState[task.id]);

                if (!isAction) {
                  return (
                    <div
                      key={task.id}
                      className="flex items-center space-x-3 p-3 rounded-xl bg-dnd-panel/40 select-none transition-colors"
                    >
                      <div className="w-5 flex items-center justify-center shrink-0">
                        <Info size={15} className="text-slate-400" />
                      </div>
                      <div className="space-y-0.5 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-300">
                            {task.title}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium bg-dnd-card/60 px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap">
                            {task.badge || task.category}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-400">
                          {task.description}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <label
                    key={task.id}
                    className={`flex items-center space-x-3 p-3 rounded-xl cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-dnd-panel/40 opacity-70'
                        : 'bg-dnd-panel shadow-sm hover:bg-dnd-panel/90'
                    }`}
                  >
                    <div className="w-5 flex items-center justify-center shrink-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleTask(task.id)}
                        className="w-4 h-4 rounded text-dnd-gold bg-dnd-card border-0 focus:ring-0 cursor-pointer"
                        aria-label={task.title}
                      />
                    </div>
                    <div className="space-y-0.5 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-bold ${
                            isChecked
                              ? 'line-through text-slate-400'
                              : 'text-slate-100'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="text-[10px] text-dnd-gold font-medium bg-dnd-card px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap">
                          {task.badge || task.category}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] leading-relaxed ${
                          isChecked ? 'line-through text-slate-500' : 'text-slate-300'
                        }`}
                      >
                        {task.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/5">
              {checklistTasks.some((t) => t.type !== 'passive') && (
                <button
                  type="button"
                  onClick={handleDismissAll}
                  className="text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                  title="Mark all current tasks as done"
                >
                  Dismiss All
                </button>
              )}
              <div className="flex items-center space-x-2 ml-auto">
                <span className="text-[11px] text-slate-400">
                  {checklistTasks.filter((t) => t.type !== 'passive' && checklistState[t.id]).length} of{' '}
                  {checklistTasks.filter((t) => t.type !== 'passive').length} Done
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center px-3.5 py-1.5 rounded-lg bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 font-semibold text-xs transition-colors shadow cursor-pointer"
                >
                  <Check size={13} className="mr-1" />
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
