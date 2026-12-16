import React, { useState, useEffect, useRef } from 'react';
import { UserPen, Check, X, Plus, ArrowUpCircle, ChevronDown, UserRound, Users, Camera, User, FingerprintPattern, Footprints, AlertCircle, Snowflake, Pencil, Shell, Info } from 'lucide-react';
import CharacterManagerModal from '../Header/CharacterManagerModal';
import NumericDraftInput from '../Common/NumericDraftInput';
import SmoothSize from '../Common/SmoothSize';
import { SteppedTextarea, getLineBucket } from './ItemsCard';
import LevelUpModal from '../Modal/LevelUpModal';
import { getCharacterClasses, getTotalCharacterLevel } from '../../utils/spellSlots';
import { getPendingLevelUpTasks } from '../../utils/levelUpRules';
import { normalizeSpeeds } from '../../utils/storage';
import { OPTIONAL_SPEED_TYPES } from '../../utils/dndCalculations';
import { loadBuilderData } from '../../utils/builderData';
import { autoAddSubclassNote } from '../../utils/subclassNotes';
import useAutoScrollOnExpand from '../../hooks/useAutoScrollOnExpand';
import ImageCropModal from '../Modal/ImageCropModal';

function getDisplaySubclass(clsItem, idx, identity) {
  return clsItem?.subclass || (idx === 0 ? identity?.subclass || '' : '');
}

function dedupeSubclassesByName(subclasses, ruleset) {
  const byName = new Map();
  for (const sub of subclasses || []) {
    if (!sub?.name) continue;
    const existing = byName.get(sub.name);
    if (!existing || (ruleset === '2024' && sub.source === 'XPHB' && existing.source !== 'XPHB')) {
      byName.set(sub.name, sub);
    }
  }
  return Array.from(byName.values());
}

function CharacterSheetHeader({
  character,
  profiles = [],
  onUpdateCharacter,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onExport,
  onImport,
  onShowToast,
}) {
  const portraitInputRef = useRef(null);

  const [isEditing, setIsEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(character?.name || '');
  const [allClasses, setAllClasses] = useState([]);
  const [customSubclassMode, setCustomSubclassMode] = useState({});
  const [showManagerModal, setShowManagerModal] = useState(false);
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const [levelUpModalMode, setLevelUpModalMode] = useState('levelup');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const headerAccordionRef = useAutoScrollOnExpand(!isCollapsed);

  const headerRowRef = useRef(null);
  const nameRef = useRef(null);
  const levelRef = useRef(null);
  const actionsRef = useRef(null);
  const [levelMode, setLevelMode] = useState('full'); // 'full' | 'short' | 'none'
  const [showButtonText, setShowButtonText] = useState(true);

  const classes = getCharacterClasses(character);
  const totalLevel = Number.isFinite(getTotalCharacterLevel(character))
    ? getTotalCharacterLevel(character)
    : 0;

  const pendingTasks = getPendingLevelUpTasks(character);
  const pendingCount = pendingTasks.length;

  const sheet = character?.sheet || {};
  const identity = sheet.identity || { race: '', subclass: '', background: '', portrait: '', lore: '' };
  const vitals = sheet.vitals || {};
  const speeds = normalizeSpeeds(vitals);
  const speedNotes =
    vitals.speedNotes && typeof vitals.speedNotes === 'object' && !Array.isArray(vitals.speedNotes)
      ? vitals.speedNotes
      : {};
  const latestSpeedNotesRef = useRef(speedNotes);
  latestSpeedNotesRef.current = speedNotes;
  const [isAddingSpeed, setIsAddingSpeed] = useState(false);
  const [newSpeedType, setNewSpeedType] = useState('fly');
  const [customSpeedLabel, setCustomSpeedLabel] = useState('');
  const [newSpeedValue, setNewSpeedValue] = useState('30');
  const [expandedSpeedNoteKey, setExpandedSpeedNoteKey] = useState(null);
  const [editingSpeedNoteKey, setEditingSpeedNoteKey] = useState(null);
  const [speedNoteDraft, setSpeedNoteDraft] = useState('');

  const getSpeedLabel = (key) => {
    const typeDef = OPTIONAL_SPEED_TYPES.find((t) => t.key === key);
    return typeDef ? typeDef.label : key.charAt(0).toUpperCase() + key.slice(1);
  };

  const availableSpeedTypes = OPTIONAL_SPEED_TYPES.filter((t) => speeds[t.key] === undefined);

  const handleUpdateSpeed = (key, val) => {
    const nextSpeeds = { ...speeds };
    const nextSpeedNotes = { ...latestSpeedNotesRef.current };
    const isRemoving = val === null || val === undefined;
    if (isRemoving) {
      delete nextSpeeds[key];
      delete nextSpeedNotes[key];
      latestSpeedNotesRef.current = nextSpeedNotes;
      if (expandedSpeedNoteKey === key) {
        setExpandedSpeedNoteKey(null);
      }
      if (editingSpeedNoteKey === key) {
        setEditingSpeedNoteKey(null);
        setSpeedNoteDraft('');
      }
    } else {
      nextSpeeds[key] = Math.max(0, Number(val) || 0);
    }
    onUpdateCharacter?.({
      ...character,
      sheet: {
        ...sheet,
        vitals: {
          ...vitals,
          speed: nextSpeeds.walk ?? 30,
          speeds: nextSpeeds,
          ...(isRemoving ? { speedNotes: nextSpeedNotes } : {}),
        },
      },
    });
  };

  const handleUpdateSpeedNote = (key, text) => {
    if (!key) return;
    const trimmed = (text ?? '').trim();
    const baseNotes = latestSpeedNotesRef.current;
    const current = (typeof baseNotes[key] === 'string' ? baseNotes[key] : '').trim();
    if (trimmed === current) return;
    const nextNotes = { ...baseNotes };
    if (trimmed) {
      nextNotes[key] = trimmed;
    } else {
      delete nextNotes[key];
      if (expandedSpeedNoteKey === key) {
        setExpandedSpeedNoteKey(null);
      }
    }
    latestSpeedNotesRef.current = nextNotes;
    onUpdateCharacter?.({
      ...character,
      sheet: {
        ...sheet,
        vitals: {
          ...vitals,
          speedNotes: nextNotes,
        },
      },
    });
  };

  const handleCommitSpeedNote = () => {
    if (!editingSpeedNoteKey) return;
    const key = editingSpeedNoteKey;
    setEditingSpeedNoteKey(null);
    handleUpdateSpeedNote(key, speedNoteDraft);
  };

  const handleSaveSpeed = (e) => {
    e.preventDefault();
    let key = newSpeedType;
    if (newSpeedType === 'custom') {
      const cleanKey = customSpeedLabel.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      if (!cleanKey) return;
      key = cleanKey;
    }
    if (!key) return;
    handleUpdateSpeed(key, Math.max(0, Number(newSpeedValue) || 30));
    setIsAddingSpeed(false);
    setCustomSpeedLabel('');
  };

  const [activeSubPanel, setActiveSubPanel] = useState(null); // null | 'lore' | 'traits'
  const lastSubPanelRef = useRef('lore');
  if (activeSubPanel) {
    lastSubPanelRef.current = activeSubPanel;
  }
  const displayedSubPanel = activeSubPanel || lastSubPanelRef.current;
  const isLoreOpen = activeSubPanel === 'lore';
  const isTraitsOpen = activeSubPanel === 'traits';

  const loreRef = useAutoScrollOnExpand(activeSubPanel !== null);
  const [isEditingLore, setIsEditingLore] = useState(false);
  const [loreDraft, setLoreDraft] = useState(identity.lore || '');

  const [isEditingTraits, setIsEditingTraits] = useState(false);
  const [traitsDraft, setTraitsDraft] = useState({
    personalityTraits: identity.personalityTraits || '',
    ideals: identity.ideals || '',
    bonds: identity.bonds || '',
    flaws: identity.flaws || '',
  });

  useEffect(() => {
    setLoreDraft(identity.lore || '');
    setIsEditingLore(false);
  }, [character?.id, identity.lore]);

  useEffect(() => {
    setTraitsDraft({
      personalityTraits: identity.personalityTraits || '',
      ideals: identity.ideals || '',
      bonds: identity.bonds || '',
      flaws: identity.flaws || '',
    });
    setIsEditingTraits(false);
  }, [
    character?.id,
    identity.personalityTraits,
    identity.ideals,
    identity.bonds,
    identity.flaws,
  ]);

  const handleSaveLore = () => {
    handleIdentityChange('lore', loreDraft);
    setIsEditingLore(false);
  };

  const handleCancelLore = () => {
    setLoreDraft(identity.lore || '');
    setIsEditingLore(false);
  };

  const handleSaveTraits = () => {
    onUpdateCharacter?.({
      ...character,
      sheet: {
        ...sheet,
        identity: {
          ...identity,
          personalityTraits: traitsDraft.personalityTraits,
          ideals: traitsDraft.ideals,
          bonds: traitsDraft.bonds,
          flaws: traitsDraft.flaws,
        },
      },
    });
    setIsEditingTraits(false);
  };

  const handleCancelTraits = () => {
    setTraitsDraft({
      personalityTraits: identity.personalityTraits || '',
      ideals: identity.ideals || '',
      bonds: identity.bonds || '',
      flaws: identity.flaws || '',
    });
    setIsEditingTraits(false);
  };

  useEffect(() => {
    setNameDraft(character?.name || '');
    setIsEditingLore(false);
    setIsEditingTraits(false);
    setIsEditing(false);
    setExpandedSpeedNoteKey(null);
    setEditingSpeedNoteKey(null);
    setSpeedNoteDraft('');
  }, [character?.id]);

  useEffect(() => {
    if (!isEditing && character) {
      setNameDraft(character.name);
    }
  }, [character?.name, isEditing]);

  const handleSaveEdit = () => {
    const trimmed = nameDraft.trim();
    if (trimmed && character && trimmed !== character.name) {
      onUpdateCharacter?.({ ...character, name: trimmed });
    }
    setEditingSpeedNoteKey(null);
    setSpeedNoteDraft('');
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setNameDraft(character?.name || '');
    setEditingSpeedNoteKey(null);
    setSpeedNoteDraft('');
    setIsEditing(false);
  };

  const isSimulacrumActive = Boolean(character?.simulacrum?.active);

  const handleToggleSimulacrum = () => {
    if (!character) return;
    const currentSim = character.simulacrum || {};
    const nextActive = !isSimulacrumActive;

    let vitals = currentSim.vitals;
    if (!vitals) {
      const casterVitals = character.sheet?.vitals || {};
      const baseMax = Number.isFinite(casterVitals.hpMax) ? casterVitals.hpMax : 10;
      const hpMaxBuff = Number.isFinite(casterVitals.hpMaxBuff) ? casterVitals.hpMaxBuff : 0;
      const halfHp = Math.max(1, Math.floor((baseMax + hpMaxBuff) / 2));
      vitals = {
        hpCurrent: halfHp,
        hpMax: halfHp,
        hpMaxBuff: 0,
        hpTemp: 0,
        ac: casterVitals.ac ?? 10,
        acBonus: casterVitals.acBonus ?? 0,
        acFormula: casterVitals.acFormula ?? '',
        initiativeOverride: casterVitals.initiativeOverride ?? null,
        initiativeBonus: casterVitals.initiativeBonus ?? 0,
        spellcastingAbility: casterVitals.spellcastingAbility || 'int',
        spellAttackOverride: casterVitals.spellAttackOverride ?? null,
        spellAttackBonus: casterVitals.spellAttackBonus ?? 0,
        spellDcOverride: casterVitals.spellDcOverride ?? null,
        spellDcBonus: casterVitals.spellDcBonus ?? 0,
      };
    }

    const trimmed = nameDraft.trim();
    const updatedName = (isEditing && trimmed && trimmed !== character.name) ? trimmed : character.name;

    onUpdateCharacter?.({
      ...character,
      name: updatedName,
      simulacrum: {
        ...currentSim,
        active: nextActive,
        vitals,
        customSlots: currentSim.customSlots || {},
        slotsUsed: currentSim.slotsUsed || {},
      },
    });
  };

  const handleIdentityChange = (field, value) => {
    const nextChar = {
      ...character,
      sheet: {
        ...sheet,
        identity: {
          ...identity,
          [field]: value,
        },
      },
    };
    onUpdateCharacter?.(nextChar);
  };

  const [cropModalState, setCropModalState] = useState({ isOpen: false, imageSrc: '' });

  const handlePortraitUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result;
      if (src && typeof src === 'string') {
        setCropModalState({ isOpen: true, imageSrc: src });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyCrop = (croppedUrl) => {
    handleIdentityChange('portrait', croppedUrl);
    setCropModalState({ isOpen: false, imageSrc: '' });
  };

  // ponytail: prioritize character name: drop button text first, then shorten/hide level label, so character name avoids culling
  useEffect(() => {
    if (isCollapsed) return;
    const row = headerRowRef.current;
    if (!row) return;

    let naturalLevelFullWidth = 100;
    let naturalLevelShortWidth = 40;
    let naturalBtnTextWidth = 65;
    const actionsIconOnlyWidth = 75;

    const checkFit = () => {
      const rowWidth = row.clientWidth;
      if (!rowWidth) return;

      const nameWidth = nameRef.current?.scrollWidth || 0;
      const currentLevelWidth = levelRef.current?.offsetWidth || 0;
      if (currentLevelWidth > 60) naturalLevelFullWidth = currentLevelWidth;
      else if (currentLevelWidth > 0) naturalLevelShortWidth = currentLevelWidth;

      const actionsWidth = actionsRef.current?.offsetWidth || 0;
      const actionsFullWidth = showButtonText ? actionsWidth : actionsIconOnlyWidth + naturalBtnTextWidth;
      const actionsMinIconWidth = showButtonText ? Math.max(actionsIconOnlyWidth, actionsWidth - naturalBtnTextWidth) : actionsWidth;

      const gapBudget = 24;

      // Stage 1: Ample space -> show Character Name, full "Character Level X", and "Level Up" button text
      const fullWidthNeeded = nameWidth + naturalLevelFullWidth + actionsFullWidth + gapBudget;
      if (rowWidth >= fullWidthNeeded) {
        setLevelMode('full');
        setShowButtonText(true);
        return;
      }

      // Stage 2: Squeeze begins -> Drop button text first to preserve character name and full level
      const withoutBtnTextNeeded = nameWidth + naturalLevelFullWidth + actionsMinIconWidth + gapBudget;
      if (rowWidth >= withoutBtnTextNeeded) {
        setLevelMode('full');
        setShowButtonText(false);
        return;
      }

      // Stage 3: Squeeze continues -> Shorten level badge from "Character Level X" to "Lvl X"
      const withShortLevelNeeded = nameWidth + naturalLevelShortWidth + actionsMinIconWidth + 16;
      if (rowWidth >= withShortLevelNeeded) {
        setLevelMode('short');
        setShowButtonText(false);
        return;
      }

      // Stage 4: Squeeze continues -> Hide level badge completely (class pills below show class & level)
      const minIconNeeded = nameWidth + actionsMinIconWidth + 12;
      if (rowWidth >= minIconNeeded) {
        setLevelMode('none');
        setShowButtonText(false);
        return;
      }

      // Stage 5: Extreme squeeze -> All optional text hidden, icons only; name truncates
      setLevelMode('none');
      setShowButtonText(false);
    };

    checkFit();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(checkFit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [character?.name, totalLevel, isCollapsed, isEditing, showButtonText, levelMode]);

  useEffect(() => {
    setCustomSubclassMode({});
  }, [character?.id]);

  useEffect(() => {
    if (!isEditing) {
      setCustomSubclassMode({});
      return;
    }
    if (allClasses.length > 0) return;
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
  }, [isEditing, allClasses.length]);

  const handleSetClassSubclass = (index, val, subclassObj = null) => {
    const targetClass = classes[index];
    const newClasses = classes.map((c, i) => (i === index ? { ...c, subclass: val } : c));
    let nextChar = {
      ...character,
      classes: newClasses,
    };
    if (index === 0) {
      nextChar.sheet = {
        ...sheet,
        identity: {
          ...identity,
          subclass: val,
        },
      };
    }
    if (subclassObj && val && targetClass) {
      nextChar = autoAddSubclassNote({
        character: nextChar,
        className: targetClass.className,
        subclassName: val,
        subclassObj,
      });
    }
    onUpdateCharacter?.(nextChar);
  };

  const handleOpenLevelUpModal = () => {
    setLevelUpModalMode('levelup');
    setShowLevelUpModal(true);
  };

  const handleOpenGuideModal = () => {
    setLevelUpModalMode('guide');
    setShowLevelUpModal(true);
  };

  if (!character) return null;

  return (
    <div ref={headerAccordionRef} className="relative p-3 rounded-lg bg-dnd-panel transition-all">
      <div className="flex items-center gap-2 max-md:min-h-[21px]">
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex items-center space-x-1.5 text-left group focus:outline-none"
          aria-label={isCollapsed ? 'Expand Character' : 'Collapse Character'}
          title={isCollapsed ? 'Click to expand character' : 'Click to collapse character'}
        >
          <UserRound size={14} className="text-dnd-gold group-hover:scale-110 transition-transform" />
          <h3 className="text-xs font-semibold text-slate-200 group-hover:text-dnd-gold-light transition-colors">Character</h3>
          <ChevronDown size={13} className={`text-slate-400 group-hover:text-slate-200 transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`} />
        </button>
      </div>

      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${
          !isCollapsed ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="pt-2 space-y-2.5">
            <div className="character-profile-card w-full rounded-xl bg-dnd-card shadow-sm flex items-stretch overflow-hidden">
              {/* Left: Prominent Portrait Column with Gradient Fade to Right */}
              <div className="relative flex-shrink-0 w-28 sm:w-36 md:w-44 self-stretch overflow-hidden group select-none">
                {identity.portrait ? (
                  <img
                    src={identity.portrait}
                    alt={character.name}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full min-h-[110px] bg-dnd-panel/70 flex flex-col items-center justify-center text-slate-500 group-hover:text-dnd-gold transition-colors p-2 text-center">
                    <User size={32} />
                    <span className="text-[10px] mt-1 text-slate-400 font-medium">Add Portrait</span>
                  </div>
                )}

                {/* Vertical gradient on the right edge of the portrait fading into card background */}
                <div className="absolute inset-y-0 right-0 w-12 sm:w-16 bg-gradient-to-r from-transparent via-dnd-card/50 to-dnd-card pointer-events-none z-10" />

                {/* Hover overlay to change avatar with soft right gradient */}
                <button
                  type="button"
                  onClick={() => portraitInputRef.current?.click()}
                  aria-label="Upload character portrait"
                  title="Click to upload portrait (auto-compressed to 256px WebP)"
                  className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer focus:outline-none focus:opacity-100"
                >
                  <div className="flex items-center space-x-1 px-2 py-1 rounded-md bg-black/75 text-slate-200 text-[10px] shadow">
                    <Camera size={12} className="text-dnd-gold" />
                    <span>Change</span>
                  </div>
                </button>

                {isEditing && (
                  <div className="absolute bottom-2 inset-x-0 z-20 flex justify-center pointer-events-none px-2">
                    <button
                      type="button"
                      aria-label="Toggle Simulacrum"
                      aria-pressed={isSimulacrumActive}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleSimulacrum();
                      }}
                      className={`pointer-events-auto flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition-all shadow-md backdrop-blur-md cursor-pointer whitespace-nowrap ${
                        isSimulacrumActive
                          ? 'bg-cyan-950/50 text-cyan-200 hover:bg-cyan-900/70'
                          : 'bg-black/40 text-slate-200 hover:text-white hover:bg-black/60'
                      }`}
                      title={isSimulacrumActive ? 'Disable Simulacrum' : 'Enable Simulacrum'}
                    >
                      <Snowflake size={11} className={isSimulacrumActive ? 'text-cyan-400' : 'text-slate-400'} />
                      <span>Simulacrum</span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-3 w-5 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out ${
                          isSimulacrumActive ? 'bg-cyan-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-2 w-2 rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out ${
                            isSimulacrumActive ? 'translate-x-2.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  </div>
                )}

                <input
                  ref={portraitInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Portrait file input"
                  onChange={handlePortraitUpload}
                  className="hidden"
                />
              </div>

              {/* Right: Info container (Name, Level, Actions, Multiclass, Identity fields) */}
              <div className="flex-1 min-w-0 p-2.5 sm:p-3 flex flex-col justify-between space-y-2">
                {/* Row 1: Name / Level + Actions */}
                <div ref={headerRowRef} className={`flex min-w-0 items-center gap-2 ${isEditing ? 'flex-wrap' : ''}`}>
                  <div className={`flex min-w-0 items-center space-x-2.5 ${isEditing ? 'flex-wrap gap-y-1' : 'flex-1'}`}>
                    {isEditing ? (
                      <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        placeholder="Character Name"
                        autoFocus
                        className="bg-dnd-panel/70 rounded-lg px-2.5 py-0.5 text-base sm:text-lg font-bold text-slate-100 focus:outline-none focus:ring-1 focus:ring-white/20 w-44 sm:w-56 transition-colors"
                      />
                    ) : (
                      <div className={`relative inline-flex items-center min-w-0 ${pendingCount > 0 ? 'pr-4' : ''}`}>
                        <h2 ref={nameRef} className="text-base sm:text-lg font-bold text-dnd-ivory tracking-tight truncate max-md:whitespace-normal max-md:break-words min-w-0 font-display">
                          {character.name}
                        </h2>
                        {pendingCount > 0 && (
                          <button
                            type="button"
                            onClick={handleOpenGuideModal}
                            className="absolute top-0 right-0 p-0.5 text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                            title={`${pendingCount} pending choice${pendingCount > 1 ? 's' : ''} from Level ${totalLevel}`}
                            aria-label="Level-Up Checklist"
                          >
                            <AlertCircle size={12} className="hover:scale-110 transition-transform" />
                          </button>
                        )}
                      </div>
                    )}

                    {!isEditing && (
                      <span
                        ref={levelRef}
                        className={`character-level-label text-xs text-slate-400 font-normal whitespace-nowrap select-none shrink-0 ${
                          levelMode === 'none' ? 'hidden' : ''
                        }`}
                      >
                        {levelMode === 'full' ? 'Character Level' : 'Lvl'} <span className="text-dnd-gold ml-0.5 font-normal">{totalLevel}</span>
                      </span>
                    )}
                  </div>

                  {/* Actions (aligned right) */}
                  <div ref={actionsRef} className={`flex shrink-0 items-center space-x-1.5 ml-auto ${isEditing ? 'character-edit-actions' : `max-md:absolute max-md:top-3 max-md:right-3 ${isCollapsed ? 'max-md:hidden' : ''}`}`}>
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          aria-label="Save Profile"
                          onClick={handleSaveEdit}
                          className="flex items-center px-2 py-0.5 rounded-md bg-dnd-gold text-slate-950 hover:bg-dnd-gold-light text-xs font-medium transition-colors shadow-sm cursor-pointer"
                          title="Done editing profile"
                        >
                          <Check size={12} className="mr-1" />
                          Done
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel Edit Profile"
                          onClick={handleCancelEdit}
                          className="p-1 rounded-md bg-dnd-panel/80 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold transition-colors shadow-sm cursor-pointer"
                          title="Cancel editing"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowManagerModal(true)}
                          aria-label="Manage Characters"
                          title="Open character manager modal"
                          className="p-1 rounded-md bg-dnd-panel/80 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold transition-colors flex items-center justify-center cursor-pointer shadow-sm max-md:bg-dnd-hover max-md:hover:bg-dnd-hover/70"
                        >
                          <Users size={13} />
                        </button>

                        <button
                          type="button"
                          aria-label="Edit Profile"
                          onClick={() => setIsEditing(true)}
                          className="p-1 rounded-md bg-dnd-panel/80 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold transition-colors flex items-center justify-center cursor-pointer shadow-sm max-md:bg-dnd-hover max-md:hover:bg-dnd-hover/70"
                          title="Edit character profile"
                        >
                          <UserPen size={13} />
                        </button>

                        {totalLevel < 20 && (
                          <button
                            type="button"
                            onClick={handleOpenLevelUpModal}
                            aria-label="Level Up"
                            className={`flex items-center transition-colors whitespace-nowrap flex-shrink-0 cursor-pointer shadow-sm max-md:p-1 max-md:rounded-md max-md:justify-center max-md:bg-dnd-hover max-md:hover:bg-dnd-hover/70 ${
                              showButtonText
                                ? 'h-[21px] px-2 py-0.5 rounded-md bg-dnd-panel/80 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold text-xs font-normal'
                                : 'h-[21px] w-[21px] p-1 rounded-md bg-dnd-panel/80 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold justify-center'
                            }`}
                            title="Level up this character"
                          >
                            <ArrowUpCircle size={13} className="flex-shrink-0 transition-colors" />
                            {showButtonText && <span className="character-btn-label ml-1 max-md:hidden">Level Up</span>}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Row 2: Multiclass Rows */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {isEditing ? (
                    classes.map((clsItem, idx) => {
                      const displaySubclass = getDisplaySubclass(clsItem, idx, identity);
                      const ruleset = character?.ruleset || '2024';
                      const classRecord =
                        allClasses.find((c) => c.name === clsItem.className && c.edition === ruleset) ||
                        allClasses.find((c) => c.name === clsItem.className);
                      const availableSubclasses = dedupeSubclassesByName(classRecord?.subclasses, ruleset);
                      const matchesVanilla = availableSubclasses.some((s) => s.name === displaySubclass);
                      const isCustom =
                        customSubclassMode[idx] !== undefined
                          ? customSubclassMode[idx]
                          : Boolean(displaySubclass) && allClasses.length > 0 && !matchesVanilla;
                      const selectValue = isCustom ? '__custom__' : matchesVanilla ? displaySubclass : '';

                      return (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-1.5 bg-dnd-panel/70 rounded-md px-2 py-0.5 text-xs animate-in fade-in"
                        >
                          <span className="font-normal text-slate-200">{clsItem.className}</span>
                          <span className="text-[11px] text-dnd-gold font-normal">Lvl {clsItem.level}</span>
                          <select
                            value={selectValue}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              if (nextVal === '__custom__') {
                                setCustomSubclassMode((prev) => ({ ...prev, [idx]: true }));
                                return;
                              }
                              setCustomSubclassMode((prev) => ({ ...prev, [idx]: false }));
                              if (!nextVal) {
                                handleSetClassSubclass(idx, '');
                                return;
                              }
                              const subObj = availableSubclasses.find((s) => s.name === nextVal) || null;
                              handleSetClassSubclass(idx, nextVal, subObj);
                            }}
                            className="max-w-[155px] bg-dnd-panel/70 rounded px-1.5 py-0.5 text-[11px] text-slate-100 font-normal focus:outline-none focus:ring-1 focus:ring-white/20 cursor-pointer"
                            aria-label={`Subclass for ${clsItem.className}`}
                          >
                            <option value="" className="bg-dnd-panel text-slate-400">
                              None
                            </option>
                            {availableSubclasses.map((sub) => (
                              <option key={`${sub.name}-${sub.source || ''}`} value={sub.name} className="bg-dnd-panel text-slate-100">
                                {sub.name}
                              </option>
                            ))}
                            <option value="__custom__" className="bg-dnd-panel text-dnd-gold">
                              Custom / Homebrew...
                            </option>
                          </select>
                          {isCustom && (
                            <input
                              type="text"
                              placeholder="Custom subclass..."
                              value={displaySubclass}
                              onChange={(e) => {
                                setCustomSubclassMode((prev) => ({ ...prev, [idx]: true }));
                                handleSetClassSubclass(idx, e.target.value);
                              }}
                              className="w-28 bg-dnd-panel/70 rounded px-1.5 py-0.5 text-[11px] text-slate-100 placeholder:text-slate-500 font-normal focus:outline-none focus:ring-1 focus:ring-white/20"
                              aria-label={`Custom subclass for ${clsItem.className}`}
                            />
                          )}
                        </div>
                      );
                    })
                  ) : (
                    classes.map((clsItem, idx) => {
                      const displaySubclass = getDisplaySubclass(clsItem, idx, identity);
                      return (
                        <div
                          key={idx}
                          className="flex items-center space-x-1.5 bg-dnd-panel/70 rounded-md px-2 py-0.5 text-xs text-slate-200"
                        >
                          <span className="font-normal text-slate-200">{clsItem.className}</span>
                          {displaySubclass ? (
                            <>
                              <span aria-hidden="true" className="text-[11px] text-slate-500">|</span>
                              <span className="text-[11px] text-slate-400 font-normal">{displaySubclass}</span>
                            </>
                          ) : null}
                          <span className="text-[11px] text-dnd-gold font-normal">Lvl {clsItem.level}</span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Row 3: Identity Metadata Fields (Race & Background on one line) */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5 text-[11px]">
                  <div>
                    <label htmlFor="sheet-id-race" className="block text-[9px] text-slate-400 mb-0.5">
                      Race / Species
                    </label>
                    {isEditing ? (
                      <input
                        id="sheet-id-race"
                        type="text"
                        placeholder="e.g. High Elf"
                        value={identity.race || ''}
                        onChange={(e) => handleIdentityChange('race', e.target.value)}
                        className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20"
                      />
                    ) : (
                      <div className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs truncate min-h-[24px] flex items-center">
                        {identity.race || <span className="text-slate-500 italic">None</span>}
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="sheet-id-background" className="block text-[9px] text-slate-400 mb-0.5">
                      Background
                    </label>
                    {isEditing ? (
                      <input
                        id="sheet-id-background"
                        type="text"
                        placeholder="e.g. Sage"
                        value={identity.background || ''}
                        onChange={(e) => handleIdentityChange('background', e.target.value)}
                        className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-white/20"
                      />
                    ) : (
                      <div className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs truncate min-h-[24px] flex items-center">
                        {identity.background || <span className="text-slate-500 italic">None</span>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 4: Speed Strip */}
                <div className="pt-2 border-t border-white/5 text-[11px] space-y-1.5">
                  {/* Line 1: Walking Speed */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="flex items-center gap-1 font-bold text-slate-400 text-[10px]">
                        <Footprints size={12} className="text-emerald-400" /> Walking Speed
                      </span>
                      {isEditing ? (
                        <div className="flex items-center gap-1">
                          <NumericDraftInput
                            aria-label="Walking Speed"
                            value={speeds.walk ?? 30}
                            min={0}
                            onCommit={(value) => handleUpdateSpeed('walk', value)}
                            className="w-12 px-1 py-0.5 rounded bg-dnd-panel/70 text-xs font-bold text-slate-100 text-center outline-none focus:ring-1 focus:ring-white/20"
                          />
                          <span className="text-[10px] text-slate-400 font-bold">ft</span>
                        </div>
                      ) : (
                        <span className="font-bold text-slate-100 text-xs">{speeds.walk ?? 30} ft</span>
                      )}
                    </div>

                    {!isAddingSpeed && (
                      <button
                        type="button"
                        aria-label="+ Add Speed"
                        onClick={() => {
                          const firstAvailable = availableSpeedTypes[0]?.key || 'custom';
                          setNewSpeedType(firstAvailable);
                          setCustomSpeedLabel('');
                          setNewSpeedValue('30');
                          setIsAddingSpeed(true);
                        }}
                        className="text-[10px] text-dnd-gold hover:text-dnd-gold-light font-medium flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <Plus size={10} /> Add Speed
                      </button>
                    )}
                  </div>

                  {/* Line 2: Other Speeds (cleanly below walking speed) */}
                  {(Object.keys(speeds).some((k) => k !== 'walk') || isAddingSpeed) && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      {Object.entries(speeds)
                        .filter(([k]) => k !== 'walk')
                        .map(([key, val]) => {
                          const label = getSpeedLabel(key);
                          const note = typeof speedNotes[key] === 'string' ? speedNotes[key].trim() : '';
                          const isNoteExpanded = expandedSpeedNoteKey === key && Boolean(note);
                          const isNoteEditing = isEditing && editingSpeedNoteKey === key;
                          return (
                            <div
                              key={key}
                              className="flex items-center gap-1 text-[10px] bg-dnd-panel/70 rounded px-1.5 py-0.5 text-slate-200"
                            >
                              <span className="text-slate-400">{label}:</span>
                              {isEditing ? (
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <NumericDraftInput
                                    aria-label={`${label} Speed`}
                                    value={val}
                                    min={0}
                                    onCommit={(value) => handleUpdateSpeed(key, value)}
                                    className="w-9 px-1 py-0.5 rounded bg-dnd-panel/70 text-[10px] font-bold text-slate-100 text-center outline-none focus:ring-1 focus:ring-white/20"
                                  />
                                  <span className="font-bold text-slate-100 text-[9px]">ft</span>
                                  {note && (
                                    <button
                                      type="button"
                                      aria-label={`${label} speed note`}
                                      aria-expanded={isNoteExpanded}
                                      title={note}
                                      onClick={() => setExpandedSpeedNoteKey(isNoteExpanded ? null : key)}
                                      className={`p-0.5 rounded transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20 ${
                                        isNoteExpanded ? 'text-dnd-gold bg-dnd-card/80' : 'text-slate-400 hover:text-dnd-gold'
                                      }`}
                                    >
                                      <Info size={10} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`Edit ${label} speed note`}
                                    aria-expanded={isNoteEditing}
                                    title={note ? `Edit ${label} speed note` : `Add ${label} speed note`}
                                    onMouseDown={(e) => {
                                      if (isNoteEditing) e.preventDefault();
                                    }}
                                    onClick={() => {
                                      if (isNoteEditing) {
                                        handleCommitSpeedNote();
                                      } else {
                                        setEditingSpeedNoteKey(key);
                                        setSpeedNoteDraft(note);
                                      }
                                    }}
                                    className={`p-0.5 rounded transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20 ${
                                      isNoteEditing ? 'text-dnd-gold bg-dnd-card/80' : 'text-slate-400 hover:text-dnd-gold'
                                    }`}
                                  >
                                    <Pencil size={9} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Remove ${label} speed`}
                                    onClick={() => handleUpdateSpeed(key, null)}
                                    className="text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                                  >
                                    <X size={10} />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span className="font-bold text-slate-100">{val} ft</span>
                                  {note && (
                                    <button
                                      type="button"
                                      aria-label={`${label} speed note`}
                                      aria-expanded={isNoteExpanded}
                                      title={note}
                                      onClick={() => setExpandedSpeedNoteKey(isNoteExpanded ? null : key)}
                                      className={`p-0.5 rounded transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-white/20 ${
                                        isNoteExpanded ? 'text-dnd-gold bg-dnd-card/80' : 'text-slate-400 hover:text-dnd-gold'
                                      }`}
                                    >
                                      <Info size={10} />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}

                      {/* Inline Add Speed Form */}
                      {isAddingSpeed && (
                        <form
                          noValidate
                          onSubmit={handleSaveSpeed}
                          className="flex items-center gap-1 text-[10px] bg-dnd-panel/70 ring-1 ring-dnd-gold/30 rounded px-1.5 py-0.5"
                        >
                          <select
                            aria-label="Movement Type"
                            value={newSpeedType}
                            onChange={(e) => setNewSpeedType(e.target.value)}
                            className="bg-transparent text-slate-200 rounded text-[10px] focus:outline-none"
                          >
                            {availableSpeedTypes.map((t) => (
                              <option key={t.key} value={t.key} className="bg-dnd-panel">
                                {t.label}
                              </option>
                            ))}
                            <option value="custom" className="bg-dnd-panel">Custom...</option>
                          </select>
                          {newSpeedType === 'custom' && (
                            <input
                              type="text"
                              placeholder="e.g. Hover"
                              aria-label="Custom Speed Name"
                              value={customSpeedLabel}
                              onChange={(e) => setCustomSpeedLabel(e.target.value)}
                              className="w-14 bg-dnd-panel/70 text-slate-100 rounded px-1 py-0.2 text-[10px] focus:outline-none focus:ring-1 focus:ring-white/20"
                              autoFocus
                            />
                          )}
                          <input
                            type="number"
                            aria-label="Speed Distance"
                            value={newSpeedValue}
                            onChange={(e) => setNewSpeedValue(e.target.value)}
                            className="w-9 bg-dnd-panel/70 text-slate-100 rounded px-1 py-0.2 text-center text-[10px] focus:outline-none focus:ring-1 focus:ring-white/20"
                          />
                          <span className="text-slate-400 text-[9px]">ft</span>
                          <button
                            type="submit"
                            aria-label="Add"
                            title="Add speed"
                            className="p-0.5 rounded bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 transition-colors shrink-0 cursor-pointer"
                          >
                            <Check size={10} strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel"
                            title="Cancel"
                            onClick={() => setIsAddingSpeed(false)}
                            className="p-0.5 rounded text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                          >
                            <X size={10} />
                          </button>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Inline Speed Note Editor (Edit Mode) */}
                  {isEditing && editingSpeedNoteKey && speeds[editingSpeedNoteKey] !== undefined && (
                    <div className="bg-dnd-panel/80 rounded-lg px-2 py-1.5 flex items-center gap-1.5 shadow-sm">
                      <span className="text-[10px] font-semibold text-slate-300 shrink-0">
                        {getSpeedLabel(editingSpeedNoteKey)} Note
                      </span>
                      <input
                        type="text"
                        aria-label={`${getSpeedLabel(editingSpeedNoteKey)} Speed Note`}
                        value={speedNoteDraft}
                        onChange={(e) => setSpeedNoteDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCommitSpeedNote();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingSpeedNoteKey(null);
                            setSpeedNoteDraft('');
                          }
                        }}
                        onBlur={handleCommitSpeedNote}
                        placeholder="Optional movement rule or restriction..."
                        autoFocus
                        className="flex-1 min-w-0 bg-dnd-card rounded px-1.5 py-0.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20"
                      />
                      <button
                        type="button"
                        aria-label={`Save ${getSpeedLabel(editingSpeedNoteKey)} speed note`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleCommitSpeedNote}
                        className="p-0.5 rounded bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 transition-colors shrink-0 cursor-pointer"
                        title="Save Speed Note"
                      >
                        <Check size={10} strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Cancel ${getSpeedLabel(editingSpeedNoteKey)} speed note`}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setEditingSpeedNoteKey(null);
                          setSpeedNoteDraft('');
                        }}
                        className="p-0.5 rounded text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                        title="Cancel"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  )}

                  {/* Inline Speed Note Callout (Read / Edit Mode) */}
                  {expandedSpeedNoteKey &&
                    speeds[expandedSpeedNoteKey] !== undefined &&
                    typeof speedNotes[expandedSpeedNoteKey] === 'string' &&
                    speedNotes[expandedSpeedNoteKey].trim() && (
                      <div className="bg-dnd-panel/80 rounded-lg px-2 py-1.5 text-[11px] text-slate-300 shadow-sm flex items-start justify-between gap-2">
                        <p className="leading-snug">
                          {`${getSpeedLabel(expandedSpeedNoteKey)}: ${speedNotes[expandedSpeedNoteKey].trim()}`}
                        </p>
                        <button
                          type="button"
                          aria-label={`Close ${getSpeedLabel(expandedSpeedNoteKey)} speed note`}
                          onClick={() => setExpandedSpeedNoteKey(null)}
                          className="text-slate-400 hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    )}
                </div>
              </div>
            </div>

            {/* Sub-accordion Row: Character Lore & Character Traits (pills when closed, connected tabs when open) */}
            <div ref={loreRef} className="character-lore-card w-full">
              <div className="grid grid-cols-2 gap-1.5">
                {/* Left Pill / Tab: Character Lore */}
                <div
                  className={`px-3 py-1.5 flex items-center justify-between min-h-[30px] transition-colors duration-150 ${
                    isLoreOpen
                      ? 'rounded-t-lg rounded-b-none bg-dnd-card'
                      : isTraitsOpen
                        ? 'rounded-t-lg rounded-b-none bg-dnd-card/45 hover:bg-dnd-card/75 opacity-75 hover:opacity-100'
                        : 'rounded-lg bg-dnd-card shadow-sm'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSubPanel(isLoreOpen ? null : 'lore')}
                    className="flex items-center space-x-1.5 text-left group focus:outline-none min-w-0 flex-1 cursor-pointer"
                    aria-label={isLoreOpen ? 'Collapse Character Lore' : 'Expand Character Lore'}
                    title={isLoreOpen ? 'Click to collapse character lore' : 'Click to expand character lore'}
                  >
                    <FingerprintPattern size={13} className="text-dnd-gold group-hover:scale-110 transition-transform flex-shrink-0" />
                    <h4 className="text-xs font-semibold text-slate-200 group-hover:text-dnd-gold-light transition-colors truncate">
                      <span className="inline sm:hidden">Lore</span>
                      <span className="hidden sm:inline">Character Lore</span>
                    </h4>
                    <ChevronDown
                      size={12}
                      className={`text-slate-400 group-hover:text-slate-200 transition-transform duration-200 flex-shrink-0 ${
                        !isLoreOpen ? '-rotate-90' : ''
                      }`}
                    />
                  </button>

                  {/* Edit Lore Action Button */}
                  <div className="flex items-center space-x-1 ml-1.5 flex-shrink-0">
                    {isEditingLore && isLoreOpen ? (
                      <>
                        <button
                          type="button"
                          aria-label="Save Character Lore"
                          onClick={handleSaveLore}
                          className="flex items-center px-2 py-0.5 rounded-md bg-dnd-gold text-slate-950 hover:bg-dnd-gold-light text-xs font-medium transition-colors shadow-sm cursor-pointer"
                          title="Done editing lore"
                        >
                          <Check size={12} className="mr-1" />
                          Done
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel Editing Character Lore"
                          onClick={handleCancelLore}
                          className="p-1 rounded-md bg-dnd-panel hover:bg-white/5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                          title="Cancel editing lore"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label="Edit Character Lore"
                        onClick={() => {
                          setActiveSubPanel('lore');
                          setLoreDraft(identity.lore || '');
                          setIsEditingLore(true);
                        }}
                        className="p-1 rounded-md bg-dnd-panel/60 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold transition-colors cursor-pointer"
                        title="Edit character lore"
                      >
                        <Pencil size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Pill / Tab: Character Traits */}
                <div
                  className={`px-3 py-1.5 flex items-center justify-between min-h-[30px] transition-colors duration-150 ${
                    isTraitsOpen
                      ? 'rounded-t-lg rounded-b-none bg-dnd-card'
                      : isLoreOpen
                        ? 'rounded-t-lg rounded-b-none bg-dnd-card/45 hover:bg-dnd-card/75 opacity-75 hover:opacity-100'
                        : 'rounded-lg bg-dnd-card shadow-sm'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveSubPanel(isTraitsOpen ? null : 'traits')}
                    className="flex items-center space-x-1.5 text-left group focus:outline-none min-w-0 flex-1 cursor-pointer"
                    aria-label={isTraitsOpen ? 'Collapse Character Traits' : 'Expand Character Traits'}
                    title={isTraitsOpen ? 'Click to collapse character traits' : 'Click to expand character traits'}
                  >
                    <Shell size={13} className="text-dnd-gold group-hover:scale-110 transition-transform flex-shrink-0" />
                    <h4 className="text-xs font-semibold text-slate-200 group-hover:text-dnd-gold-light transition-colors truncate">
                      <span className="inline sm:hidden">Traits</span>
                      <span className="hidden sm:inline">Character Traits</span>
                    </h4>
                    <ChevronDown
                      size={12}
                      className={`text-slate-400 group-hover:text-slate-200 transition-transform duration-200 flex-shrink-0 ${
                        !isTraitsOpen ? '-rotate-90' : ''
                      }`}
                    />
                  </button>

                  {/* Edit Traits Action Button */}
                  <div className="flex items-center space-x-1 ml-1.5 flex-shrink-0">
                    {isEditingTraits && isTraitsOpen ? (
                      <>
                        <button
                          type="button"
                          aria-label="Save Character Traits"
                          onClick={handleSaveTraits}
                          className="flex items-center px-2 py-0.5 rounded-md bg-dnd-gold text-slate-950 hover:bg-dnd-gold-light text-xs font-medium transition-colors shadow-sm cursor-pointer"
                          title="Done editing traits"
                        >
                          <Check size={12} className="mr-1" />
                          Done
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel Editing Character Traits"
                          onClick={handleCancelTraits}
                          className="p-1 rounded-md bg-dnd-panel hover:bg-white/5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                          title="Cancel editing traits"
                        >
                          <X size={12} />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label="Edit Character Traits"
                        onClick={() => {
                          setActiveSubPanel('traits');
                          setTraitsDraft({
                            personalityTraits: identity.personalityTraits || '',
                            ideals: identity.ideals || '',
                            bonds: identity.bonds || '',
                            flaws: identity.flaws || '',
                          });
                          setIsEditingTraits(true);
                        }}
                        className="p-1 rounded-md bg-dnd-panel/60 hover:bg-dnd-panel text-slate-400 hover:text-dnd-gold transition-colors cursor-pointer"
                        title="Edit character traits"
                      >
                        <Pencil size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Shared Sub-accordion Collapsible Body */}
              <div
                className={`grid transition-[grid-template-rows] duration-200 ease-in-out ${
                  activeSubPanel !== null ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                }`}
              >
                <div className="overflow-hidden">
                  <SmoothSize
                    watchKey={[displayedSubPanel, isEditingLore, isEditingTraits]}
                    duration={220}
                  >
                    <div className="bg-dnd-card px-3 pt-2 pb-2.5 shadow-sm rounded-b-lg rounded-t-none">
                      {displayedSubPanel === 'lore' ? (
                        <div key="lore" className="space-y-2 animate-fade-in">
                          {isEditingLore ? (
                            <div className="space-y-1.5">
                              <SteppedTextarea
                                bucket={getLineBucket(loreDraft)}
                                value={loreDraft}
                                onChange={(e) => setLoreDraft(e.target.value)}
                                placeholder="Write character backstory, personality traits, appearance, or campaign lore..."
                                aria-label="Character Lore Text Editor"
                              />
                            </div>
                          ) : (
                            <div>
                              {identity.lore && identity.lore.trim().length > 0 ? (
                                <div className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed px-0.5 py-1">
                                  {identity.lore}
                                </div>
                              ) : (
                                <div className="text-xs text-slate-500 italic px-0.5 py-1">
                                  No character lore written yet...
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div key="traits" className="grid grid-cols-2 gap-2 text-[11px] animate-fade-in">
                          {[
                            { key: 'personalityTraits', label: 'Personality Traits', placeholder: 'e.g. Curious and soft-spoken...' },
                            { key: 'ideals', label: 'Ideals', placeholder: 'e.g. Knowledge. The path to power...' },
                            { key: 'bonds', label: 'Bonds', placeholder: 'e.g. An ancient tome I must protect...' },
                            { key: 'flaws', label: 'Flaws', placeholder: 'e.g. Overconfident in arcane mastery...' },
                          ].map(({ key, label, placeholder }) => (
                            <div key={key}>
                              <label htmlFor={`sheet-id-${key}`} className="block text-[9px] text-slate-400 mb-0.5">
                                {label}
                              </label>
                              {isEditingTraits ? (
                                <input
                                  id={`sheet-id-${key}`}
                                  type="text"
                                  aria-label={label}
                                  placeholder={placeholder}
                                  value={traitsDraft[key] || ''}
                                  onChange={(e) =>
                                    setTraitsDraft((prev) => ({ ...prev, [key]: e.target.value }))
                                  }
                                  className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20"
                                />
                              ) : (
                                <div
                                  className="w-full px-2 py-0.5 rounded-lg bg-dnd-panel/70 text-slate-200 text-xs min-h-[24px] flex items-center"
                                >
                                  {identity[key] && identity[key].trim().length > 0 ? (
                                    <span className="whitespace-pre-wrap leading-snug">{identity[key]}</span>
                                  ) : (
                                    <span className="text-slate-500 italic">None</span>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </SmoothSize>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Character Manager Modal */}
      <CharacterManagerModal
        isOpen={showManagerModal}
        onClose={() => setShowManagerModal(false)}
        onReopen={() => setShowManagerModal(true)}
        profiles={profiles}
        activeId={character.id}
        onSelectProfile={onSelectProfile}
        onCreateProfile={onCreateProfile}
        onDeleteProfile={onDeleteProfile}
        onExport={onExport}
        onImport={onImport}
      />

      {/* Level Up & Guide Modal */}
      <LevelUpModal
        isOpen={showLevelUpModal}
        onClose={() => setShowLevelUpModal(false)}
        character={character}
        initialMode={levelUpModalMode}
        onConfirmLevelUp={onUpdateCharacter}
        onUpdateCharacter={onUpdateCharacter}
        onShowToast={onShowToast}
      />

      {/* Image Crop Modal */}
      <ImageCropModal
        isOpen={cropModalState.isOpen}
        imageSrc={cropModalState.imageSrc}
        onClose={() => setCropModalState({ isOpen: false, imageSrc: '' })}
        onApplyCrop={handleApplyCrop}
      />
    </div>
  );
}

export default React.memo(CharacterSheetHeader);
