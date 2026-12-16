import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Flame,
  RotateCcw,
  Search,
  User,
  Footprints,
  Eye,
  BookOpen,
  UserRound,
  Swords,
  ScrollText,
  Compass,
  Zap,
  Package,
  Camera,
  Languages,
} from 'lucide-react';
import { useScrollLock } from '../../hooks/useScrollLock';
import HandEye from '../Common/HandEye';
import { compressImageFile } from '../../utils/imageCompressor';
import {
  loadBuilderData,
  getCachedClasses,
  getCachedSpecies,
  getCachedBackgrounds,
} from '../../utils/builderData';
import {
  ABILITY_KEYS,
  ABILITY_LABELS,
  STANDARD_ARRAY,
  POINT_BUY_TOTAL,
  POINT_BUY_COSTS,
  calculatePointBuyCost,
  generateRollPool,
  calculateFinalAbilities,
  getRacialChoiceConfig,
} from '../../utils/abilityScoreGenerator';
import { resolveFeatureOptions } from '../../utils/featureOptions';
import { getSubclassLevel, getSubclassLabel } from '../../utils/levelUpRules';
import { buildLevel1Character } from '../../utils/characterGenerator';
import { loadItemsCatalogue } from '../../utils/itemsCatalogue';
import { formatModifier, SKILLS_DEFINITION } from '../../utils/dndCalculations';
import SmoothSize from '../Common/SmoothSize';
import FeatCombobox from '../Common/FeatCombobox';
import SkillPickChips from '../Common/SkillPickChips';
import useModalEnter from '../../hooks/useModalEnter';
import AutoGrowTextarea from '../Common/AutoGrowTextarea';
import FeatureOptionPicker from '../Common/FeatureOptionPicker';
import SlotNumber from '../Common/SlotNumber';
import {
  getWealthDice2014,
  formatWealthDice,
  rollStartingWealth2014,
  parseEquipmentOptions2024,
  parseBackgroundGp2014,
} from '../../utils/startingWealth';
import ClassIcon from '../Common/ClassIcon';
import ImageCropModal from '../Modal/ImageCropModal';
import {
  loadFeatsCatalogue,
  findCatalogFeat,
  backgroundFeatChoices,
  speciesGrantsFeat,
  getActiveSpeciesTraits,
  traitGrantsFeat,
  buildFeatOptions,
} from '../../utils/featsCatalogue';
import {
  STANDARD_LANGUAGES_2024,
  RARE_LANGUAGES_2024,
  STANDARD_LANGUAGES_2014,
  EXOTIC_LANGUAGES_2014,
  getLanguageGrants,
  resolveFinalLanguages,
} from '../../utils/languageRules';


// The backgrounds listed by default: the two Player's Handbooks (no source means hand-made data)
const isCoreBackgroundBook = (source) => !source || source === 'XPHB' || source === 'PHB';

export default function CharacterBuilderModal({
  isOpen,
  onClose,
  onCreate,
  onBack,
}) {
  useScrollLock(isOpen);

  // --- Refs for Scroll-Based Long Form UI ---
  const scrollContainerRef = useRef(null);
  const pillBarRef = useRef(null);
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimeoutRef = useRef(null);
  const scrollAnimRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      if (scrollAnimRef.current) cancelAnimationFrame(scrollAnimRef.current);
    };
  }, []);

  // --- Draft State ---
  const [ruleset, setRuleset] = useState('2024'); // '2024' | '2014'
  const [stepIndex, setStepIndex] = useState(0);

  // Selections
  const [characterName, setCharacterName] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState('');
  const [selectedSubraceId, setSelectedSubraceId] = useState('');
  const [selectedBackgroundId, setSelectedBackgroundId] = useState('');
  const [speciesSearch, setSpeciesSearch] = useState('');
  const [backgroundSearch, setBackgroundSearch] = useState('');
  const [selectedSpeciesFeat, setSelectedSpeciesFeat] = useState('');

  // Class skill picks & feature preview
  const [chosenSkills, setChosenSkills] = useState([]);
  const [classOptionPicks, setClassOptionPicks] = useState({}); // { 'Divine Order': 'Protector' }
  const [chosenSubclass, setChosenSubclass] = useState(''); // only for classes that pick at level 1
  const [showClassFeatures, setShowClassFeatures] = useState(false);

  // Language selections (standard Origin picks for 2024, additional/bonus picks for 2014 & 2024 classes)
  const [chosenStandardLanguages, setChosenStandardLanguages] = useState([]);
  const [chosenBonusLanguages, setChosenBonusLanguages] = useState([]);

  // Ability Scores
  const [abilityMethod, setAbilityMethod] = useState('standard'); // 'standard' | 'pointbuy' | 'roll' | 'custom'
  const [baseScores, setBaseScores] = useState({
    str: null,
    dex: null,
    con: null,
    int: null,
    wis: null,
    cha: null,
  });
  const [rollPool, setRollPool] = useState([]);
  const [spinToken, setSpinToken] = useState(0);
  const [rollAssignments, setRollAssignments] = useState({
    str: null,
    dex: null,
    con: null,
    int: null,
    wis: null,
    cha: null,
  });
  const [bgBonusChoice, setBgBonusChoice] = useState({}); // e.g. { int: 2, con: 1 }
  const [showMoreBackgroundBooks, setShowMoreBackgroundBooks] = useState(false); // list books beyond the Player's Handbooks
  const [backgroundSkills, setBackgroundSkills] = useState([]); // picks where the background gives a skill choice
  const [backgroundFeatPick, setBackgroundFeatPick] = useState(''); // pick where the background offers several feats
  const [racialChoice, setRacialChoice] = useState({});

  // Equipment
  const [startingWealthMode, setStartingWealthMode] = useState('gear'); // 2014: 'gear' | 'wealth'
  const [wealthRoll, setWealthRoll] = useState(null); // 2014 rolled starting wealth
  const [wealthSpin, setWealthSpin] = useState(0);
  const [classEquipmentOption, setClassEquipmentOption] = useState('A'); // 2024
  const [backgroundEquipmentOption, setBackgroundEquipmentOption] = useState('A'); // 2024

  // Identity / Backstory
  const portraitInputRef = useRef(null);
  const [cropModalState, setCropModalState] = useState({ isOpen: false, imageSrc: '' });
  const [details, setDetails] = useState({
    portrait: '',
    age: '',
    gender: '',
    alignment: '',
    backstory: '',
    personalityTraits: '',
    ideals: '',
    bonds: '',
    flaws: '',
  });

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
    setDetails((prev) => ({ ...prev, portrait: croppedUrl }));
    setCropModalState({ isOpen: false, imageSrc: '' });
  };

  // Data catalogues
  const [allClasses, setAllClasses] = useState([]);
  const [allSpecies, setAllSpecies] = useState([]);
  const [allBackgrounds, setAllBackgrounds] = useState([]);
  const [featsCatalogue, setFeatsCatalogue] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load datasets on mount
  useEffect(() => {
    let active = true;
    setIsLoading(true);
    Promise.all([loadBuilderData(), loadFeatsCatalogue()]).then(([builderData, featsData]) => {
      if (!active) return;
      setAllClasses(builderData?.classes || []);
      setAllSpecies(builderData?.species || []);
      setAllBackgrounds(builderData?.backgrounds || []);
      setFeatsCatalogue(featsData || []);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Items catalogue gives starting weapons their stats; the builder works without it.
  const [itemsCatalogue, setItemsCatalogue] = useState([]);
  useEffect(() => {
    let active = true;
    loadItemsCatalogue().then((list) => {
      if (active && Array.isArray(list)) setItemsCatalogue(list);
    });
    return () => {
      active = false;
    };
  }, []);

  // Filter options by active ruleset
  const classesForRuleset = useMemo(
    () => allClasses.filter((c) => c.edition === ruleset),
    [allClasses, ruleset]
  );
  const speciesForRuleset = useMemo(
    () => allSpecies.filter((s) => s.edition === ruleset),
    [allSpecies, ruleset]
  );
  const backgroundsForRuleset = useMemo(
    () => allBackgrounds.filter((b) => b.edition === ruleset),
    [allBackgrounds, ruleset]
  );

  // Resolved selected objects
  const selectedClass = useMemo(
    () => classesForRuleset.find((c) => c.id === selectedClassId) || classesForRuleset[0] || null,
    [classesForRuleset, selectedClassId]
  );
  const filteredSpecies = useMemo(() => {
    if (!speciesSearch.trim()) return speciesForRuleset;
    const q = speciesSearch.toLowerCase().trim();
    return speciesForRuleset.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.subraces?.some((sub) => sub.name.toLowerCase().includes(q))
    );
  }, [speciesForRuleset, speciesSearch]);
  // Books other than the two Player's Handbooks stay out of the list until Show More Books is on.
  // Hiding them again only hides their cards: a pick from one of them stays picked and stays in
  // the detail card below. `hiddenBackgroundCount` is what the button would add.
  const { filteredBackgrounds, hiddenBackgroundCount } = useMemo(() => {
    const q = backgroundSearch.toLowerCase().trim();
    const matches = !q
      ? backgroundsForRuleset
      : backgroundsForRuleset.filter((b) =>
          [b.name, b.originFeat, b.feature?.name, b.source, b.sourceName].some((text) =>
            String(text || '').toLowerCase().includes(q)
          )
        );
    if (showMoreBackgroundBooks) return { filteredBackgrounds: matches, hiddenBackgroundCount: 0 };
    const shown = matches.filter((b) => isCoreBackgroundBook(b.source));
    return { filteredBackgrounds: shown, hiddenBackgroundCount: matches.length - shown.length };
  }, [backgroundsForRuleset, backgroundSearch, showMoreBackgroundBooks]);
  const selectedSpecies = useMemo(
    () => speciesForRuleset.find((s) => s.id === selectedSpeciesId) || speciesForRuleset[0] || null,
    [speciesForRuleset, selectedSpeciesId]
  );
  const selectedSubrace = useMemo(
    () => selectedSpecies?.subraces?.find((s) => s.id === selectedSubraceId) || selectedSpecies?.subraces?.[0] || null,
    [selectedSpecies, selectedSubraceId]
  );
  // The default background is the first one from a Player's Handbook, not the first of every book
  const firstCoreBackground = useMemo(
    () => backgroundsForRuleset.find((b) => isCoreBackgroundBook(b.source)) || backgroundsForRuleset[0] || null,
    [backgroundsForRuleset]
  );
  const selectedBackground = useMemo(
    () => backgroundsForRuleset.find((b) => b.id === selectedBackgroundId) || firstCoreBackground,
    [backgroundsForRuleset, selectedBackgroundId, firstCoreBackground]
  );


  // Persistent refs for closing animations (prevents abrupt unmount during collapse transitions)
  const hasSelectedClass = Boolean(selectedClass);
  const lastSelectedClassRef = useRef(null);
  if (hasSelectedClass) lastSelectedClassRef.current = selectedClass;
  const displayedClass = hasSelectedClass ? selectedClass : lastSelectedClassRef.current;

  const hasSubraces = Boolean(selectedSpecies?.subraces?.length > 0);
  const lastSubracesSpeciesRef = useRef(null);
  if (hasSubraces) lastSubracesSpeciesRef.current = selectedSpecies;
  const subracesSpeciesToDisplay = hasSubraces ? selectedSpecies : lastSubracesSpeciesRef.current;

  const hasSelectedSpecies = Boolean(selectedSpecies);
  const lastSelectedSpeciesRef = useRef(null);
  if (hasSelectedSpecies) lastSelectedSpeciesRef.current = selectedSpecies;
  const displayedSpecies = hasSelectedSpecies ? selectedSpecies : lastSelectedSpeciesRef.current;

  const hasSelectedBg = Boolean(selectedBackground);
  const lastSelectedBgRef = useRef(null);
  if (hasSelectedBg) lastSelectedBgRef.current = selectedBackground;
  const displayedBackground = hasSelectedBg ? selectedBackground : lastSelectedBgRef.current;

  const canPickSpeciesFeat = useMemo(
    () => speciesGrantsFeat(selectedSpecies, selectedSubrace),
    [selectedSpecies, selectedSubrace]
  );

  // Deduplicated A-Z feat catalogue for the active ruleset
  const speciesFeatOptions = useMemo(() => buildFeatOptions(featsCatalogue, ruleset), [featsCatalogue, ruleset]);

  const selectedSpeciesFeatEntry = useMemo(
    () => findCatalogFeat(selectedSpeciesFeat, featsCatalogue, ruleset),
    [selectedSpeciesFeat, featsCatalogue, ruleset]
  );


  const lastBannerMethodRef = useRef('standard');

  // Set default selections once loaded
  useEffect(() => {
    if (classesForRuleset.length > 0 && !selectedClassId) {
      setSelectedClassId(classesForRuleset[0].id);
    }
    if (speciesForRuleset.length > 0 && !selectedSpeciesId) {
      setSelectedSpeciesId(speciesForRuleset[0].id);
    }
    if (firstCoreBackground && !selectedBackgroundId) {
      setSelectedBackgroundId(firstCoreBackground.id);
    }
  }, [classesForRuleset, speciesForRuleset, firstCoreBackground, selectedClassId, selectedSpeciesId, selectedBackgroundId]);

  // Keep subrace synced with selected species
  useEffect(() => {
    if (selectedSpecies?.subraces?.length > 0) {
      if (!selectedSpecies.subraces.some((s) => s.id === selectedSubraceId)) {
        setSelectedSubraceId(selectedSpecies.subraces[0].id);
      }
    } else {
      setSelectedSubraceId('');
    }
  }, [selectedSpecies, selectedSubraceId]);

  // Class option and level 1 subclass picks belong to one class
  useEffect(() => {
    setClassOptionPicks({});
    setChosenSubclass('');
  }, [selectedClassId]);

  // 2014 racial ability picks belong to one race and subrace
  useEffect(() => {
    setRacialChoice({});
  }, [selectedSpeciesId, selectedSubraceId]);

  // The background's own picks (skills, feat) belong to one background
  useEffect(() => {
    setBackgroundSkills([]);
    setBackgroundFeatPick('');
  }, [selectedBackgroundId]);

  // Reset 2024 Background ASI choices to 0/unfilled when background or ruleset changes
  const prevBgIdRef = useRef(selectedBackgroundId);
  const prevRulesetRef = useRef(ruleset);
  useEffect(() => {
    if (
      (prevBgIdRef.current && prevBgIdRef.current !== selectedBackgroundId) ||
      (prevRulesetRef.current && prevRulesetRef.current !== ruleset)
    ) {
      setBgBonusChoice({});
    }
    prevBgIdRef.current = selectedBackgroundId;
    prevRulesetRef.current = ruleset;
  }, [ruleset, selectedBackgroundId]);

  // Roll pool generator
  useEffect(() => {
    if (rollPool.length === 0) {
      setRollPool(generateRollPool());
    }
  }, [rollPool]);

  // Language grants & pools for active ruleset/selections
  const standardLanguagePool = ruleset === '2024' ? STANDARD_LANGUAGES_2024 : STANDARD_LANGUAGES_2014;
  const rareLanguagePool = ruleset === '2024' ? RARE_LANGUAGES_2024 : EXOTIC_LANGUAGES_2014;
  const allSelectableLanguages = useMemo(
    () => [...standardLanguagePool, ...rareLanguagePool],
    [standardLanguagePool, rareLanguagePool]
  );

  const languageGrants = useMemo(
    () =>
      getLanguageGrants({
        ruleset,
        selectedClass,
        selectedSpecies,
        selectedSubrace,
        selectedBackground,
      }),
    [ruleset, selectedClass, selectedSpecies, selectedSubrace, selectedBackground]
  );

  // Prune invalid or excess language picks when ruleset/class/species/background changes
  useEffect(() => {
    const autoSet = new Set(languageGrants.automatic);
    const stdSet = new Set(standardLanguagePool);
    const allSet = new Set(allSelectableLanguages);

    setChosenStandardLanguages((prev) => {
      const next = prev
        .filter((l) => stdSet.has(l) && !autoSet.has(l))
        .slice(0, languageGrants.standardPickCount);
      return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
    });

    setChosenBonusLanguages((prev) => {
      const next = prev
        .filter((l) => allSet.has(l) && !autoSet.has(l))
        .slice(0, languageGrants.anyPickCount);
      return next.length === prev.length && next.every((v, i) => v === prev[i]) ? prev : next;
    });
  }, [languageGrants, standardLanguagePool, allSelectableLanguages]);

  // Dynamic step sequences per ruleset - Identity is step 2 right after Ruleset
  const STEPS_2024 = [
    { key: 'ruleset', label: 'Ruleset' },
    { key: 'identity', label: 'Identity' },
    { key: 'class', label: 'Class' },
    { key: 'background', label: 'Background' },
    { key: 'species', label: 'Species' },
    { key: 'languages', label: 'Languages' },
    { key: 'abilities', label: 'Abilities' },
    { key: 'equipment', label: 'Equipment' },
  ];

  const STEPS_2014 = [
    { key: 'ruleset', label: 'Ruleset' },
    { key: 'identity', label: 'Identity' },
    { key: 'race', label: 'Race & Subrace' },
    { key: 'class', label: 'Class' },
    { key: 'abilities', label: 'Abilities' },
    { key: 'background', label: 'Background' },
    { key: 'languages', label: 'Languages' },
    { key: 'equipment', label: 'Equipment' },
  ];

  const steps = ruleset === '2024' ? STEPS_2024 : STEPS_2014;
  const currentStep = steps[stepIndex] || steps[0];

  // Calculated final abilities
  const abilityCalculation = useMemo(() => {
    return calculateFinalAbilities({
      baseScores,
      ruleset,
      race: selectedSpecies,
      subrace: selectedSubrace,
      background: selectedBackground,
      bgBonusChoice,
      racialChoice,
    });
  }, [baseScores, ruleset, selectedSpecies, selectedSubrace, selectedBackground, bgBonusChoice, racialChoice]);

  // Ability score assignment & calculation helpers
  const handleStandardArrayChange = (targetKey, newScore) => {
    const currentTargetVal = baseScores[targetKey];
    if (currentTargetVal === newScore) {
      setBaseScores((prev) => ({ ...prev, [targetKey]: null }));
      return;
    }

    const otherKey = ABILITY_KEYS.find(
      (key) => key !== targetKey && baseScores[key] === newScore
    );

    setBaseScores((prev) => {
      const next = { ...prev, [targetKey]: newScore };
      if (otherKey) {
        next[otherKey] = currentTargetVal ?? null;
      }
      return next;
    });
  };

  const pointBuyCost = useMemo(() => calculatePointBuyCost(baseScores), [baseScores]);
  const pointBuyRemaining = POINT_BUY_TOTAL - pointBuyCost;

  const canPointBuyPlus = (key) => {
    const val = baseScores[key] ?? 8;
    if (val >= 15) return false;
    const costDiff = (POINT_BUY_COSTS[val + 1] ?? 99) - (POINT_BUY_COSTS[val] ?? 0);
    return pointBuyRemaining >= costDiff;
  };

  const canPointBuyMinus = (key) => {
    const val = baseScores[key] ?? 8;
    return val > 8;
  };

  const handlePointBuyChange = (key, delta) => {
    if (delta > 0 && canPointBuyPlus(key)) {
      setBaseScores((prev) => ({ ...prev, [key]: (prev[key] || 8) + 1 }));
    } else if (delta < 0 && canPointBuyMinus(key)) {
      setBaseScores((prev) => ({ ...prev, [key]: (prev[key] || 8) - 1 }));
    }
  };

  const handleRollReroll = () => {
    const newPool = generateRollPool();
    setSpinToken((t) => t + 1);
    setRollPool(newPool);
    setBaseScores({
      str: rollAssignments.str !== null ? (newPool[rollAssignments.str]?.total ?? 10) : null,
      dex: rollAssignments.dex !== null ? (newPool[rollAssignments.dex]?.total ?? 10) : null,
      con: rollAssignments.con !== null ? (newPool[rollAssignments.con]?.total ?? 10) : null,
      int: rollAssignments.int !== null ? (newPool[rollAssignments.int]?.total ?? 10) : null,
      wis: rollAssignments.wis !== null ? (newPool[rollAssignments.wis]?.total ?? 10) : null,
      cha: rollAssignments.cha !== null ? (newPool[rollAssignments.cha]?.total ?? 10) : null,
    });
  };

  const handleRollAssignmentChange = (targetKey, newIndex) => {
    const currentTargetIndex = rollAssignments[targetKey];
    if (currentTargetIndex === newIndex) {
      setRollAssignments((prev) => ({ ...prev, [targetKey]: null }));
      setBaseScores((prev) => ({ ...prev, [targetKey]: null }));
      return;
    }

    const otherKey = ABILITY_KEYS.find(
      (key) => key !== targetKey && rollAssignments[key] === newIndex
    );

    const nextAssignments = { ...rollAssignments, [targetKey]: newIndex };
    if (otherKey) {
      nextAssignments[otherKey] = currentTargetIndex ?? null;
    }
    setRollAssignments(nextAssignments);

    setBaseScores((prev) => {
      const next = { ...prev, [targetKey]: rollPool[newIndex]?.total ?? 10 };
      if (otherKey) {
        next[otherKey] =
          currentTargetIndex !== null && currentTargetIndex !== undefined
            ? (rollPool[currentTargetIndex]?.total ?? 10)
            : null;
      }
      return next;
    });
  };

  const handleCustomScoreChange = (key, rawVal) => {
    const num = parseInt(rawVal, 10);
    setBaseScores((prev) => ({
      ...prev,
      [key]: isNaN(num) ? 10 : Math.max(1, Math.min(30, num)),
    }));
  };

  const handleCustomStepper = (key, delta) => {
    setBaseScores((prev) => {
      const cur = Number(prev[key]) || 10;
      return {
        ...prev,
        [key]: Math.max(1, Math.min(30, cur + delta)),
      };
    });
  };

  const switchToStandard = () => {
    setAbilityMethod('standard');
    setBaseScores({ str: null, dex: null, con: null, int: null, wis: null, cha: null });
  };

  const switchToPointBuy = () => {
    setAbilityMethod('pointbuy');
    const isValidPB =
      ABILITY_KEYS.every((k) => typeof baseScores[k] === 'number' && baseScores[k] >= 8 && baseScores[k] <= 15) &&
      calculatePointBuyCost(baseScores) <= POINT_BUY_TOTAL;
    if (!isValidPB) {
      setBaseScores({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 });
    }
  };

  const switchToRoll = () => {
    setAbilityMethod('roll');
    let pool = rollPool;
    if (!pool || pool.length < 6) {
      pool = generateRollPool();
      setRollPool(pool);
    }
    setRollAssignments({ str: null, dex: null, con: null, int: null, wis: null, cha: null });
    setBaseScores({ str: null, dex: null, con: null, int: null, wis: null, cha: null });
  };

  const switchToCustom = () => {
    setAbilityMethod('custom');
    setBaseScores((prev) => {
      const next = { ...prev };
      for (const k of ABILITY_KEYS) {
        if (next[k] === null || next[k] === undefined || next[k] === '') {
          next[k] = 10;
        }
      }
      return next;
    });
  };

  // Auto-scroll pill bar when active step index changes
  useEffect(() => {
    const activePill = pillBarRef.current?.querySelector(`[data-step-index="${stepIndex}"]`);
    if (activePill && typeof activePill.scrollIntoView === 'function') {
      activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [stepIndex]);

  // Clean programmatic scroll to target section
  const scrollToSection = (key, targetIndex) => {
    if (typeof targetIndex === 'number') {
      setStepIndex(targetIndex);
    }
    isProgrammaticScrollRef.current = true;
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 650);

    const container = scrollContainerRef.current;
    const target = document.getElementById(`builder-section-${key}`);
    if (container && (targetIndex === 0 || key === steps[0]?.key)) {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        container.scrollTop = 0;
      }
    } else if (container && (targetIndex === steps.length - 1 || key === steps[steps.length - 1]?.key)) {
      scrollToBottom();
      return;
    } else if (container && target) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      // Flush with the top of the scroll area: the section before it is fully out of view
      const relativeTop = Math.max(0, Math.round(targetRect.top - containerRect.top + container.scrollTop));
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ top: relativeTop, behavior: 'smooth' });
      } else {
        container.scrollTop = relativeTop;
      }
    } else if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Programmatic smooth scroll to bottom of modal
  const scrollToBottom = () => {
    setStepIndex(steps.length - 1);
    isProgrammaticScrollRef.current = true;
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 700);

    const container = scrollContainerRef.current;
    if (!container) return;

    if (scrollAnimRef.current) {
      cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }

    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }

    if (typeof requestAnimationFrame === 'function') {
      const startScrollTop = container.scrollTop;
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const duration = 380; // slightly longer than the 300ms grid-row transition

      const step = (now) => {
        const currentTime = typeof performance !== 'undefined' ? now : Date.now();
        const elapsed = currentTime - startTime;
        const progress = Math.min(1, elapsed / duration);
        // easeOutCubic
        const ease = 1 - Math.pow(1 - progress, 3);
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (maxScroll > 0) {
          container.scrollTop = startScrollTop + (maxScroll - startScrollTop) * ease;
        }
        if (progress < 1) {
          scrollAnimRef.current = requestAnimationFrame(step);
        } else {
          container.scrollTop = container.scrollHeight;
          scrollAnimRef.current = null;
        }
      };
      scrollAnimRef.current = requestAnimationFrame(step);
    } else {
      container.scrollTop = container.scrollHeight;
    }
  };

  // Scroll spy listener to detect current active section in long-form layout
  const handleScroll = () => {
    if (isProgrammaticScrollRef.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const scrollTop = container.scrollTop;
    const scrollHeight = container.scrollHeight;
    const clientHeight = container.clientHeight;

    // Bottom reached -> mark last step as active
    if (scrollHeight > 0 && scrollTop + clientHeight >= scrollHeight - 40) {
      setStepIndex(steps.length - 1);
      return;
    }

    let currentIdx = 0;
    for (let i = 0; i < steps.length; i++) {
      const el = document.getElementById(`builder-section-${steps[i].key}`);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top - containerRect.top <= 100) {
          currentIdx = i;
        }
      }
    }
    setStepIndex(currentIdx);
  };

  // Navigation handlers
  const handleNext = () => {
    if (stepIndex < steps.length - 1) {
      const nextIdx = stepIndex + 1;
      scrollToSection(steps[nextIdx].key, nextIdx);
    }
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      const prevIdx = stepIndex - 1;
      scrollToSection(steps[prevIdx].key, prevIdx);
    } else if (onBack) {
      onBack();
    }
  };

  const handleFinish = () => {
    const finalLanguages = resolveFinalLanguages({
      automatic: languageGrants.automatic,
      chosenStandard: chosenStandardLanguages,
      chosenBonus: chosenBonusLanguages,
      standardPickCount: languageGrants.standardPickCount,
      anyPickCount: languageGrants.anyPickCount,
    });
    const finalProfile = buildLevel1Character({
      name: characterName,
      ruleset,
      selectedClass,
      selectedSubclass:
        getSubclassLevel(selectedClass?.name, ruleset) === 1 &&
        (selectedClass?.subclasses || []).some((s) => s.name === chosenSubclass)
          ? chosenSubclass
          : null,
      classOptionPicks,
      selectedSpecies,
      selectedSubrace,
      selectedBackground,
      selectedSpeciesFeat: canPickSpeciesFeat ? selectedSpeciesFeat : null,
      featsCatalogue,
      itemsCatalogue,
      baseScores,
      bgBonusChoice,
      racialChoice,
      chosenSkills,
      backgroundSkills: selectedBackground?.skillChoice ? backgroundSkills : [],
      backgroundFeat: backgroundFeatChoices(selectedBackground, featsCatalogue).includes(backgroundFeatPick) ? backgroundFeatPick : null,
      chosenLanguages: finalLanguages,
      startingWealthMode,
      rolledGold: wealthRoll && wealthRoll.className === selectedClass?.name ? wealthRoll.total : 0,
      classEquipmentOption,
      backgroundEquipmentOption,
      selectedSpells: [],
      details,
    });
    onCreate(finalProfile);
    onClose();
  };

  const enter = useModalEnter(isOpen);

  if (!isOpen) return null;

  // --- Render Section Content by Key ---
  const renderSectionContent = (key) => {
    switch (key) {
      case 'ruleset':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <BookOpen size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Choose Your Ruleset
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Select which version of D&amp;D 5th Edition you&apos;d like to use.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRuleset('2024');
                  setStepIndex(0);
                  scrollToSection('ruleset', 0);
                }}
                className={`p-4 rounded-xl text-left transition-colors cursor-pointer shadow-sm ${
                  ruleset === '2024'
                    ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                    : 'bg-dnd-panel/60 hover:bg-dnd-panel'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-slate-100">
                    D&amp;D 5th Edition 2024
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-dnd-gold/15 text-dnd-gold">
                    Recommended
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  The latest revised rules featuring background ability score increases, origin feats, and refreshed species traits.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRuleset('2014');
                  setStepIndex(0);
                  scrollToSection('ruleset', 0);
                }}
                className={`p-4 rounded-xl text-left transition-colors cursor-pointer shadow-sm ${
                  ruleset === '2014'
                    ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                    : 'bg-dnd-panel/60 hover:bg-dnd-panel'
                }`}
              >
                <div className="text-sm font-semibold text-slate-100">
                  D&amp;D 5th Edition 2014 (Legacy)
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  The original fifth edition ruleset, featuring classic race, class, and background mechanics.
                </p>
              </button>
            </div>
          </div>
        );

      case 'identity':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <UserRound size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Character Identity
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Bring your adventurer to life with a name, portrait, alignment, personality traits, and backstory.
              </p>
            </div>

            <div className="space-y-3">
              {/* Top Row: Adaptive Portrait + Core Identity Card (Character Name, Age, Gender, Alignment) */}
              <div className="character-profile-card w-full rounded-xl bg-dnd-card shadow-sm flex flex-col sm:flex-row sm:items-stretch overflow-hidden">
                {/* Left: Intrinsic-Aspect Portrait with Right Gradient Fade (never forced to an aspect ratio) */}
                <div className="relative flex-shrink-0 w-36 sm:w-40 flex items-center justify-center bg-dnd-panel/70 overflow-hidden group select-none">
                  {details.portrait ? (
                    <img
                      src={details.portrait}
                      alt={characterName || 'Character Portrait'}
                      className="w-full h-auto block"
                    />
                  ) : (
                    <div className="w-full min-h-[144px] flex flex-col items-center justify-center text-slate-500 group-hover:text-dnd-gold transition-colors p-3 text-center">
                      <User size={30} />
                      <span className="text-[11px] mt-1.5 text-slate-400 font-medium">Add Portrait</span>
                      <span className="text-[9px] mt-0.5 text-slate-500">Any Ratio</span>
                    </div>
                  )}

                  {/* Vertical gradient on the right edge of the portrait fading into card background */}
                  <div className="hidden sm:block absolute inset-y-0 right-0 w-12 sm:w-16 bg-gradient-to-r from-transparent via-dnd-card/50 to-dnd-card pointer-events-none z-10" />

                  {/* Hover overlay to upload or change portrait */}
                  <button
                    type="button"
                    onClick={() => portraitInputRef.current?.click()}
                    aria-label="Upload character portrait"
                    title="Click to upload portrait (auto-compressed to 256px WebP)"
                    className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer focus:outline-none focus:opacity-100 z-20"
                  >
                    <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-black/80 text-slate-200 text-[10px] font-medium shadow">
                      <Camera size={12} className="text-dnd-gold" />
                      <span>{details.portrait ? 'Change' : 'Upload'}</span>
                    </div>
                  </button>

                  {/* Remove portrait button */}
                  {details.portrait && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetails((prev) => ({ ...prev, portrait: '' }));
                      }}
                      aria-label="Remove portrait"
                      title="Remove portrait"
                      className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/60 hover:bg-black/80 text-slate-400 hover:text-red-400 transition-colors z-20 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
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

                {/* Right: Core Identity Fields (evenly distributed beside any portrait aspect ratio) */}
                <div className="flex-1 min-w-0 py-3.5 pl-3.5 sm:py-4 sm:pl-4 pr-0 flex flex-col justify-evenly gap-3">
                  {/* Line 1: Character Name */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Character Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Gale of Waterdeep"
                      value={characterName}
                      onChange={(e) => setCharacterName(e.target.value)}
                      className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                    />
                  </div>

                  {/* Line 2: Age, Gender, Alignment */}
                  <div className="grid grid-cols-4 gap-2">
                    <div className="col-span-1">
                      <label className="block text-xs font-medium text-slate-300 mb-1 truncate">Age</label>
                      <input
                        type="text"
                        placeholder="e.g. 28"
                        value={details.age}
                        onChange={(e) =>
                          setDetails((prev) => ({ ...prev, age: e.target.value }))
                        }
                        className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                      />
                    </div>

                    <div className="col-span-1">
                      <label className="block text-xs font-medium text-slate-300 mb-1 truncate">Gender</label>
                      <input
                        type="text"
                        placeholder="e.g. Male / Female / Non-binary"
                        value={details.gender}
                        onChange={(e) =>
                          setDetails((prev) => ({ ...prev, gender: e.target.value }))
                        }
                        className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-slate-300 mb-1 truncate">Alignment</label>
                      <input
                        type="text"
                        placeholder="e.g. Chaotic Good"
                        value={details.alignment}
                        onChange={(e) =>
                          setDetails((prev) => ({ ...prev, alignment: e.target.value }))
                        }
                        className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Middle Row: Character Traits (Personality Traits, Ideals, Bonds, Flaws) */}
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1 truncate">
                      Personality Traits
                    </label>
                    <input
                      type="text"
                      aria-label="Personality Traits"
                      placeholder="e.g. Curious and soft-spoken..."
                      value={details.personalityTraits}
                      onChange={(e) =>
                        setDetails((prev) => ({ ...prev, personalityTraits: e.target.value }))
                      }
                      className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1 truncate">
                      Ideals
                    </label>
                    <input
                      type="text"
                      aria-label="Ideals"
                      placeholder="e.g. Knowledge. The path to power..."
                      value={details.ideals}
                      onChange={(e) =>
                        setDetails((prev) => ({ ...prev, ideals: e.target.value }))
                      }
                      className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1 truncate">
                      Bonds
                    </label>
                    <input
                      type="text"
                      aria-label="Bonds"
                      placeholder="e.g. An ancient tome I must protect..."
                      value={details.bonds}
                      onChange={(e) =>
                        setDetails((prev) => ({ ...prev, bonds: e.target.value }))
                      }
                      className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1 truncate">
                      Flaws
                    </label>
                    <input
                      type="text"
                      aria-label="Flaws"
                      placeholder="e.g. Overconfident in arcane mastery..."
                      value={details.flaws}
                      onChange={(e) =>
                        setDetails((prev) => ({ ...prev, flaws: e.target.value }))
                      }
                      className="w-full bg-dnd-panel rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Row: Character Lore */}
            <div className="!mt-5">
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Character Lore
              </label>
              {/* As tall as its text, like Character Lore on the sheet (4 to 16 lines, then it scrolls) */}
              <AutoGrowTextarea
                aria-label="Character Lore"
                placeholder="Write character background, origin, or personal history..."
                value={details.backstory}
                onChange={(e) =>
                  setDetails((prev) => ({ ...prev, backstory: e.target.value }))
                }
                className="block rounded-lg !px-3 text-slate-100 placeholder-slate-500 focus:ring-dnd-gold/40"
              />
            </div>
          </div>
        );

      case 'class':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <Swords size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Choose Your Class
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Determine your character&apos;s role, combat style, and adventuring abilities.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {classesForRuleset.map((cls) => {
                const isSel = selectedClass?.id === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setChosenSkills([]);
                    }}
                    className={`p-2.5 sm:p-3 rounded-xl text-left transition-colors cursor-pointer shadow-sm group ${
                      isSel
                        ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                        : 'bg-dnd-panel/50 hover:bg-dnd-panel'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isSel
                            ? 'bg-dnd-gold/15 text-dnd-gold'
                            : 'bg-white/5 text-slate-400 group-hover:text-slate-200 group-hover:bg-white/10'
                        }`}
                      >
                        <ClassIcon name={cls.name} size={23} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-100 truncate">{cls.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                          Hit Die: {cls.hitDieString}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Class Detail Viewer */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                hasSelectedClass
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                {displayedClass && (
                  <SmoothSize
                    watchKey={[displayedClass.id, chosenSkills.length]}
                    duration={300}
                    className="p-3.5 rounded-xl bg-dnd-panel/70 space-y-3 text-xs text-slate-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-dnd-gold/15 text-dnd-gold flex items-center justify-center shrink-0">
                          <ClassIcon name={displayedClass.name} size={24} />
                        </div>
                        <span className="font-bold text-slate-200 text-sm">{displayedClass.name}</span>
                      </div>
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-dnd-gold/15 text-dnd-gold font-semibold">
                        Hit Die: {displayedClass.hitDieString} • Saves:{' '}
                        {displayedClass.savingThrows?.map((s) => s.toUpperCase()).join(', ')}
                      </span>
                    </div>
                    <p className="text-slate-400 text-xs leading-relaxed">
                      {displayedClass.description}
                    </p>

                    {/* Skill choice with checkboxes and Title Case labels */}
                    {displayedClass.skillChoices && (
                      <div className="pt-2 border-t border-white/5 space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-300">
                          Choose {displayedClass.skillChoices.count} Skill Proficiencies ({chosenSkills.length}/{displayedClass.skillChoices.count}):
                        </div>
                        <SkillPickChips
                          skills={
                            displayedClass.skillChoices.from === 'all'
                              ? ['acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleightOfHand', 'stealth', 'survival']
                              : displayedClass.skillChoices.from
                          }
                          picked={chosenSkills}
                          max={displayedClass.skillChoices.count}
                          onChange={setChosenSkills}
                        />
                      </div>
                    )}

                    {/* Either/or class features (Divine Order, Primal Order) */}
                    {resolveFeatureOptions(displayedClass.level1Features, { className: displayedClass.name, ruleset }).groups.map((group) => (
                      <div key={group.parent} className="pt-2 border-t border-white/5">
                        <FeatureOptionPicker
                          group={group}
                          picked={classOptionPicks[group.parent] || null}
                          onPick={(name) => setClassOptionPicks((prev) => ({ ...prev, [group.parent]: name }))}
                        />
                      </div>
                    ))}

                    {/* Subclass, for classes that choose it at level 1 (2014 Cleric, Sorcerer, Warlock) */}
                    {getSubclassLevel(displayedClass.name, ruleset) === 1 && displayedClass.subclasses?.length > 0 && (
                      <div className="pt-2 border-t border-white/5 space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-300">
                          Choose Your {getSubclassLabel(displayedClass.name)}:
                        </div>
                        <select
                          aria-label={`Select ${getSubclassLabel(displayedClass.name)}`}
                          value={chosenSubclass}
                          onChange={(e) => setChosenSubclass(e.target.value)}
                          className="w-full max-w-xs bg-dnd-card text-slate-100 text-xs rounded-lg px-2.5 py-1.5 shadow-sm focus:outline-none focus:ring-1 focus:ring-dnd-gold/60 cursor-pointer"
                        >
                          <option value="">Decide Later</option>
                          {displayedClass.subclasses.map((s) => (
                            <option key={`${s.name}-${s.source || ''}`} value={s.name}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Starting Features Accordion */}
                    {displayedClass.level1Features?.length > 0 && (
                      <div className="pt-2 border-t border-white/5 space-y-2">
                        <button
                          type="button"
                          onClick={() => setShowClassFeatures(!showClassFeatures)}
                          className="flex items-center space-x-1.5 text-left group focus:outline-none cursor-pointer"
                          aria-label={showClassFeatures ? 'Collapse Starting Features' : 'Expand Starting Features'}
                        >
                          <Flame size={14} className="text-dnd-gold group-hover:scale-110 transition-transform flex-shrink-0" />
                          <span className="text-xs font-semibold text-slate-200 group-hover:text-dnd-gold-light transition-colors">
                            Starting Features
                          </span>
                          <ChevronDown
                            size={13}
                            className={`text-slate-400 group-hover:text-slate-200 transition-transform duration-200 ${
                              showClassFeatures ? '' : '-rotate-90'
                            }`}
                          />
                        </button>

                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
                            showClassFeatures ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="pt-1.5 space-y-2">
                              {displayedClass.level1Features.map((f) => (
                                <div key={f.name} className="p-2.5 rounded-lg bg-dnd-card shadow-sm space-y-1">
                                  <div className="font-bold text-white text-xs">{f.name}</div>
                                  <p className="text-slate-300 text-[11px] leading-relaxed whitespace-pre-line">
                                    {f.description}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </SmoothSize>
                )}
              </div>
            </div>
          </div>
        );

      case 'species':
      case 'race':
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="flex items-center space-x-2">
                  <Compass size={14} className="text-dnd-gold shrink-0" />
                  <h4 className="text-sm font-bold text-slate-200 font-display">
                    {key === 'species' ? 'Choose Your Species' : 'Choose Your Race & Subrace'}
                  </h4>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {key === 'species'
                    ? 'Determine your ancestry and innate traits.'
                    : 'Ancestry grants racial ability score increases and unique traits.'}
                </p>
              </div>

              {/* Search bar */}
              <div className="relative w-full sm:w-64">
                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search species (e.g. Tabaxi)..."
                  value={speciesSearch}
                  onChange={(e) => setSpeciesSearch(e.target.value)}
                  className="w-full bg-dnd-panel rounded-lg pl-7 pr-12 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                />
                {speciesSearch && (
                  <button
                    type="button"
                    onClick={() => setSpeciesSearch('')}
                    className="absolute right-2 top-2 text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Species Grid */}
            <div className="max-h-48 overflow-y-auto custom-scroll p-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {filteredSpecies.map((sp) => {
                const isSel = selectedSpecies?.id === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedSpeciesId(sp.id)}
                    className={`p-3 rounded-xl text-left transition-colors cursor-pointer shadow-sm ${
                      isSel
                        ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                        : 'bg-dnd-panel/50 hover:bg-dnd-panel'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-100 truncate">{sp.name}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {sp.subraces?.length > 0
                        ? `${sp.subraces.length} ${ruleset === '2024' ? 'Lineages' : 'Subraces'}`
                        : `Speed: ${sp.speed} ft`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subrace / Lineage Selector */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                hasSubraces
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                {subracesSpeciesToDisplay?.subraces?.length > 0 && (
                  <SmoothSize
                    watchKey={subracesSpeciesToDisplay.id}
                    duration={250}
                    className="p-3 rounded-xl bg-dnd-panel/60 space-y-2"
                  >
                    <div className="text-xs font-semibold text-slate-300">
                      {ruleset === '2024' ? 'Choose Lineage / Ancestry for' : 'Choose Subrace for'} {subracesSpeciesToDisplay.name}:
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto custom-scroll pr-1">
                      {subracesSpeciesToDisplay.subraces.map((sub) => {
                        const isSubSel = selectedSubrace?.id === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSelectedSubraceId(sub.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isSubSel
                                ? 'bg-dnd-gold text-slate-950 font-bold'
                                : 'bg-dnd-card text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            {sub.subraceName || sub.name}
                          </button>
                        );
                      })}
                    </div>
                  </SmoothSize>
                )}
              </div>
            </div>

            {/* Selected Species Preview */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                hasSelectedSpecies
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                {displayedSpecies && (
                  <SmoothSize
                    watchKey={[displayedSpecies.id, selectedSubrace?.id, ruleset, selectedSpeciesFeat]}
                    duration={300}
                    className="p-3.5 rounded-xl bg-dnd-panel/70 space-y-2 text-xs text-slate-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-200 text-sm">
                        {selectedSubrace?.name || displayedSpecies.name}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {displayedSpecies.size && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-dnd-card text-[10px] font-medium text-slate-300 shadow-sm">
                            <User size={11} className="text-dnd-gold" />
                            <span>{displayedSpecies.size}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-dnd-card text-[10px] font-medium text-slate-300 shadow-sm">
                          <Footprints size={11} className="text-emerald-400" />
                          <span>{selectedSubrace?.speed || displayedSpecies.speed} ft Speed</span>
                        </span>
                        {(selectedSubrace?.darkvision || displayedSpecies.darkvision) > 0 && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-dnd-card text-[10px] font-medium text-slate-300 shadow-sm">
                            <Eye size={11} className="text-purple-400" />
                            <span>Darkvision {selectedSubrace?.darkvision || displayedSpecies.darkvision} ft</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 2014 Racial ASI */}
                    {ruleset === '2014' && (
                      <div className="text-[11px] text-dnd-gold font-medium">
                        Ability Bonuses:{' '}
                        {Object.entries({
                          ...(displayedSpecies.abilityBonuses || {}),
                          ...(selectedSubrace?.abilityBonuses || {}),
                        })
                          .filter(([k, v]) => typeof v === 'number' && v > 0)
                          .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                          .join(', ') || (getRacialChoiceConfig(displayedSpecies, selectedSubrace) ? 'Your Choice' : 'None')}
                      </div>
                    )}

                    {/* 2014 free ability picks (Half-Elf, Variant Human) */}
                    {ruleset === '2014' && (() => {
                      const cfg = getRacialChoiceConfig(displayedSpecies, selectedSubrace);
                      if (!cfg) return null;
                      const picked = Object.keys(racialChoice).filter((k) => cfg.from.includes(k));
                      return (
                        <div data-testid="racial-choice-card" className="space-y-1.5">
                          <div className="text-[11px] font-medium text-slate-300">
                            Choose {cfg.count} {cfg.count > 1 ? 'Abilities' : 'Ability'} for +{cfg.amount} ({picked.length}/{cfg.count}):
                          </div>
                          <SkillPickChips
                            skills={cfg.from}
                            picked={picked}
                            max={cfg.count}
                            getLabel={(k) => k.toUpperCase()}
                            onChange={(next) => setRacialChoice(Object.fromEntries(next.map((k) => [k, cfg.amount])))}
                          />
                        </div>
                      );
                    })()}

                    {/* Traits / Starting Features */}
                    <div className="space-y-2 pt-1 border-t border-white/5">
                      {getActiveSpeciesTraits(displayedSpecies, selectedSubrace).map((t) => {
                        const isFeatTrait = traitGrantsFeat(t);
                        return (
                          <div key={t.name} className="p-2.5 rounded-lg bg-dnd-card shadow-sm space-y-1.5">
                            <div className="font-bold text-white text-xs">{t.name}</div>
                            <p className="text-slate-300 text-[11px] leading-relaxed whitespace-pre-line">
                              {t.description}
                            </p>
                            {isFeatTrait && (
                              <FeatCombobox
                                key={`${selectedSpeciesId}-${selectedSubraceId}`}
                                value={selectedSpeciesFeat}
                                onChange={setSelectedSpeciesFeat}
                                options={speciesFeatOptions}
                                inputLabel="Species Starting Feat"
                                className="relative pt-1 max-w-xs"
                              />
                            )}
                            {isFeatTrait && selectedSpeciesFeatEntry?.description && (
                              <div
                                data-testid="selected-species-feat-description"
                                className="pt-2 mt-2 border-t border-white/5 space-y-1"
                              >
                                <p className="text-slate-300 text-[11px] leading-relaxed whitespace-pre-line">
                                  {selectedSpeciesFeatEntry.description}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </SmoothSize>
                )}
              </div>
            </div>
          </div>
        );

      case 'background':
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="flex items-center space-x-2">
                  <ScrollText size={14} className="text-dnd-gold shrink-0" />
                  <h4 className="text-sm font-bold text-slate-200 font-display">
                    Choose Your Background
                  </h4>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {ruleset === '2024'
                    ? 'Background determines ability score increases (+2/+1 or +1/+1/+1) and an Origin Feat.'
                    : 'Background provides story origins, skill proficiencies, and starting gear.'}
                </p>
              </div>

              {/* Search bar */}
              <div className="relative w-full sm:w-64 shrink-0">
                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-500 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search Backgrounds"
                  placeholder="Search backgrounds (e.g. Harper)..."
                  value={backgroundSearch}
                  onChange={(e) => setBackgroundSearch(e.target.value)}
                  className="w-full bg-dnd-panel rounded-lg pl-7 pr-12 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-dnd-gold/40 transition-colors"
                />
                {backgroundSearch && (
                  <button
                    type="button"
                    onClick={() => setBackgroundSearch('')}
                    className="absolute right-2 top-2 text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Cards from other books carry a third line (the book), so the list grows to keep three
                rows in view; SmoothSize eases the change in height */}
            <SmoothSize watchKey={[showMoreBackgroundBooks, filteredBackgrounds.length]} duration={300}>
            <div
              data-testid="background-grid"
              className={`${showMoreBackgroundBooks ? 'max-h-[250px]' : 'max-h-48'} overflow-y-auto custom-scroll p-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2`}
            >
              {filteredBackgrounds.map((bg) => {
                const isSel = selectedBackground?.id === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setSelectedBackgroundId(bg.id)}
                    className={`p-3 rounded-xl text-left transition-colors cursor-pointer shadow-sm ${
                      isSel
                        ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                        : 'bg-dnd-panel/50 hover:bg-dnd-panel'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-100 truncate">{bg.name}</div>
                    {(bg.originFeat || bg.originFeatCategory) && (
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        Feat: {[...(bg.originFeatOptions || (bg.originFeat ? [bg.originFeat] : [])), ...(bg.originFeatCategory ? [`Any ${bg.originFeatCategory}`] : [])].join(' or ')}
                      </div>
                    )}
                    {/* Which book, for everything outside the two Player's Handbooks */}
                    {bg.source && bg.source !== 'XPHB' && bg.source !== 'PHB' && (
                      <div className="text-[10px] text-slate-500 mt-0.5 truncate" title={bg.sourceName || bg.source}>
                        {bg.sourceName || bg.source}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            </SmoothSize>

            <button
              type="button"
              aria-pressed={showMoreBackgroundBooks}
              onClick={() => setShowMoreBackgroundBooks((on) => !on)}
              className="btn-hover px-2.5 py-1.5 rounded-lg bg-dnd-panel text-xs font-medium text-slate-300 cursor-pointer"
            >
              {showMoreBackgroundBooks ? 'Show Fewer Books' : `Show More Books (${hiddenBackgroundCount})`}
            </button>

            {/* Background Detail Viewer */}
            <div
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                hasSelectedBg
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none'
              }`}
            >
              <div className="overflow-hidden">
                {displayedBackground && (() => {
                  const featChoices = backgroundFeatChoices(displayedBackground, featsCatalogue);
                  const backgroundFeatName =
                    (featChoices.includes(backgroundFeatPick) && backgroundFeatPick) || displayedBackground.originFeat;
                  const originFeatEntry = backgroundFeatName
                    ? findCatalogFeat(backgroundFeatName, featsCatalogue, ruleset)
                    : null;
                  const skillChoice = displayedBackground.skillChoice;
                  const skillChoiceFrom = skillChoice
                    ? (skillChoice.from === 'all' ? SKILLS_DEFINITION.map((s) => s.key) : skillChoice.from).filter(
                        (sk) => !(displayedBackground.skillProficiencies || []).includes(sk)
                      )
                    : [];

                  return (
                    <SmoothSize
                      watchKey={[displayedBackground.id, ruleset, featsCatalogue.length, backgroundFeatName]}
                      duration={300}
                      className="p-3.5 rounded-xl bg-dnd-panel/70 space-y-2 text-xs text-slate-300"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-200 text-sm">{displayedBackground.name}</span>
                        {backgroundFeatName && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-dnd-gold/15 text-dnd-gold font-semibold">
                            {ruleset === '2024' ? 'Origin Feat' : 'Feat'}: {backgroundFeatName}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2 pt-1 border-t border-white/5">
                        {/* 2024 Background ASI Distribution Card */}
                        {ruleset === '2024' && displayedBackground.eligibleAbilities?.length > 0 && (() => {
                          const allocatedPoints = displayedBackground.eligibleAbilities.reduce(
                            (sum, ab) => sum + (bgBonusChoice[ab] || 0),
                            0
                          );
                          const remainingPoints = 3 - allocatedPoints;

                          return (
                            <div
                              data-testid="background-asi-card"
                              className="p-2.5 rounded-lg bg-dnd-card shadow-sm space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-bold text-white text-xs">
                                  Ability Score Boost (Eligible: {displayedBackground.eligibleAbilities.map((a) => a.toUpperCase()).join(', ')}):
                                </span>
                                <span className="text-[11px] font-bold text-dnd-gold">
                                  {remainingPoints} of 3 points remaining
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                Allocate up to +2 to one ability and +1 to another, or +1 to each of the three abilities.
                              </p>
                              <div className="flex flex-wrap gap-2.5 pt-0.5">
                                {displayedBackground.eligibleAbilities.map((ab) => {
                                  const val = bgBonusChoice[ab] || 0;
                                  const canMinus = val > 0;
                                  const canPlus = val < 2 && remainingPoints > 0;
                                  return (
                                    <div
                                      key={ab}
                                      className={`flex items-center space-x-2.5 px-3 py-1.5 rounded-xl transition-colors shadow-sm ${
                                        val > 0
                                          ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]'
                                          : 'bg-dnd-panel'
                                      }`}
                                    >
                                      <span className="text-xs font-bold text-slate-100">{ab.toUpperCase()}</span>
                                      <div className="flex items-center space-x-1.5">
                                        <button
                                          type="button"
                                          aria-label={`Decrease ${ab.toUpperCase()}`}
                                          disabled={!canMinus}
                                          onClick={() =>
                                            setBgBonusChoice((prev) => ({
                                              ...prev,
                                              [ab]: Math.max(0, (prev[ab] || 0) - 1),
                                            }))
                                          }
                                          className="w-5 h-5 rounded bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-xs font-bold"
                                        >
                                          -
                                        </button>
                                        <span className="font-bold text-xs text-dnd-gold w-6 text-center">
                                          +{val}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Increase ${ab.toUpperCase()}`}
                                          disabled={!canPlus}
                                          onClick={() =>
                                            setBgBonusChoice((prev) => ({
                                              ...prev,
                                              [ab]: Math.min(2, (prev[ab] || 0) + 1),
                                            }))
                                          }
                                          className="w-5 h-5 rounded bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-xs font-bold"
                                        >
                                          +
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Skills the background lets you pick (Cloistered Scholar, 2014 Haunted One) */}
                        {skillChoice && (
                          <div data-testid="background-skill-choice" className="space-y-1.5">
                            <div className="text-[11px] font-medium text-slate-300">
                              Choose {skillChoice.count} Skill {skillChoice.count === 1 ? 'Proficiency' : 'Proficiencies'} ({backgroundSkills.length}/{skillChoice.count}):
                            </div>
                            <SkillPickChips
                              skills={skillChoiceFrom}
                              picked={backgroundSkills}
                              max={skillChoice.count}
                              onChange={setBackgroundSkills}
                            />
                          </div>
                        )}

                        {/* Feat the background lets you pick (one of several, or any Dark Gift) */}
                        {featChoices.length > 0 && (
                          <div data-testid="background-feat-choice" className="space-y-1.5">
                            <div className="text-[11px] font-medium text-slate-300">
                              Choose 1 Feat{displayedBackground.originFeatCategory ? ` (or Any ${displayedBackground.originFeatCategory})` : ''}:
                            </div>
                            <SkillPickChips
                              skills={featChoices}
                              picked={backgroundFeatName ? [backgroundFeatName] : []}
                              max={1}
                              onChange={(next) => setBackgroundFeatPick(next[0] || backgroundFeatName || '')}
                              getLabel={(name) => name}
                            />
                          </div>
                        )}

                        {/* Origin Feat Details Card (2024, and the few older backgrounds that give a feat) */}
                        {backgroundFeatName && (
                          <div
                            data-testid="background-origin-feat-card"
                            className="p-2.5 rounded-lg bg-dnd-card shadow-sm space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-bold text-white text-xs">
                                {ruleset === '2024' ? 'Origin Feat' : 'Feat'}: {backgroundFeatName}
                              </div>
                              {originFeatEntry?.trackedResource && (
                                <span className="shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded bg-dnd-gold/15 text-dnd-gold">
                                  {originFeatEntry.trackedResource.max} /{' '}
                                  {originFeatEntry.trackedResource.resetOn || 'LR'}
                                </span>
                              )}
                            </div>
                            {originFeatEntry?.description && (
                              <p
                                data-testid="background-origin-feat-description"
                                className="text-slate-300 text-[11px] leading-relaxed whitespace-pre-line"
                              >
                                {originFeatEntry.description}
                              </p>
                            )}
                          </div>
                        )}

                        {/* 2014 Feature Card */}
                        {ruleset === '2014' && displayedBackground.feature && (
                          <div className="p-2.5 rounded-lg bg-dnd-card shadow-sm space-y-1">
                            <div className="font-bold text-white text-xs">
                              Feature: {displayedBackground.feature.name}
                            </div>
                            <p className="text-slate-300 text-[11px] leading-relaxed whitespace-pre-line">
                              {displayedBackground.feature.description}
                            </p>
                          </div>
                        )}
                      </div>
                    </SmoothSize>
                  );
                })()}
              </div>
            </div>
          </div>
        );

      case 'languages': {
        const autoSet = new Set(languageGrants.automatic);
        const stdPickedSet = new Set(chosenStandardLanguages);
        const bonusPickedSet = new Set(chosenBonusLanguages);
        const anySources = languageGrants.pickSources.filter((s) => s.pool === 'any');

        const toggleStandardLanguage = (lang) => {
          if (stdPickedSet.has(lang)) {
            setChosenStandardLanguages((prev) => prev.filter((l) => l !== lang));
          } else if (
            chosenStandardLanguages.length < languageGrants.standardPickCount &&
            !autoSet.has(lang) &&
            !bonusPickedSet.has(lang)
          ) {
            setChosenStandardLanguages((prev) => [...prev, lang]);
          }
        };

        const toggleBonusLanguage = (lang) => {
          if (bonusPickedSet.has(lang)) {
            setChosenBonusLanguages((prev) => prev.filter((l) => l !== lang));
          } else if (
            chosenBonusLanguages.length < languageGrants.anyPickCount &&
            !autoSet.has(lang) &&
            !stdPickedSet.has(lang)
          ) {
            setChosenBonusLanguages((prev) => [...prev, lang]);
          }
        };

        const renderLanguageChip = (lang, isPicked, isKnownElsewhere, onToggle) => (
          <button
            key={lang}
            type="button"
            disabled={isKnownElsewhere}
            title={isKnownElsewhere ? 'Already known' : lang}
            onClick={() => onToggle(lang)}
            className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors shadow-sm ${
              isKnownElsewhere
                ? 'bg-dnd-card/40 text-slate-500 opacity-50 cursor-not-allowed'
                : isPicked
                ? 'bg-dnd-card ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)] text-slate-100 font-bold cursor-pointer'
                : 'bg-dnd-card/70 text-slate-300 hover:bg-dnd-card cursor-pointer'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 transition-colors ${
                isPicked || isKnownElsewhere
                  ? 'bg-dnd-gold text-slate-950'
                  : 'bg-white/5 border border-white/20'
              }`}
            >
              {(isPicked || isKnownElsewhere) && <Check size={11} strokeWidth={3} />}
            </span>
            <span>{lang}</span>
          </button>
        );

        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <Languages size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Choose Your Languages
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {ruleset === '2024'
                  ? 'Every character knows Common plus 2 Standard Languages from their Origin, plus any class grants.'
                  : 'Languages are granted by your Race, Background, and Class features.'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-dnd-panel/70 space-y-3 text-xs text-slate-300">
              {/* Automatic / Known Languages */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-300">
                  Known Languages
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {languageGrants.automaticSources.map(({ language, source }) => (
                    <span
                      key={language}
                      className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-dnd-card text-xs font-medium text-slate-100 shadow-sm"
                    >
                      <Check size={12} className="text-dnd-gold shrink-0" />
                      <span>{language}</span>
                      <span className="text-[10px] text-slate-400">({source})</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* 2024 Origin Standard Language Picks */}
              {languageGrants.standardPickCount > 0 && (
                <div className="pt-2 border-t border-white/5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-slate-300">
                      Choose {languageGrants.standardPickCount} Standard{' '}
                      {languageGrants.standardPickCount === 1 ? 'Language' : 'Languages'} (
                      {chosenStandardLanguages.length}/{languageGrants.standardPickCount}):
                    </span>
                    <span className="text-[10px] text-slate-400">Origin</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {standardLanguagePool.map((lang) =>
                      renderLanguageChip(
                        lang,
                        stdPickedSet.has(lang),
                        autoSet.has(lang) || bonusPickedSet.has(lang),
                        toggleStandardLanguage
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Additional / Bonus Language Picks (2014 Race/Background/Class & 2024 Ranger Deft Explorer) */}
              {languageGrants.anyPickCount > 0 && (
                <div className="pt-2 border-t border-white/5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-slate-300">
                      Choose {languageGrants.anyPickCount} Additional{' '}
                      {languageGrants.anyPickCount === 1 ? 'Language' : 'Languages'} (
                      {chosenBonusLanguages.length}/{languageGrants.anyPickCount}):
                    </span>
                    {anySources.length > 0 && (
                      <span className="text-[10px] text-slate-400">
                        From:{' '}
                        {anySources
                          .map((s) => `${s.label} (+${s.count})`)
                          .join(', ')}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-medium text-slate-400">
                      Standard Languages
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {standardLanguagePool.map((lang) =>
                        renderLanguageChip(
                          lang,
                          bonusPickedSet.has(lang),
                          autoSet.has(lang) || stdPickedSet.has(lang),
                          toggleBonusLanguage
                        )
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-medium text-slate-400">
                      {ruleset === '2024' ? 'Rare Languages' : 'Exotic Languages'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rareLanguagePool.map((lang) =>
                        renderLanguageChip(
                          lang,
                          bonusPickedSet.has(lang),
                          autoSet.has(lang) || stdPickedSet.has(lang),
                          toggleBonusLanguage
                        )
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Zero extra picks (e.g. 2014 Dwarf + Soldier + Fighter) */}
              {languageGrants.totalPickCount === 0 && (
                <div className="pt-2 border-t border-white/5 text-xs text-slate-400">
                  Your current Race, Background, and Class do not grant additional language choices.
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'abilities':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <Zap size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Determine Your Ability Scores
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Establish your character&apos;s physical and mental capabilities.
              </p>
            </div>

            {/* Method selector buttons */}
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              {[
                { id: 'roll', label: 'Stat Roll', handler: switchToRoll },
                { id: 'custom', label: 'Custom', handler: switchToCustom },
                { id: 'standard', label: 'Standard Array', handler: switchToStandard },
                { id: 'pointbuy', label: 'Point Buy', handler: switchToPointBuy },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={m.handler}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    abilityMethod === m.id
                      ? 'bg-dnd-gold text-slate-950 font-bold'
                      : 'bg-dnd-panel text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Method-specific helper banners with uniform opening & closing animations */}
            {(() => {
              const hasTopCard = abilityMethod !== 'custom';
              if (hasTopCard) lastBannerMethodRef.current = abilityMethod;
              const displayedBannerMethod = hasTopCard ? abilityMethod : (lastBannerMethodRef.current || 'standard');

              return (
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                    hasTopCard
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    {displayedBannerMethod === 'roll' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-dnd-panel/60 text-xs text-slate-300 min-h-[40px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-400">Rolled Pool:</span>
                          {rollPool.map((r, i) => {
                            const assignedKey = ABILITY_KEYS.find((k) => rollAssignments[k] === i);
                            return (
                              <span
                                key={i}
                                title={`Dice: [${r.rolls.join(', ')}], dropped: ${r.dropped}`}
                                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-bold shadow-sm transition-colors ${
                                  assignedKey
                                    ? 'bg-dnd-card text-slate-400'
                                    : 'bg-dnd-gold/20 text-dnd-gold ring-1 ring-dnd-gold/40'
                                }`}
                              >
                                <span className="inline-flex justify-center min-w-[2ch] tabular-nums"><SlotNumber value={r.total} spinToken={spinToken} /></span>
                                {assignedKey && (
                                  <span className="text-[10px] text-dnd-gold font-semibold">
                                    ({assignedKey.toUpperCase()})
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={handleRollReroll}
                          className="text-dnd-gold hover:text-dnd-gold-light font-bold flex items-center space-x-1 cursor-pointer text-xs"
                        >
                          <RotateCcw size={12} />
                          <span>Re-roll Pool</span>
                        </button>
                      </div>
                    )}

                    {displayedBannerMethod === 'standard' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-dnd-panel/60 text-xs text-slate-300 min-h-[40px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-400">Standard Array Pool:</span>
                          {STANDARD_ARRAY.map((num) => {
                            const assignedKey = abilityMethod === 'standard'
                              ? ABILITY_KEYS.find((k) => baseScores[k] === num)
                              : null;
                            return (
                              <span
                                key={num}
                                className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-bold shadow-sm transition-colors ${
                                  assignedKey
                                    ? 'bg-dnd-card text-slate-400'
                                    : 'bg-dnd-gold/20 text-dnd-gold ring-1 ring-dnd-gold/40'
                                }`}
                              >
                                <span>{num}</span>
                                {assignedKey && (
                                  <span className="text-[10px] text-dnd-gold font-semibold">
                                    ({assignedKey.toUpperCase()})
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => setBaseScores({ str: null, dex: null, con: null, int: null, wis: null, cha: null })}
                          className="text-dnd-gold hover:text-dnd-gold-light font-bold flex items-center space-x-1 cursor-pointer text-xs"
                        >
                          <RotateCcw size={12} />
                          <span>Reset</span>
                        </button>
                      </div>
                    )}

                    {displayedBannerMethod === 'pointbuy' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-dnd-panel/60 text-xs text-slate-300 min-h-[40px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-400">Point Buy Budget:</span>
                          <span
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-bold shadow-sm transition-colors ${
                              pointBuyRemaining === 0
                                ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40'
                                : pointBuyRemaining > 0
                                ? 'bg-dnd-gold/20 text-dnd-gold ring-1 ring-dnd-gold/40'
                                : 'bg-red-500/20 text-red-400 ring-1 ring-red-500/40'
                            }`}
                          >
                            <span>{pointBuyRemaining}</span>
                            <span
                              className={`text-[10px] font-semibold ${
                                pointBuyRemaining === 0
                                  ? 'text-emerald-400'
                                  : pointBuyRemaining > 0
                                  ? 'text-dnd-gold'
                                  : 'text-red-400'
                              }`}
                            >
                              of {POINT_BUY_TOTAL} Remaining
                            </span>
                          </span>
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-xs font-bold shadow-sm bg-dnd-card text-slate-400">
                            <span>{Math.max(0, POINT_BUY_TOTAL - pointBuyRemaining)}</span>
                            <span className="text-[10px] text-slate-500 font-semibold">
                              Spent
                            </span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSpinToken((t) => t + 1);
                            setBaseScores({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 });
                          }}
                          className="text-dnd-gold hover:text-dnd-gold-light font-bold flex items-center space-x-1 cursor-pointer text-xs"
                        >
                          <RotateCcw size={12} />
                          <span>Reset</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* D&D Beyond-Style Unified Ability Score Grid */}
            <div className="grid items-start grid-cols-2 sm:grid-cols-3 gap-3">
              {ABILITY_KEYS.map((k) => {
                const rawBase = baseScores[k];
                const isAssigned = rawBase !== null && rawBase !== undefined && rawBase !== '';
                const base = isAssigned ? Number(rawBase) : 10;
                const bonus = abilityCalculation.bonuses[k] || 0;
                const finalVal = isAssigned ? abilityCalculation.finalScores[k] : null;
                const mod = isAssigned ? abilityCalculation.modifiers[k] : null;

                return (
                  <SmoothSize
                    key={k}
                    watchKey={abilityMethod}
                    duration={250}
                    className="p-3 rounded-xl bg-dnd-panel/70 shadow-sm flex flex-col items-center text-center space-y-2.5"
                  >
                    {/* Top: Ability Label */}
                    <div className="text-xs font-bold text-slate-100 tracking-wide">
                      {ABILITY_LABELS[k]}
                    </div>

                    {/* Middle: Base Score Input / Pool Assignment */}
                    <div className="w-full flex flex-col items-center justify-center min-h-[48px]">
                      {abilityMethod === 'standard' && (
                        <div className="space-y-1.5 w-full flex flex-col items-center animate-in fade-in duration-200">
                          <div
                            aria-label={`${ABILITY_LABELS[k]} Base Score`}
                            className="w-16 h-9 rounded-lg bg-dnd-card shadow-sm flex items-center justify-center text-base font-black text-slate-100"
                          >
                            {isAssigned ? rawBase : '—'}
                          </div>
                          <span className="text-[10px] text-slate-500 font-medium">
                            Assign :
                          </span>
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            {STANDARD_ARRAY.map((val) => {
                              const isThisSelected = rawBase === val;
                              const otherOwner = ABILITY_KEYS.find(
                                (otherKey) => otherKey !== k && baseScores[otherKey] === val
                              );
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  aria-label={`Assign ${val} to ${ABILITY_LABELS[k]}`}
                                  title={
                                    isThisSelected
                                      ? 'Click to unassign'
                                      : otherOwner
                                      ? `Currently on ${ABILITY_LABELS[otherOwner]} (click to swap)`
                                      : `Assign ${val}`
                                  }
                                  onClick={() => handleStandardArrayChange(k, val)}
                                  className={`px-1.5 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                                    isThisSelected
                                      ? 'bg-dnd-gold text-slate-950 shadow-sm scale-105'
                                      : otherOwner
                                      ? 'bg-dnd-card/50 text-slate-500 hover:text-slate-200 hover:bg-dnd-card'
                                      : 'bg-dnd-card text-slate-200 hover:bg-white/10 ring-1 ring-dnd-gold/40'
                                  }`}
                                >
                                  {val}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {abilityMethod === 'roll' && (
                        <div className="space-y-1.5 w-full flex flex-col items-center animate-in fade-in duration-200">
                          <div
                            aria-label={`${ABILITY_LABELS[k]} Base Score`}
                            className="w-16 h-9 rounded-lg bg-dnd-card shadow-sm flex items-center justify-center text-base font-black text-slate-100"
                          >
                            {isAssigned ? <SlotNumber value={rawBase} spinToken={spinToken} /> : '—'}
                          </div>
                          <span className="text-[10px] text-slate-500 font-medium">
                            Assign :
                          </span>
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            {rollPool.map((r, idx) => {
                              const isThisSelected = rollAssignments[k] === idx;
                              const otherOwner = ABILITY_KEYS.find(
                                (otherKey) => otherKey !== k && rollAssignments[otherKey] === idx
                              );
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  aria-label={`Assign roll ${r.total} to ${ABILITY_LABELS[k]}`}
                                  title={
                                    isThisSelected
                                      ? 'Click to unassign'
                                      : otherOwner
                                      ? `Currently on ${ABILITY_LABELS[otherOwner]} (click to swap)`
                                      : `Assign ${r.total} (Dice: ${r.rolls.join(', ')})`
                                  }
                                  onClick={() => handleRollAssignmentChange(k, idx)}
                                  className={`px-1.5 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                                    isThisSelected
                                      ? 'bg-dnd-gold text-slate-950 shadow-sm scale-105'
                                      : otherOwner
                                      ? 'bg-dnd-card/50 text-slate-500 hover:text-slate-200 hover:bg-dnd-card'
                                      : 'bg-dnd-card text-slate-200 hover:bg-white/10 ring-1 ring-dnd-gold/40'
                                  }`}
                                >
                                  <span className="inline-flex justify-center min-w-[2ch] tabular-nums">
                                    <SlotNumber value={r.total} spinToken={spinToken} />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {abilityMethod === 'pointbuy' && (
                        <div className="flex items-center space-x-1.5 animate-in fade-in duration-200">
                          <button
                            type="button"
                            aria-label={`Decrease base ${ABILITY_LABELS[k]}`}
                            disabled={!canPointBuyMinus(k)}
                            onClick={() => handlePointBuyChange(k, -1)}
                            className="w-7 h-8 rounded-lg bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-sm font-bold shadow-sm"
                          >
                            -
                          </button>
                          <div
                            aria-label={`${ABILITY_LABELS[k]} Base Score`}
                            className="w-12 h-9 rounded-lg bg-dnd-card shadow-sm flex items-center justify-center font-black text-base text-slate-100"
                          >
                            <SlotNumber value={base} spinToken={spinToken} />
                          </div>
                          <button
                            type="button"
                            aria-label={`Increase base ${ABILITY_LABELS[k]}`}
                            disabled={!canPointBuyPlus(k)}
                            onClick={() => handlePointBuyChange(k, 1)}
                            className="w-7 h-8 rounded-lg bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-sm font-bold shadow-sm"
                          >
                            +
                          </button>
                        </div>
                      )}

                      {abilityMethod === 'custom' && (
                        <div className="flex items-center space-x-1.5 animate-in fade-in duration-200">
                          <button
                            type="button"
                            aria-label={`Decrease base ${ABILITY_LABELS[k]}`}
                            disabled={base <= 1}
                            onClick={() => handleCustomStepper(k, -1)}
                            className="w-7 h-8 rounded-lg bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-sm font-bold shadow-sm"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            aria-label={`${ABILITY_LABELS[k]} Base Score`}
                            value={base}
                            onChange={(e) => handleCustomScoreChange(k, e.target.value)}
                            className="w-12 h-9 text-center rounded-lg bg-dnd-card text-slate-100 text-base font-black shadow-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:outline-none focus:ring-1 focus:ring-dnd-gold/40"
                          />
                          <button
                            type="button"
                            aria-label={`Increase base ${ABILITY_LABELS[k]}`}
                            disabled={base >= 30}
                            onClick={() => handleCustomStepper(k, 1)}
                            className="w-7 h-8 rounded-lg bg-dnd-card text-slate-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-sm font-bold shadow-sm"
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Bottom: Unified D&D Beyond-Style "Total: X" + Modifier + Bonus */}
                    <div className="w-full pt-1.5 flex flex-col items-center space-y-0.5 bg-dnd-card/60 rounded-lg py-1.5 px-2">
                      <div className="flex items-center justify-center space-x-1.5">
                        <span className="text-xs font-semibold text-slate-300">
                          Total:{' '}
                          <strong className="text-sm font-black text-slate-100">
                            {isAssigned ? <SlotNumber value={finalVal} spinToken={spinToken} /> : '—'}
                          </strong>
                        </span>
                        {isAssigned && (
                          <span className="text-xs font-bold text-dnd-gold">
                            ({formatModifier(mod)})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isAssigned && bonus !== 0 ? (
                          <span>
                            Base {base}{' '}
                            <span className="text-amber-400 font-semibold">
                              +{bonus} {ruleset === '2024' ? 'Background' : 'Species'}
                            </span>
                          </span>
                        ) : isAssigned ? (
                          <span>Base {base}</span>
                        ) : (
                          <span>Unassigned</span>
                        )}
                      </div>
                    </div>
                  </SmoothSize>
                );
              })}
            </div>
          </div>
        );

      case 'equipment':
        return (
          <div className="space-y-4">
            <div>
              <div className="flex items-center space-x-2">
                <Package size={14} className="text-dnd-gold shrink-0" />
                <h4 className="text-sm font-bold text-slate-200 font-display">
                  Prepare Your Equipment
                </h4>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Choose starting gear granted by your class and background.
              </p>
            </div>

            {(() => {
              const cardCls = (active) =>
                `p-4 rounded-xl text-left transition-colors cursor-pointer shadow-sm ${
                  active ? 'bg-dnd-panel ring-1 ring-white/30 shadow-[0_0_14px_rgba(255,255,255,0.09)]' : 'bg-dnd-panel/60 hover:bg-dnd-panel'
                }`;

              if (ruleset === '2014') {
                const dice = getWealthDice2014(selectedClass?.name);
                const roll = wealthRoll && wealthRoll.className === selectedClass?.name ? wealthRoll : null;
                const bgGp = parseBackgroundGp2014(selectedBackground?.equipmentText);
                const doRoll = () => {
                  const r = rollStartingWealth2014(selectedClass?.name);
                  setWealthRoll({ ...r, className: selectedClass?.name });
                  setWealthSpin((t) => t + 1);
                };
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setStartingWealthMode('gear');
                          scrollToBottom();
                        }}
                        className={cardCls(startingWealthMode === 'gear')}
                      >
                        <div className="text-sm font-bold text-slate-100">Class & Background Equipment</div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Take the standard gear from your class and background
                          {bgGp ? `, plus ${bgGp} GP from your background.` : '.'}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStartingWealthMode('wealth');
                          if (!roll) doRoll();
                          scrollToBottom();
                        }}
                        className={cardCls(startingWealthMode === 'wealth')}
                      >
                        <div className="text-sm font-bold text-slate-100">Starting Wealth</div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Roll {formatWealthDice(dice)} and forfeit all class and background equipment.
                        </p>
                      </button>
                    </div>
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                        startingWealthMode === 'wealth'
                          ? 'grid-rows-[1fr] opacity-100'
                          : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="rounded-xl bg-dnd-panel shadow-sm p-4 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-xs text-slate-400">
                              {selectedClass?.name || 'Class'} Starting Wealth ({formatWealthDice(dice)})
                            </div>
                            <div className="text-2xl font-black text-dnd-gold tabular-nums">
                              {roll ? <SlotNumber value={roll.total} spinToken={wealthSpin} /> : '—'}{' '}
                              <span className="text-sm font-bold">GP</span>
                            </div>
                            {roll && (
                              <div className="text-[11px] text-slate-500">
                                Dice: [{roll.rolls.join(', ')}]
                                {dice.multiplier > 1 ? ` × ${dice.multiplier}` : ''}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              doRoll();
                              scrollToBottom();
                            }}
                            className="text-dnd-gold hover:text-dnd-gold-light font-bold flex items-center space-x-1 cursor-pointer text-xs"
                          >
                            <RotateCcw size={12} />
                            <span>{roll ? 'Re-roll Gold' : 'Roll Gold'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              const renderPicker = (label, src, value, setValue) => {
                const opts = parseEquipmentOptions2024(src?.equipmentText);
                return (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-300">
                      {label}
                      {src?.name ? ` (${src.name})` : ''}
                    </div>
                    {opts.length === 0 ? (
                      <p className="text-xs text-slate-500">No equipment options available.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {opts.map((o) => {
                          const isGold = o.items.length === 0;
                          const gearCount = opts.filter((opt) => opt.items.length > 0).length;
                          const title = isGold
                            ? 'Starting Wealth'
                            : gearCount > 1
                            ? `${label} (${o.key})`
                            : label;
                          return (
                            <button
                              key={o.key}
                              type="button"
                              onClick={() => {
                                setValue(o.key);
                                scrollToBottom();
                              }}
                              className={cardCls(value === o.key)}
                            >
                              <div className="text-sm font-bold text-slate-100">
                                {title}
                              </div>
                              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                {isGold
                                  ? `Start with ${o.gp} GP to buy your own gear.`
                                  : `${o.items.join(', ')}${o.gp ? `, and ${o.gp} GP` : ''}.`}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              };
              const gpOf = (src, key) => {
                const opts = parseEquipmentOptions2024(src?.equipmentText);
                return (opts.find((o) => o.key === key) || opts[0])?.gp || 0;
              };
              const totalGp =
                gpOf(selectedClass, classEquipmentOption) +
                gpOf(selectedBackground, backgroundEquipmentOption);
              return (
                <div className="space-y-4">
                  {renderPicker('Class Equipment', selectedClass, classEquipmentOption, setClassEquipmentOption)}
                  {renderPicker(
                    'Background Equipment',
                    selectedBackground,
                    backgroundEquipmentOption,
                    setBackgroundEquipmentOption
                  )}
                  <div className="rounded-xl bg-dnd-panel shadow-sm p-3 flex items-center justify-between">
                    <span className="text-xs text-slate-400">Total Starting Gold</span>
                    <span className="text-sm font-black text-dnd-gold tabular-nums">{totalGp} GP</span>
                  </div>
                </div>
              );
            })()}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={`fixed inset-0 bg-black/50 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 ${enter.backdrop} overscroll-contain`}>
      {/* No outer shell: header, each section and the footer are separate containers with the same left and right edges */}
      <div className={`w-full max-w-3xl h-[88vh] sm:h-[90vh] max-h-[860px] flex flex-col gap-3 ${enter.panel}`}>
        <div data-testid="builder-header-card" className="bg-dnd-card rounded-2xl shadow-2xl overflow-hidden shrink-0">
        {/* Wizard Header */}
        <div className="px-5 py-3.5 border-b border-white/5 flex items-center justify-between bg-dnd-card shrink-0">
          <div className="flex items-center space-x-2.5">
            <span className="p-1.5 rounded-lg bg-dnd-gold/10 text-dnd-gold">
              <HandEye size={17} />
            </span>
            <div>
              <h3 className="text-base font-bold text-dnd-ivory tracking-tight font-display">
                Character Builder
              </h3>
              <p className="text-xs text-slate-400">
                Section {stepIndex + 1} of {steps.length} — {currentStep.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Exit Builder"
          >
            <X size={16} />
          </button>
        </div>

        {/* Step Progress Pill Bar */}
        <div
          ref={pillBarRef}
          className="px-5 py-2 bg-dnd-panel/40 flex items-center space-x-1.5 overflow-x-auto no-scrollbar shrink-0"
        >
          {steps.map((st, idx) => {
            const isActive = idx === stepIndex;
            const isCompleted = idx < stepIndex;
            return (
              <React.Fragment key={st.key}>
                {idx > 0 && (
                  <ChevronRight size={11} className="text-slate-600 shrink-0 select-none" />
                )}
                <button
                  type="button"
                  data-step-index={idx}
                  onClick={() => scrollToSection(st.key, idx)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-dnd-gold text-slate-950 font-bold shadow-sm'
                      : isCompleted
                      ? 'bg-white/5 text-slate-300 hover:bg-white/10'
                      : 'text-slate-500 hover:text-slate-400'
                  }`}
                >
                  <span className="opacity-60 mr-1">{idx + 1}.</span>
                  {st.label}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        </div>

        {/* Long Form Scrollable Content Body */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-3 rounded-2xl"
        >
          {isLoading ? (
            <div className="py-12 text-center text-slate-400 text-xs italic">
              Loading ruleset data from 5etools...
            </div>
          ) : (
            steps.map((st) => (
              <section
                key={st.key}
                id={`builder-section-${st.key}`}
                className="space-y-4 p-4 sm:p-5 rounded-2xl bg-dnd-card shadow-sm"
              >
                {renderSectionContent(st.key)}
              </section>
            ))
          )}
        </div>

        {/* Wizard Persistent Footer Controls */}
        <div data-testid="builder-footer-card" className="px-5 py-3.5 flex items-center justify-between bg-dnd-card rounded-2xl shadow-2xl shrink-0">
          <button
            type="button"
            aria-label={stepIndex === 0 ? 'Back to options' : 'Previous step'}
            disabled={stepIndex === 0 && !onBack}
            onClick={handleBack}
            className="flex items-center space-x-1 px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ChevronLeft size={14} />
            <span>Back</span>
          </button>

          <div className="flex items-center space-x-2">
            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                className="flex items-center space-x-1 px-4 py-1.5 rounded-lg bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                <span>Continue</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="flex items-center space-x-1.5 px-5 py-1.5 rounded-lg bg-dnd-gold hover:bg-dnd-gold-light text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
              >
                <Check size={14} strokeWidth={2.5} />
                <span>Create Character</span>
              </button>
            )}
          </div>
        </div>
      </div>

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
