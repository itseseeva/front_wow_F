import React, { useState, useEffect, useRef } from 'react';
import { ComboChain, ChainStep } from '../data/skillsLibrary';
import { HealStep, ManaStep, FlaskStep, BuffStep, DebuffStep } from '../types';
import {
  Plus,
  RotateCcw,
  X,
  Heart,
  Droplet,
  FlaskRound,
  Sword,
  Shield,
  Skull,
  PawPrint,
} from 'lucide-react';
import { Language, Theme } from '../utils/i18n';
import { soundFx } from '../utils/audio';
import { SpecularCard } from './ui/Specular';

interface Props {
  chains: ComboChain[];
  onChainsChange: (chains: ComboChain[]) => void;
  heals: HealStep[];
  onHealsChange: (heals: HealStep[]) => void;
  mana: ManaStep[];
  onManaChange: (mana: ManaStep[]) => void;
  flasks: FlaskStep[];
  onFlasksChange: (flasks: FlaskStep[]) => void;
  buffs: BuffStep[];
  onBuffsChange: (buffs: BuffStep[]) => void;
  debuffs: DebuffStep[];
  onDebuffsChange: (debuffs: DebuffStep[]) => void;
  gcdSeconds?: number;
  onGcdSecondsChange?: (seconds: number) => void;
  formBinds?: Array<{ key: string; kind: 'travel' | 'combat' }>;
  onFormBindsChange?: (binds: Array<{ key: string; kind: 'travel' | 'combat' }>) => void;
  activeCasting?: { chainId: string; stepId: string } | null;
  isBotRunning?: boolean;
  onToast?: (message: string) => void;
  onError?: (message: string) => void;
  language?: Language;
  theme?: Theme;
}

type SectionId = 'combat' | 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs' | 'travelForm';

type SelectedTarget =
  | { section: 'combat'; stepId: string }
  | { section: 'heals'; index: number }
  | { section: 'mana'; index: number }
  | { section: 'flasks'; index: number }
  | { section: 'buffs'; index: number }
  | { section: 'debuffs'; index: number }
  | { section: 'travelForm'; index: number }
  | null;

// Extract clean physical game key name (with optional CTRL/SHIFT/ALT modifiers) from KeyboardEvent
const getPhysicalKeyFromEvent = (e: KeyboardEvent | React.KeyboardEvent): string | null => {
  if (e.key === 'Escape') return null;
  if (
    ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key) ||
    [
      'ControlLeft',
      'ControlRight',
      'ShiftLeft',
      'ShiftRight',
      'AltLeft',
      'AltRight',
      'MetaLeft',
      'MetaRight',
    ].includes(e.code)
  ) {
    return null;
  }

  if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    return '';
  }

  let baseKey = '';

  // Numpad keys checked before generic punctuation so NumpadDivide/Subtract map to NUM/, NUM-
  if (e.code === 'NumpadAdd') {
    baseKey = 'NUM+';
  } else if (e.code === 'NumpadSubtract') {
    baseKey = 'NUM-';
  } else if (e.code === 'NumpadMultiply') {
    baseKey = 'NUM*';
  } else if (e.code === 'NumpadDivide') {
    baseKey = 'NUM/';
  } else if (e.code === 'NumpadDecimal') {
    baseKey = 'NUM.';
  } else if (e.code === 'NumpadEnter') {
    baseKey = 'NUMENTER';
  } else if (/^Numpad[0-9]$/.test(e.code)) {
    baseKey = 'NUM' + e.code.slice(6);
  } else if (e.code === 'PageUp' || e.key === 'PageUp') {
    baseKey = 'PAGEUP';
  } else if (e.code === 'PageDown' || e.key === 'PageDown') {
    baseKey = 'PAGEDOWN';
  } else if (e.code === 'Insert' || e.key === 'Insert') {
    baseKey = 'INSERT';
  } else if (e.code === 'Home' || e.key === 'Home') {
    baseKey = 'HOME';
  } else if (e.code === 'End' || e.key === 'End') {
    baseKey = 'END';
  } else if (e.key === 'Tab' || e.code === 'Tab') {
    baseKey = 'TAB';
  } else if (/^F([1-9]|1[0-2])$/i.test(e.code)) {
    baseKey = e.code.toUpperCase();
  } else if (/^F([1-9]|1[0-2])$/i.test(e.key)) {
    baseKey = e.key.toUpperCase();
  } else if (
    e.code === 'Backquote' ||
    e.key === '`' ||
    e.key === '~' ||
    e.key === 'ё' ||
    e.key === 'Ё'
  ) {
    baseKey = '`';
  } else if (e.code === 'Minus') {
    baseKey = '-';
  } else if (e.code === 'Equal') {
    baseKey = '=';
  } else if (e.code === 'BracketLeft') {
    baseKey = '[';
  } else if (e.code === 'BracketRight') {
    baseKey = ']';
  } else if (e.code === 'Semicolon') {
    baseKey = ';';
  } else if (e.code === 'Quote') {
    baseKey = "'";
  } else if (e.code === 'Slash') {
    baseKey = '/';
  } else if (e.code === 'Comma') {
    baseKey = ',';
  } else if (e.code === 'Period') {
    baseKey = '.';
  } else if (e.code === 'Backslash') {
    baseKey = '\\';
  } else if (e.code.startsWith('Key')) {
    baseKey = e.code.slice(3).toUpperCase();
  } else if (e.code.startsWith('Digit')) {
    baseKey = e.code.slice(5);
  } else if (e.key === ' ' || e.code === 'Space') {
    baseKey = 'SPACE';
  } else if (e.key === 'ArrowUp' || e.code === 'ArrowUp') {
    baseKey = 'UP';
  } else if (e.key === 'ArrowDown' || e.code === 'ArrowDown') {
    baseKey = 'DOWN';
  } else if (e.key === 'ArrowLeft' || e.code === 'ArrowLeft') {
    baseKey = 'LEFT';
  } else if (e.key === 'ArrowRight' || e.code === 'ArrowRight') {
    baseKey = 'RIGHT';
  } else if (e.key === 'Backspace') {
    baseKey = 'BACKSPACE';
  } else if (e.key === 'Delete') {
    baseKey = 'DELETE';
  } else {
    baseKey = e.key.toUpperCase();
  }

  if (!baseKey) return null;

  const mods: string[] = [];
  if (e.ctrlKey) mods.push('CTRL');
  if (e.shiftKey) mods.push('SHIFT');
  if (e.altKey) mods.push('ALT');

  return mods.length > 0 ? `${mods.join('+')}+${baseKey}` : baseKey;
};

interface InlinePercentInputProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (raw: string) => void;
  onBlur: () => void;
  onFocus?: () => void;
}

const InlinePercentInput: React.FC<InlinePercentInputProps> = ({
  label,
  value,
  placeholder,
  onChange,
  onBlur,
  onFocus,
}) => (
  <div className="inline-flex items-center gap-1.5">
    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{label}</span>
    <div className="inline-flex items-center gap-0.5 h-7 px-2 rounded-md border border-black/15 dark:border-white/15 focus-within:border-zinc-950 dark:focus-within:border-white bg-transparent">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        onBlur={onBlur}
        className="w-8 bg-transparent text-center font-mono tabular-nums font-bold text-xs text-zinc-950 dark:text-white outline-none"
      />
      <span className="text-[10px] font-mono text-zinc-500">%</span>
    </div>
  </div>
);

interface InlineDurationInputProps {
  label: string;
  unit: string;
  value: string;
  placeholder: string;
  onChange: (raw: string) => void;
  onBlur: () => void;
  onFocus?: () => void;
}

const InlineDurationInput: React.FC<InlineDurationInputProps> = ({
  label,
  unit,
  value,
  placeholder,
  onChange,
  onBlur,
  onFocus,
}) => (
  <div className="inline-flex items-center gap-1.5">
    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{label}</span>
    <div className="inline-flex items-center gap-0.5 h-7 px-2 rounded-md border border-black/15 dark:border-white/15 focus-within:border-zinc-950 dark:focus-within:border-white bg-transparent">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        onBlur={onBlur}
        className="w-9 bg-transparent text-center font-mono tabular-nums font-bold text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-600 outline-none"
      />
      <span className="text-[10px] font-mono text-zinc-500">{unit}</span>
    </div>
  </div>
);

const clampGcdSeconds = (val: number): number => {
  if (!Number.isFinite(val)) return 1.5;
  return Math.round(Math.min(2.0, Math.max(0.5, val)) * 10) / 10;
};

export const ComboSequence: React.FC<Props> = ({
  chains,
  onChainsChange,
  heals = [],
  onHealsChange,
  mana = [],
  onManaChange,
  flasks = [],
  onFlasksChange,
  buffs = [],
  onBuffsChange,
  debuffs = [],
  onDebuffsChange,
  gcdSeconds = 1.5,
  onGcdSecondsChange,
  formBinds = [],
  onFormBindsChange,
  activeCasting = null,
  language = 'ru',
}) => {
  const isRu = language === 'ru';

  const currentChain = chains[0] || {
    id: 'chain_1',
    name: 'Боевая ротация',
    order: 1,
    cooldown: 0,
    triggerAfterChainId: 'always',
    steps: [],
  };

  const combatSteps = currentChain.steps.filter(
    (s) => s.stepType !== 'water' && s.stepType !== 'potion' && s.stepType !== 'paw'
  );

  // Unified single selection (opens inline settings editor for Heals / Mana / Debuffs)
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(null);

  // Active blinking tile waiting for direct keyboard rebind
  const [capturingTarget, setCapturingTarget] = useState<SelectedTarget>(null);

  // Active '+' capture section
  const [addingSection, setAddingSection] = useState<SectionId | null>(null);
  const addingBtnRef = useRef<HTMLButtonElement | null>(null);

  // Scoped drag-and-drop per section
  const [dragState, setDragState] = useState<{ section: SectionId; fromIdx: number } | null>(null);
  const [dragOver, setDragOver] = useState<{ section: SectionId; idx: number } | null>(null);

  // Buffered numeric strings for smooth editing
  const [gcdStr, setGcdStr] = useState<string>(() => clampGcdSeconds(gcdSeconds).toFixed(1));
  const isGcdFocusedRef = useRef<boolean>(false);
  const [manaMpStr, setManaMpStr] = useState<string>('40');
  const [healDurationStr, setHealDurationStr] = useState<string>('');
  const [debuffDurationStr, setDebuffDurationStr] = useState<string>('');

  // Sync GCD display when prop updates externally
  useEffect(() => {
    if (!isGcdFocusedRef.current) {
      setGcdStr(clampGcdSeconds(gcdSeconds).toFixed(1));
    }
  }, [gcdSeconds]);

  // Non-destructive preview editor state when InteractiveTourGuide highlights an editor of an empty section
  const [tourPreviewSection, setTourPreviewSection] = useState<'mana' | null>(null);

  const lastSelectionKeyRef = useRef<string | null>(null);
  const suppressTileClickUntilRef = useRef<number>(0);
  const manaRef = useRef(mana);
  manaRef.current = mana;

  // Auto-open the matching inline editor when the Interactive Tour jumps to a bind-editing step
  useEffect(() => {
    const handleRotationTourStep = (e: Event) => {
      const selector = (e as CustomEvent<{ selector: string | null }>).detail?.selector ?? null;
      // Never leave a tile actively capturing keys while navigating the guided tour
      setCapturingTarget(null);
      if (selector === '[data-tour="rotation-mana-editor"]') {
        if (manaRef.current.length > 0) {
          setTourPreviewSection(null);
          setSelectedTarget({ section: 'mana', index: 0 });
        } else {
          setSelectedTarget(null);
          setTourPreviewSection('mana');
        }
      } else if (selector) {
        // When highlighting a whole section, collapse editors for a clean spotlight
        setTourPreviewSection(null);
        setSelectedTarget(null);
      } else {
        setTourPreviewSection(null);
      }
    };

    window.addEventListener('wowbot:rotation-tour-step', handleRotationTourStep);
    return () => window.removeEventListener('wowbot:rotation-tour-step', handleRotationTourStep);
  }, []);

  useEffect(() => {
    if (addingSection && addingBtnRef.current) {
      addingBtnRef.current.focus();
    }
  }, [addingSection]);

  // Keep selection valid if lists shrink
  useEffect(() => {
    if (!selectedTarget) return;
    if (selectedTarget.section === 'combat') {
      if (!combatSteps.some((s) => s.id === selectedTarget.stepId)) {
        setSelectedTarget(null);
      }
    } else if (selectedTarget.section === 'heals' && selectedTarget.index >= heals.length) {
      setSelectedTarget(heals.length > 0 ? { section: 'heals', index: heals.length - 1 } : null);
    } else if (selectedTarget.section === 'mana' && selectedTarget.index >= mana.length) {
      setSelectedTarget(mana.length > 0 ? { section: 'mana', index: mana.length - 1 } : null);
    } else if (selectedTarget.section === 'flasks' && selectedTarget.index >= flasks.length) {
      setSelectedTarget(flasks.length > 0 ? { section: 'flasks', index: flasks.length - 1 } : null);
    } else if (selectedTarget.section === 'buffs' && selectedTarget.index >= buffs.length) {
      setSelectedTarget(buffs.length > 0 ? { section: 'buffs', index: buffs.length - 1 } : null);
    } else if (selectedTarget.section === 'debuffs' && selectedTarget.index >= debuffs.length) {
      setSelectedTarget(debuffs.length > 0 ? { section: 'debuffs', index: debuffs.length - 1 } : null);
    } else if (selectedTarget.section === 'travelForm' && selectedTarget.index >= formBinds.length) {
      setSelectedTarget(
        formBinds.length > 0 ? { section: 'travelForm', index: formBinds.length - 1 } : null
      );
    }
  }, [
    selectedTarget,
    combatSteps.length,
    heals.length,
    mana.length,
    flasks.length,
    buffs.length,
    debuffs.length,
    formBinds.length,
  ]);

  // Sync string buffers when selection changes
  useEffect(() => {
    if (!selectedTarget) {
      lastSelectionKeyRef.current = null;
      return;
    }

    const selKey =
      selectedTarget.section === 'combat'
        ? `combat:${selectedTarget.stepId}`
        : `${selectedTarget.section}:${selectedTarget.index}`;

    if (lastSelectionKeyRef.current === selKey) return;
    lastSelectionKeyRef.current = selKey;

    if (selectedTarget.section === 'mana') {
      const item = mana[selectedTarget.index];
      if (item) setManaMpStr(String(item.mpBelowPercent ?? 40));
    } else if (selectedTarget.section === 'heals') {
      const item = heals[selectedTarget.index];
      if (item) setHealDurationStr(item.durationSec != null ? String(item.durationSec) : '');
    } else if (selectedTarget.section === 'debuffs') {
      const item = debuffs[selectedTarget.index];
      if (item) setDebuffDurationStr(item.durationSec != null ? String(item.durationSec) : '');
    }
  }, [selectedTarget, mana, heals, debuffs]);

  // Cancel blinking tile capture immediately when clicking anywhere outside a bind tile (e.g. MP below input, mode buttons, background)
  useEffect(() => {
    if (!capturingTarget) return;

    const handleDocMouseDown = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('[data-repeat-btn="true"]')) {
        setCapturingTarget(null);
        return;
      }
      if (e.target instanceof Element && e.target.closest('[data-bind-tile="true"]')) {
        return;
      }
      setCapturingTarget(null);
    };

    const handleWindowBlur = () => {
      setCapturingTarget(null);
    };

    document.addEventListener('mousedown', handleDocMouseDown, true);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown, true);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [capturingTarget]);

  // Keep capturingTarget valid if lists shrink
  useEffect(() => {
    if (!capturingTarget) return;
    if (capturingTarget.section === 'combat') {
      if (!combatSteps.some((s) => s.id === capturingTarget.stepId)) setCapturingTarget(null);
    } else if (capturingTarget.section === 'heals' && capturingTarget.index >= heals.length) {
      setCapturingTarget(null);
    } else if (capturingTarget.section === 'mana' && capturingTarget.index >= mana.length) {
      setCapturingTarget(null);
    } else if (capturingTarget.section === 'flasks' && capturingTarget.index >= flasks.length) {
      setCapturingTarget(null);
    } else if (capturingTarget.section === 'buffs' && capturingTarget.index >= buffs.length) {
      setCapturingTarget(null);
    } else if (capturingTarget.section === 'debuffs' && capturingTarget.index >= debuffs.length) {
      setCapturingTarget(null);
    } else if (capturingTarget.section === 'travelForm' && capturingTarget.index >= formBinds.length) {
      setCapturingTarget(null);
    }
  }, [
    capturingTarget,
    combatSteps.length,
    heals.length,
    mana.length,
    flasks.length,
    buffs.length,
    debuffs.length,
    formBinds.length,
  ]);

  // ---------- Generic selection sync for array sections ----------
  const syncSelectionAfterReorder = (
    sec: 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs' | 'travelForm',
    fromIdx: number,
    toIdx: number
  ) => {
    if (selectedTarget?.section !== sec) return;
    let nextIndex = selectedTarget.index;
    if (selectedTarget.index === fromIdx) {
      nextIndex = toIdx;
    } else if (fromIdx < selectedTarget.index && toIdx >= selectedTarget.index) {
      nextIndex = selectedTarget.index - 1;
    } else if (fromIdx > selectedTarget.index && toIdx <= selectedTarget.index) {
      nextIndex = selectedTarget.index + 1;
    }
    lastSelectionKeyRef.current = `${sec}:${nextIndex}`;
    setSelectedTarget({ section: sec, index: nextIndex });
  };

  const syncSelectionAfterDelete = (
    sec: 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs' | 'travelForm',
    delIdx: number
  ) => {
    if (selectedTarget?.section !== sec) return;
    if (selectedTarget.index === delIdx) {
      setSelectedTarget(null);
    } else if (selectedTarget.index > delIdx) {
      const nextIndex = selectedTarget.index - 1;
      lastSelectionKeyRef.current = `${sec}:${nextIndex}`;
      setSelectedTarget({ section: sec, index: nextIndex });
    }
  };

  // ---------- 1. COMBAT handlers ----------
  const handleReorderCombatSteps = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    if (fromIdx >= combatSteps.length || toIdx >= combatSteps.length) return;
    soundFx.playClick();
    const nextSteps = [...combatSteps];
    const [moved] = nextSteps.splice(fromIdx, 1);
    nextSteps.splice(toIdx, 0, moved);
    onChainsChange(
      chains.map((c) => (c.id === currentChain.id ? { ...c, steps: nextSteps } : c))
    );
  };

  const handleUpdateCombatStep = (stepId: string, patch: Partial<ChainStep>) => {
    onChainsChange(
      chains.map((c) => {
        if (c.id !== currentChain.id) return c;
        return {
          ...c,
          steps: c.steps.map((s) =>
            s.id === stepId
              ? {
                  ...s,
                  ...patch,
                  key: patch.key !== undefined ? patch.key.toUpperCase() : s.key,
                  actionType: 'press' as const,
                }
              : s
          ),
        };
      })
    );
  };

  const handleAddCombatStep = (key: string) => {
    soundFx.playClick();
    const newId = `step_${Date.now()}_${combatSteps.length + 1}`;
    const newStep: ChainStep = {
      id: newId,
      key: key.toUpperCase(),
      castTimeSeconds: 0,
      skillCooldownSeconds: 0,
      repeatCount: 1,
      actionType: 'press',
      stepType: 'skill',
    };
    onChainsChange(
      chains.map((c) => (c.id === currentChain.id ? { ...c, steps: [...combatSteps, newStep] } : c))
    );
    setAddingSection(null);
    setCapturingTarget(null);
    setSelectedTarget(null);
  };

  const handleDeleteCombatStep = (stepId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onChainsChange(
      chains.map((c) =>
        c.id === currentChain.id ? { ...c, steps: combatSteps.filter((s) => s.id !== stepId) } : c
      )
    );
    if (selectedTarget?.section === 'combat' && selectedTarget.stepId === stepId) {
      setSelectedTarget(null);
    }
  };

  const handleResetCombat = () => {
    soundFx.playClick();
    const freshId = `step_${Date.now()}_1`;
    onChainsChange(
      chains.map((c) =>
        c.id === currentChain.id
          ? {
              ...c,
              steps: [
                {
                  id: freshId,
                  key: '1',
                  castTimeSeconds: 0,
                  skillCooldownSeconds: 0,
                  repeatCount: 1,
                  actionType: 'press' as const,
                  stepType: 'skill' as const,
                },
              ],
            }
          : c
      )
    );
    setCapturingTarget(null);
    setSelectedTarget(null);
  };

  // ---------- 2. HEALS handlers ----------
  const handleAddHeal = (key: string) => {
    soundFx.playClick();
    const next: HealStep[] = [...heals, { key: key.toUpperCase(), hot: false, durationSec: null }];
    onHealsChange(next);
    setAddingSection(null);
    setCapturingTarget(null);
    setSelectedTarget({ section: 'heals', index: next.length - 1 });
  };

  const handleUpdateHeal = (idx: number, patch: Partial<HealStep>) => {
    onHealsChange(
      heals.map((item, i) =>
        i === idx
          ? { ...item, ...patch, key: patch.key !== undefined ? patch.key.toUpperCase() : item.key }
          : item
      )
    );
  };

  const handleReorderHeals = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= heals.length || toIdx >= heals.length) {
      return;
    }
    soundFx.playClick();
    const next = [...heals];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onHealsChange(next);
    syncSelectionAfterReorder('heals', fromIdx, toIdx);
  };

  const handleDeleteHeal = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onHealsChange(heals.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('heals', idx);
  };

  const handleResetHeals = () => {
    soundFx.playClick();
    onHealsChange([]);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'heals') setSelectedTarget(null);
  };

  // ---------- 3. MANA handlers ----------
  const handleAddMana = (key: string) => {
    soundFx.playClick();
    const next: ManaStep[] = [
      ...mana,
      { key: key.toUpperCase(), mpBelowPercent: 40, manaKind: 'skill' },
    ];
    onManaChange(next);
    setAddingSection(null);
    setSelectedTarget({ section: 'mana', index: next.length - 1 });
  };

  const handleUpdateMana = (idx: number, patch: Partial<ManaStep>) => {
    onManaChange(
      mana.map((item, i) =>
        i === idx
          ? { ...item, ...patch, key: patch.key !== undefined ? patch.key.toUpperCase() : item.key }
          : item
      )
    );
  };

  const handleReorderMana = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= mana.length || toIdx >= mana.length) {
      return;
    }
    soundFx.playClick();
    const next = [...mana];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onManaChange(next);
    syncSelectionAfterReorder('mana', fromIdx, toIdx);
  };

  const handleDeleteMana = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onManaChange(mana.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('mana', idx);
  };

  const handleResetMana = () => {
    soundFx.playClick();
    onManaChange([]);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'mana') setSelectedTarget(null);
  };

  // ---------- 4. FLASKS handlers ----------
  const handleAddFlask = (key: string) => {
    soundFx.playClick();
    const next: FlaskStep[] = [...flasks, { key: key.toUpperCase() }];
    onFlasksChange(next);
    setAddingSection(null);
    setCapturingTarget(null);
    setSelectedTarget(null);
  };

  const handleUpdateFlask = (idx: number, patch: Partial<FlaskStep>) => {
    onFlasksChange(
      flasks.map((item, i) =>
        i === idx
          ? { ...item, ...patch, key: patch.key !== undefined ? patch.key.toUpperCase() : item.key }
          : item
      )
    );
  };

  const handleReorderFlasks = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= flasks.length ||
      toIdx >= flasks.length
    ) {
      return;
    }
    soundFx.playClick();
    const next = [...flasks];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onFlasksChange(next);
    syncSelectionAfterReorder('flasks', fromIdx, toIdx);
  };

  const handleDeleteFlask = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onFlasksChange(flasks.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('flasks', idx);
  };

  const handleResetFlasks = () => {
    soundFx.playClick();
    onFlasksChange([]);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'flasks') setSelectedTarget(null);
  };

  // ---------- 5. BUFFS handlers ----------
  const handleAddBuff = (key: string) => {
    soundFx.playClick();
    const next: BuffStep[] = [...buffs, { key: key.toUpperCase() }];
    onBuffsChange(next);
    setAddingSection(null);
    setCapturingTarget(null);
    setSelectedTarget(null);
  };

  const handleUpdateBuff = (idx: number, patch: Partial<BuffStep>) => {
    onBuffsChange(
      buffs.map((item, i) =>
        i === idx
          ? { ...item, ...patch, key: patch.key !== undefined ? patch.key.toUpperCase() : item.key }
          : item
      )
    );
  };

  const handleReorderBuffs = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= buffs.length ||
      toIdx >= buffs.length
    ) {
      return;
    }
    soundFx.playClick();
    const next = [...buffs];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onBuffsChange(next);
    syncSelectionAfterReorder('buffs', fromIdx, toIdx);
  };

  const handleDeleteBuff = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onBuffsChange(buffs.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('buffs', idx);
  };

  const handleResetBuffs = () => {
    soundFx.playClick();
    onBuffsChange([]);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'buffs') setSelectedTarget(null);
  };

  // ---------- 6. DEBUFFS handlers ----------
  const handleAddDebuff = (key: string) => {
    soundFx.playClick();
    const next: DebuffStep[] = [...debuffs, { key: key.toUpperCase(), durationSec: null }];
    onDebuffsChange(next);
    setAddingSection(null);
    setCapturingTarget(null);
    setSelectedTarget({ section: 'debuffs', index: next.length - 1 });
  };

  const handleUpdateDebuff = (idx: number, patch: Partial<DebuffStep>) => {
    onDebuffsChange(
      debuffs.map((item, i) =>
        i === idx
          ? { ...item, ...patch, key: patch.key !== undefined ? patch.key.toUpperCase() : item.key }
          : item
      )
    );
  };

  const handleReorderDebuffs = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= debuffs.length ||
      toIdx >= debuffs.length
    ) {
      return;
    }
    soundFx.playClick();
    const next = [...debuffs];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onDebuffsChange(next);
    syncSelectionAfterReorder('debuffs', fromIdx, toIdx);
  };

  const handleDeleteDebuff = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onDebuffsChange(debuffs.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('debuffs', idx);
  };

  const handleResetDebuffs = () => {
    soundFx.playClick();
    onDebuffsChange([]);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'debuffs') setSelectedTarget(null);
  };

  // ---------- 7. TRAVEL / COMBAT FORM handlers ----------
  const handleAddFormBind = (key: string) => {
    const normalizedKey = key.trim().toUpperCase();
    setAddingSection(null);
    setCapturingTarget(null);
    if (!normalizedKey) return;
    const hasTravel = formBinds.some((fb) => fb.kind === 'travel');
    const hasCombat = formBinds.some((fb) => fb.kind === 'combat');
    if (hasTravel && hasCombat) return;
    soundFx.playClick();
    const nextKind: 'travel' | 'combat' = hasTravel ? 'combat' : 'travel';
    const next = [...formBinds, { key: normalizedKey, kind: nextKind }];
    onFormBindsChange?.(next);
    setSelectedTarget({ section: 'travelForm', index: next.length - 1 });
  };

  const handleUpdateFormBind = (
    idx: number,
    patch: Partial<{ key: string; kind: 'travel' | 'combat' }>
  ) => {
    if (patch.kind !== undefined) {
      const duplicateKind = formBinds.some((fb, i) => i !== idx && fb.kind === patch.kind);
      if (duplicateKind) return;
    }
    if (patch.key !== undefined && !patch.key.trim()) {
      handleDeleteFormBind(idx);
      return;
    }
    onFormBindsChange?.(
      formBinds.map((item, i) =>
        i === idx
          ? {
              ...item,
              ...patch,
              key: patch.key !== undefined ? patch.key.trim().toUpperCase() : item.key,
            }
          : item
      )
    );
  };

  const handleReorderFormBinds = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= formBinds.length ||
      toIdx >= formBinds.length
    ) {
      return;
    }
    soundFx.playClick();
    const next = [...formBinds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onFormBindsChange?.(next);
    syncSelectionAfterReorder('travelForm', fromIdx, toIdx);
  };

  const handleDeleteFormBind = (idx: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundFx.playClick();
    onFormBindsChange?.(formBinds.filter((_, i) => i !== idx));
    syncSelectionAfterDelete('travelForm', idx);
  };

  const handleResetFormBinds = () => {
    soundFx.playClick();
    onFormBindsChange?.([]);
    setAddingSection(null);
    setCapturingTarget(null);
    if (selectedTarget?.section === 'travelForm') setSelectedTarget(null);
  };

  // Active item lookups (Heals, Mana, Debuffs, and Travel/Combat Forms have extra settings beyond the key)
  const selectedHealItem =
    selectedTarget?.section === 'heals' ? heals[selectedTarget.index] || null : null;

  const selectedManaItem =
    selectedTarget?.section === 'mana' ? mana[selectedTarget.index] || null : null;

  const selectedDebuffItem =
    selectedTarget?.section === 'debuffs' ? debuffs[selectedTarget.index] || null : null;

  const selectedFormBindItem =
    selectedTarget?.section === 'travelForm' ? formBinds[selectedTarget.index] || null : null;

  // Direct keyboard listener when a bind tile is blinking & waiting for a key
  useEffect(() => {
    if (!capturingTarget) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Never intercept typing/pasting inside text inputs, textareas, selects, or editable fields
      const el = (e.target instanceof HTMLElement ? e.target : document.activeElement) as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        setCapturingTarget(null);
        return;
      }

      // Never intercept OS meta/Win/Cmd shortcuts
      if (e.metaKey) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setCapturingTarget(null);
        return;
      }

      const captured = getPhysicalKeyFromEvent(e);
      if (captured === null) return;

      e.preventDefault();
      e.stopPropagation();
      const nextKey = captured.toUpperCase();

      if (capturingTarget.section === 'combat') {
        handleUpdateCombatStep(capturingTarget.stepId, { key: nextKey });
      } else if (capturingTarget.section === 'heals') {
        handleUpdateHeal(capturingTarget.index, { key: nextKey });
      } else if (capturingTarget.section === 'mana') {
        handleUpdateMana(capturingTarget.index, { key: nextKey });
      } else if (capturingTarget.section === 'flasks') {
        handleUpdateFlask(capturingTarget.index, { key: nextKey });
      } else if (capturingTarget.section === 'buffs') {
        handleUpdateBuff(capturingTarget.index, { key: nextKey });
      } else if (capturingTarget.section === 'debuffs') {
        handleUpdateDebuff(capturingTarget.index, { key: nextKey });
      } else if (capturingTarget.section === 'travelForm') {
        handleUpdateFormBind(capturingTarget.index, { key: nextKey });
      }

      soundFx.playClick();
      setCapturingTarget(null);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [capturingTarget, chains, heals, mana, flasks, buffs, debuffs, formBinds, onFormBindsChange]);

  const handleTileClick = (target: NonNullable<SelectedTarget>) => {
    setAddingSection(null);
    setTourPreviewSection(null);

    // Blur any previously focused input so the next key goes straight into the blinking bind tile
    if (
      document.activeElement instanceof HTMLElement &&
      (document.activeElement.tagName === 'INPUT' ||
        document.activeElement.tagName === 'TEXTAREA' ||
        document.activeElement.tagName === 'SELECT')
    ) {
      document.activeElement.blur();
    }

    // Open inline settings editor for sections with extra parameters (Heals, Mana, Debuffs, Travel/Combat Form)
    if (
      target.section === 'heals' ||
      target.section === 'mana' ||
      target.section === 'debuffs' ||
      target.section === 'travelForm'
    ) {
      setSelectedTarget(target);
    } else {
      setSelectedTarget(null);
    }

    // Toggle blinking key-capture directly on the clicked tile
    const isSame =
      capturingTarget !== null &&
      capturingTarget.section === target.section &&
      (target.section === 'combat'
        ? capturingTarget.section === 'combat' && capturingTarget.stepId === target.stepId
        : capturingTarget.section !== 'combat' && capturingTarget.index === target.index);

    setCapturingTarget(isSame ? null : target);
  };

  // Stealth ghost SpecularCard containers with thin white bottom hairline (matching ScheduleView & SettingsView)
  const ghostSectionClass =
    'container-line group/section w-full rounded-2xl border border-transparent hover:border-black/10 dark:hover:border-white/[0.08] bg-transparent p-3.5 sm:p-4 transition-all duration-200';

  const sectionContentClass = 'flex flex-col gap-2.5';

  const headerDividerClass =
    'flex items-start sm:items-center justify-between gap-2 pb-1.5 border-b border-transparent group-hover/section:border-black/[0.07] dark:group-hover/section:border-white/[0.07] transition-colors duration-200';

  const tileClass = (
    isSelected: boolean,
    isCapturing: boolean,
    isDragged: boolean,
    isDragTarget: boolean
  ) =>
    `min-w-[44px] h-11 rounded-lg px-1.5 py-1 relative flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-150 group select-none ${
      isDragged
        ? 'opacity-30 scale-90 border border-dashed border-zinc-400 dark:border-zinc-500'
        : isDragTarget
        ? 'border-2 border-zinc-950 dark:border-white scale-105 bg-black/10 dark:bg-white/15 z-30'
        : isCapturing
        ? 'border-2 border-zinc-950 dark:border-white text-zinc-950 dark:text-white bg-black/10 dark:bg-white/15 ring-2 ring-zinc-950/25 dark:ring-white/30 animate-pulse z-20'
        : isSelected
        ? 'border-2 border-zinc-950 dark:border-white text-zinc-950 dark:text-white bg-black/[0.06] dark:bg-white/[0.08] z-20'
        : 'border border-black/15 dark:border-white/[0.12] hover:border-black/40 dark:hover:border-white/35 bg-transparent'
    }`;

  const renderAddButton = (
    sec: SectionId,
    onCaptured: (key: string) => void,
    titleRu: string,
    titleEn: string
  ) =>
    addingSection === sec ? (
      <button
        ref={addingBtnRef}
        type="button"
        tabIndex={0}
        autoFocus
        onBlur={() => setAddingSection(null)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            setAddingSection(null);
            return;
          }
          if (e.metaKey) return;
          const captured = getPhysicalKeyFromEvent(e);
          if (captured !== null) {
            e.preventDefault();
            e.stopPropagation();
            onCaptured(captured);
          }
        }}
        className="w-11 h-11 rounded-lg border-2 border-zinc-950 dark:border-white bg-black/10 dark:bg-white/15 text-zinc-950 dark:text-white ring-2 ring-zinc-950/25 dark:ring-white/30 animate-pulse flex items-center justify-center cursor-pointer shrink-0 outline-none"
        title={isRu ? 'Нажмите клавишу (Esc — отмена)' : 'Press key (Esc to cancel)'}
      >
        <Plus className="w-4 h-4 stroke-[1.75]" />
      </button>
    ) : (
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
          setCapturingTarget(null);
          setAddingSection(sec);
        }}
        title={isRu ? titleRu : titleEn}
        className="w-11 h-11 rounded-lg border border-dashed border-black/20 dark:border-white/20 hover:border-black/50 dark:hover:border-white/50 hover:bg-black/5 dark:hover:bg-white/5 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-all flex items-center justify-center cursor-pointer shrink-0"
      >
        <Plus className="w-4 h-4 stroke-[1.5]" />
      </button>
    );

  const renderResetButton = (onReset: () => void, disabled = false) => (
    <button
      type="button"
      onClick={onReset}
      disabled={disabled}
      title={isRu ? 'Сбросить' : 'Reset'}
      className="px-1.5 py-0.5 rounded-md border border-transparent hover:border-black/15 dark:hover:border-white/15 bg-transparent text-zinc-500 hover:text-zinc-950 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px] font-mono shrink-0"
    >
      <RotateCcw className="w-3 h-3" />
      <span className="hidden sm:inline">{isRu ? 'Сбросить' : 'Reset'}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-3.5 w-full select-none text-zinc-900 dark:text-zinc-100 font-sans">
      {/* =====================================================================
          1. БОЙ / COMBAT
          ===================================================================== */}
      <SpecularCard data-tour="rotation-combat" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex items-center gap-2 min-w-0">
            <Sword
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Бой' : 'Combat'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label
              data-tour="rotation-combat-gcd"
              onMouseDown={(e) => {
                e.stopPropagation();
                setCapturingTarget(null);
              }}
              title={
                isRu
                  ? 'Общий откат персонажа: 1.5 с у большинства классов, 1.0 у разбойника и кошки'
                  : 'Character global cooldown: 1.5s for most classes, 1.0s for Rogue and Cat Form'
              }
              className="inline-flex items-center gap-1 cursor-text"
            >
              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                {isRu ? 'ГКД' : 'GCD'}
              </span>
              <span className="inline-flex items-center gap-0.5 h-6 px-1 rounded-md border border-transparent hover:border-black/15 dark:hover:border-white/15 focus-within:border-zinc-950 dark:focus-within:border-white bg-transparent transition-colors">
                <input
                  type="text"
                  inputMode="decimal"
                  value={gcdStr}
                  onFocus={() => {
                    isGcdFocusedRef.current = true;
                    setCapturingTarget(null);
                  }}
                  onChange={(e) => {
                    const normalized = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
                    const parts = normalized.split('.');
                    const cleaned =
                      parts.length > 1
                        ? `${parts[0].slice(0, 1)}.${parts.slice(1).join('').slice(0, 1)}`
                        : parts[0].slice(0, 2);
                    setGcdStr(cleaned);
                    const parsed = parseFloat(cleaned);
                    if (Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 2.0) {
                      onGcdSecondsChange?.(clampGcdSeconds(parsed));
                    }
                  }}
                  onBlur={() => {
                    isGcdFocusedRef.current = false;
                    const parsed = parseFloat(gcdStr.replace(',', '.'));
                    const clamped = Number.isFinite(parsed) ? clampGcdSeconds(parsed) : 1.5;
                    setGcdStr(clamped.toFixed(1));
                    onGcdSecondsChange?.(clamped);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      const base = parseFloat(gcdStr.replace(',', '.'));
                      const current = Number.isFinite(base) ? base : clampGcdSeconds(gcdSeconds);
                      const next = clampGcdSeconds(current + (e.key === 'ArrowUp' ? 0.1 : -0.1));
                      setGcdStr(next.toFixed(1));
                      onGcdSecondsChange?.(next);
                    } else if (e.key === 'Enter') {
                      (e.currentTarget as HTMLInputElement).blur();
                    } else if (e.key === 'Escape') {
                      e.stopPropagation();
                      setGcdStr(clampGcdSeconds(gcdSeconds).toFixed(1));
                      (e.currentTarget as HTMLInputElement).blur();
                    }
                  }}
                  aria-label={isRu ? 'ГКД, секунд' : 'GCD, seconds'}
                  className="w-7 bg-transparent text-center font-mono tabular-nums font-bold text-[11px] text-zinc-950 dark:text-white outline-none"
                />
                <span className="text-[10px] font-mono text-zinc-500">{isRu ? 'с' : 's'}</span>
              </span>
            </label>
            {renderResetButton(handleResetCombat)}
          </div>
        </div>

        {/* Tiles Row */}
        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {combatSteps.map((step, idx) => {
            const isCasting =
              activeCasting?.chainId === currentChain.id && activeCasting?.stepId === step.id;
            const isSelected =
              selectedTarget?.section === 'combat' && selectedTarget.stepId === step.id;
            const isCapturing =
              capturingTarget?.section === 'combat' && capturingTarget.stepId === step.id;
            const isDragged = dragState?.section === 'combat' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'combat' && dragOver.idx === idx && dragState?.fromIdx !== idx;
            const isSkillStep = !step.stepType || step.stepType === 'skill';
            const repeatCount = Math.min(
              5,
              Math.max(1, Math.round(Number(step.repeatCount) || 1))
            );

            const cycleRepeatCount = () => {
              setCapturingTarget(null);
              const next = repeatCount >= 5 ? 1 : repeatCount + 1;
              soundFx.playClick();
              handleUpdateCombatStep(step.id, { repeatCount: next });
            };

            return (
              <div
                key={step.id}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  if (
                    (e.target instanceof Element && e.target.closest('[data-repeat-btn="true"]')) ||
                    Date.now() < suppressTileClickUntilRef.current
                  ) {
                    e.preventDefault();
                    return;
                  }
                  setCapturingTarget(null);
                  setDragState({ section: 'combat', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'combat') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'combat' || dragOver.idx !== idx) {
                    setDragOver({ section: 'combat', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'combat' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'combat' && dragState.fromIdx !== idx) {
                    handleReorderCombatSteps(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={(e) => {
                  if (
                    (e.target instanceof Element && e.target.closest('[data-repeat-btn="true"]')) ||
                    Date.now() < suppressTileClickUntilRef.current
                  ) {
                    return;
                  }
                  handleTileClick({ section: 'combat', stepId: step.id });
                }}
                className={tileClass(isSelected || isCasting, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? 'Клик — переназначить клавишу, перетаскивание — порядок'
                    : 'Click to rebind key, drag to reorder'
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                {isSkillStep && (
                  <button
                    type="button"
                    draggable={false}
                    data-repeat-btn="true"
                    data-tour={idx === 0 ? 'rotation-combat-multiplier' : undefined}
                    onMouseDown={(e) => {
                      if (e.button !== 0) return;
                      e.preventDefault();
                      e.stopPropagation();
                      suppressTileClickUntilRef.current = Date.now() + 350;
                      cycleRepeatCount();
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      suppressTileClickUntilRef.current = Date.now() + 350;
                      // Support keyboard activation (Enter/Space) when mousedown didn't fire
                      if (e.detail === 0) {
                        cycleRepeatCount();
                      }
                    }}
                    onDragStart={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    title={
                      isRu
                        ? `Нажать подряд ${repeatCount} раз — каждое нажатие ждёт каст и ГКД • Клик: ×1–×5`
                        : `Press ${repeatCount} times in a row — each press waits for cast and GCD • Click: ×1–×5`
                    }
                    className="group/repeat absolute top-0 right-0 pt-0.5 pr-0.5 pb-1.5 pl-1.5 flex items-start justify-end cursor-pointer select-none z-30 outline-none"
                  >
                    <span
                      className={`h-[14px] min-w-[17px] px-1 rounded-[4px] text-[8px] font-mono tabular-nums leading-none flex items-center justify-center transition-colors pointer-events-none ${
                        repeatCount > 1
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold'
                          : 'text-zinc-400 dark:text-zinc-500 group-hover/repeat:text-zinc-950 dark:group-hover/repeat:text-white group-hover/repeat:bg-black/10 dark:group-hover/repeat:bg-white/15'
                      }`}
                    >
                      ×{repeatCount}
                    </span>
                  </button>
                )}

                {combatSteps.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      setCapturingTarget(null);
                      handleDeleteCombatStep(step.id, e);
                    }}
                    title={isRu ? 'Удалить' : 'Delete'}
                    className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                  >
                    ✕
                  </button>
                )}

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    isSkillStep ? 'mt-1' : ''
                  } ${step.key && step.key.length > 4 ? 'text-[10px]' : 'text-xs'} ${
                    step.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {step.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('combat', handleAddCombatStep, 'Добавить умение', 'Add combat skill')}
        </div>
      </SpecularCard>

      {/* =====================================================================
          2. ХИЛ / HEALS
          ===================================================================== */}
      <SpecularCard data-tour="rotation-heals" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <Heart
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Хил' : 'Heal'}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              —{' '}
              {isRu
                ? 'когда лечиться, бот решает сам: в бою — успеет ли убить моба, вне боя — когда HP заметно просел'
                : 'the bot decides when to heal: in combat based on whether it can finish the mob, out of combat when HP drops noticeably'}
            </span>
          </div>
          {renderResetButton(handleResetHeals, heals.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {heals.map((item, idx) => {
            const isSelected = selectedTarget?.section === 'heals' && selectedTarget.index === idx;
            const isCapturing = capturingTarget?.section === 'heals' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'heals' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'heals' && dragOver.idx === idx && dragState?.fromIdx !== idx;
            const isHot = Boolean(item.hot);

            return (
              <div
                key={`heal_${idx}_${item.key}`}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  setCapturingTarget(null);
                  setDragState({ section: 'heals', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'heals') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'heals' || dragOver.idx !== idx) {
                    setDragOver({ section: 'heals', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'heals' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'heals' && dragState.fromIdx !== idx) {
                    handleReorderHeals(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'heals', index: idx })}
                className={tileClass(isSelected, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `Хил #${idx + 1}${isHot ? ` • HoT${item.durationSec != null ? ` ${item.durationSec} с` : ''}` : ''} • Клик — переназначить клавишу и настроить`
                    : `Heal #${idx + 1}${isHot ? ` • HoT${item.durationSec != null ? ` ${item.durationSec}s` : ''}` : ''} • Click to rebind & edit`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                {isHot && (
                  <span className="absolute top-0.5 right-1 text-[7px] font-mono font-semibold leading-none text-zinc-500 dark:text-zinc-400 pointer-events-none">
                    HoT
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteHeal(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>

                {isHot && item.durationSec != null && (
                  <span className="absolute bottom-0.5 right-1 text-[7px] font-mono tabular-nums font-medium leading-none text-zinc-500 dark:text-zinc-400 pointer-events-none">
                    {item.durationSec} {isRu ? 'с' : 's'}
                  </span>
                )}
              </div>
            );
          })}

          {renderAddButton('heals', handleAddHeal, 'Добавить хил', 'Add heal skill')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor for Heals */}
        {selectedTarget?.section === 'heals' && selectedHealItem && (
          <div
            data-tour="rotation-heals-editor"
            onMouseDown={() => setCapturingTarget(null)}
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="inline-flex items-center p-0.5 rounded-md border border-black/15 dark:border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    setHealDurationStr('');
                    handleUpdateHeal(selectedTarget.index, { hot: false, durationSec: null });
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                    !selectedHealItem.hot
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {isRu ? 'Обычный' : 'Normal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateHeal(selectedTarget.index, { hot: true });
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                    Boolean(selectedHealItem.hot)
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  HoT
                </button>
              </div>

              {Boolean(selectedHealItem.hot) && (
                <>
                  <span className="hidden sm:inline-block h-4 w-px bg-black/10 dark:bg-white/10" />

                  <InlineDurationInput
                    label={isRu ? 'Длительность, с:' : 'Duration, s:'}
                    unit={isRu ? 'с' : 's'}
                    value={healDurationStr}
                    placeholder="—"
                    onFocus={() => setCapturingTarget(null)}
                    onChange={(raw) => {
                      setHealDurationStr(raw);
                      if (raw === '') {
                        handleUpdateHeal(selectedTarget.index, { durationSec: null });
                        return;
                      }
                      const val = parseInt(raw, 10);
                      if (!isNaN(val) && val >= 1 && val <= 600) {
                        handleUpdateHeal(selectedTarget.index, { durationSec: val });
                      }
                    }}
                    onBlur={() => {
                      const trimmed = healDurationStr.trim();
                      if (trimmed === '') {
                        setHealDurationStr('');
                        handleUpdateHeal(selectedTarget.index, { durationSec: null });
                        return;
                      }
                      const val = parseInt(trimmed, 10);
                      if (isNaN(val) || val < 1) {
                        setHealDurationStr('');
                        handleUpdateHeal(selectedTarget.index, { durationSec: null });
                        return;
                      }
                      const clamped = Math.min(600, Math.max(1, val));
                      setHealDurationStr(String(clamped));
                      handleUpdateHeal(selectedTarget.index, { durationSec: clamped });
                    }}
                  />

                  <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                    {isRu
                      ? 'Пусто — бот узнает сам после первого лечения вне боя'
                      : 'Empty — bot learns it after the first out-of-combat heal'}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setCapturingTarget(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </SpecularCard>

      {/* =====================================================================
          3. МАНА / MANA
          ===================================================================== */}
      <SpecularCard data-tour="rotation-mana" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <Droplet
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Мана' : 'Mana'}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              —{' '}
              {isRu
                ? 'скил жмётся раньше зелья, если доступен'
                : 'skill casts before potion if available'}
            </span>
          </div>
          {renderResetButton(handleResetMana, mana.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {mana.map((item, idx) => {
            const isSelected = selectedTarget?.section === 'mana' && selectedTarget.index === idx;
            const isCapturing = capturingTarget?.section === 'mana' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'mana' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'mana' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`mana_${idx}_${item.key}`}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  setCapturingTarget(null);
                  setDragState({ section: 'mana', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'mana') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'mana' || dragOver.idx !== idx) {
                    setDragOver({ section: 'mana', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'mana' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'mana' && dragState.fromIdx !== idx) {
                    handleReorderMana(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'mana', index: idx })}
                className={tileClass(isSelected, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `${
                        item.manaKind === 'skill'
                          ? 'Скил'
                          : item.manaKind === 'potion'
                          ? 'Зелье'
                          : 'Вода (вне боя)'
                      } • МП <${item.mpBelowPercent}% • Клик — переназначить клавишу`
                    : `${item.manaKind} • MP <${item.mpBelowPercent}% • Click to rebind`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteMana(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>

                <span className="absolute bottom-0.5 right-1 text-[7px] font-mono tabular-nums font-medium leading-none text-zinc-500 dark:text-zinc-400 pointer-events-none">
                  &lt;{item.mpBelowPercent}%
                </span>
              </div>
            );
          })}

          {renderAddButton('mana', handleAddMana, 'Добавить ману', 'Add mana bind')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor */}
        {((selectedTarget?.section === 'mana' && selectedManaItem) ||
          tourPreviewSection === 'mana') && (
          <div
            data-tour="rotation-mana-editor"
            onMouseDown={() => setCapturingTarget(null)}
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlinePercentInput
                label={isRu ? 'МП ниже:' : 'MP below:'}
                value={selectedTarget?.section === 'mana' && selectedManaItem ? manaMpStr : '40'}
                placeholder="40"
                onFocus={() => setCapturingTarget(null)}
                onChange={(raw) => {
                  if (selectedTarget?.section !== 'mana') return;
                  setManaMpStr(raw);
                  const val = parseInt(raw, 10);
                  if (!isNaN(val) && val >= 1 && val <= 100) {
                    handleUpdateMana(selectedTarget.index, { mpBelowPercent: val });
                  }
                }}
                onBlur={() => {
                  if (selectedTarget?.section !== 'mana') return;
                  const val = parseInt(manaMpStr, 10);
                  const clamped = !isNaN(val) ? Math.min(100, Math.max(1, val)) : 40;
                  setManaMpStr(String(clamped));
                  handleUpdateMana(selectedTarget.index, { mpBelowPercent: clamped });
                }}
              />

              <span className="hidden sm:inline-block h-4 w-px bg-black/10 dark:bg-white/10" />

              <div className="inline-flex items-center p-0.5 rounded-md border border-black/15 dark:border-white/15">
                {(
                  [
                    { id: 'skill', labelRu: 'Скил', labelEn: 'Skill' },
                    { id: 'potion', labelRu: 'Зелье', labelEn: 'Potion' },
                    { id: 'drink', labelRu: 'Вода (вне боя)', labelEn: 'Drink (OOC)' },
                  ] as const
                ).map(({ id, labelRu, labelEn }) => {
                  const activeKind =
                    selectedTarget?.section === 'mana' && selectedManaItem
                      ? selectedManaItem.manaKind
                      : 'skill';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        if (selectedTarget?.section === 'mana') {
                          handleUpdateMana(selectedTarget.index, { manaKind: id });
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                        activeKind === id
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                          : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {isRu ? labelRu : labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setCapturingTarget(null);
                setTourPreviewSection(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </SpecularCard>

      {/* =====================================================================
          4. ФЛАСКИ / FLASKS
          ===================================================================== */}
      <SpecularCard data-tour="rotation-flasks" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex items-center gap-2 min-w-0">
            <FlaskRound
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Фласки' : 'Flasks'}
            </span>
          </div>
          {renderResetButton(handleResetFlasks, flasks.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {flasks.map((item, idx) => {
            const isCapturing = capturingTarget?.section === 'flasks' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'flasks' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'flasks' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`flask_${idx}_${item.key}`}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  setCapturingTarget(null);
                  setDragState({ section: 'flasks', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'flasks') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'flasks' || dragOver.idx !== idx) {
                    setDragOver({ section: 'flasks', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'flasks' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'flasks' && dragState.fromIdx !== idx) {
                    handleReorderFlasks(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'flasks', index: idx })}
                className={tileClass(false, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `Фласка #${idx + 1} • Клик — переназначить клавишу`
                    : `Flask #${idx + 1} • Click to rebind`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteFlask(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('flasks', handleAddFlask, 'Добавить фласку', 'Add flask')}
        </div>
      </SpecularCard>

      {/* =====================================================================
          5. БАФЫ НА СЕБЯ / SELF BUFFS
          ===================================================================== */}
      <SpecularCard data-tour="rotation-buffs" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex items-center gap-2 min-w-0">
            <Shield
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Бафы на себя' : 'Self Buffs'}
            </span>
          </div>
          {renderResetButton(handleResetBuffs, buffs.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {buffs.map((item, idx) => {
            const isCapturing = capturingTarget?.section === 'buffs' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'buffs' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'buffs' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`buff_${idx}_${item.key}`}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  setCapturingTarget(null);
                  setDragState({ section: 'buffs', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'buffs') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'buffs' || dragOver.idx !== idx) {
                    setDragOver({ section: 'buffs', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'buffs' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'buffs' && dragState.fromIdx !== idx) {
                    handleReorderBuffs(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'buffs', index: idx })}
                className={tileClass(false, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `Баф #${idx + 1} • Клик — переназначить клавишу`
                    : `Buff #${idx + 1} • Click to rebind`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteBuff(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('buffs', handleAddBuff, 'Добавить баф', 'Add self buff')}
        </div>
      </SpecularCard>

      {/* =====================================================================
          6. ДЕБАФЫ / DEBUFFS
          ===================================================================== */}
      <SpecularCard data-tour="rotation-debuffs" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <Skull
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Дебафы' : 'Debuffs'}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              —{' '}
              {isRu
                ? 'вешаются в начале боя по порядку и снова, когда спали'
                : 'applied in order at combat start and refreshed when expired'}
            </span>
          </div>
          {renderResetButton(handleResetDebuffs, debuffs.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {debuffs.map((item, idx) => {
            const isSelected = selectedTarget?.section === 'debuffs' && selectedTarget.index === idx;
            const isCapturing =
              capturingTarget?.section === 'debuffs' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'debuffs' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'debuffs' &&
              dragOver.idx === idx &&
              dragState?.fromIdx !== idx;

            return (
              <div
                key={`debuff_${idx}_${item.key}`}
                data-bind-tile="true"
                draggable
                onDragStart={(e) => {
                  setCapturingTarget(null);
                  setDragState({ section: 'debuffs', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'debuffs') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'debuffs' || dragOver.idx !== idx) {
                    setDragOver({ section: 'debuffs', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'debuffs' && dragOver.idx === idx) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'debuffs' && dragState.fromIdx !== idx) {
                    handleReorderDebuffs(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'debuffs', index: idx })}
                className={tileClass(isSelected, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `Дебаф #${idx + 1}${item.durationSec != null ? ` • ${item.durationSec} с` : ''} • Клик — переназначить клавишу и настроить`
                    : `Debuff #${idx + 1}${item.durationSec != null ? ` • ${item.durationSec}s` : ''} • Click to rebind & edit`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteDebuff(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>

                {item.durationSec != null && (
                  <span className="absolute bottom-0.5 right-1 text-[7px] font-mono tabular-nums font-medium leading-none text-zinc-500 dark:text-zinc-400 pointer-events-none">
                    {item.durationSec} {isRu ? 'с' : 's'}
                  </span>
                )}
              </div>
            );
          })}

          {renderAddButton('debuffs', handleAddDebuff, 'Добавить дебаф', 'Add debuff')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor for Debuffs */}
        {selectedTarget?.section === 'debuffs' && selectedDebuffItem && (
          <div
            data-tour="rotation-debuffs-editor"
            onMouseDown={() => setCapturingTarget(null)}
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineDurationInput
                label={isRu ? 'Длительность, с:' : 'Duration, s:'}
                unit={isRu ? 'с' : 's'}
                value={debuffDurationStr}
                placeholder="—"
                onFocus={() => setCapturingTarget(null)}
                onChange={(raw) => {
                  setDebuffDurationStr(raw);
                  if (raw === '') {
                    handleUpdateDebuff(selectedTarget.index, { durationSec: null });
                    return;
                  }
                  const val = parseInt(raw, 10);
                  if (!isNaN(val) && val >= 1 && val <= 600) {
                    handleUpdateDebuff(selectedTarget.index, { durationSec: val });
                  }
                }}
                onBlur={() => {
                  const trimmed = debuffDurationStr.trim();
                  if (trimmed === '') {
                    setDebuffDurationStr('');
                    handleUpdateDebuff(selectedTarget.index, { durationSec: null });
                    return;
                  }
                  const val = parseInt(trimmed, 10);
                  if (isNaN(val) || val < 1) {
                    setDebuffDurationStr('');
                    handleUpdateDebuff(selectedTarget.index, { durationSec: null });
                    return;
                  }
                  const clamped = Math.min(600, Math.max(1, val));
                  setDebuffDurationStr(String(clamped));
                  handleUpdateDebuff(selectedTarget.index, { durationSec: clamped });
                }}
              />

              <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                {isRu
                  ? 'Бот обновит дебаф, когда он спадёт. Пусто — один раз на цель'
                  : 'Bot refreshes the debuff when it expires. Empty — cast once per target'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setCapturingTarget(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </SpecularCard>

      {/* =====================================================================
          7. ПОХОДНАЯ / БОЕВАЯ ФОРМА / TRAVEL & COMBAT FORM
          ===================================================================== */}
      <SpecularCard data-tour="rotation-travel-form" className={ghostSectionClass} contentClassName={sectionContentClass}>
        <div className={headerDividerClass}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <PawPrint
              fill="none"
              strokeWidth={1.75}
              className="w-4 h-4 shrink-0 text-zinc-900 dark:text-white"
            />
            <span className="text-xs font-mono font-bold tracking-wider uppercase text-zinc-950 dark:text-white">
              {isRu ? 'Походная / боевая форма' : 'Travel / Combat Form'}
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              —{' '}
              {isRu
                ? 'Походная — на беге дальше 30 ярдов. Боевая (например, сова) — в бою и у руды. Своя клавиша выводит из формы, клавиша другой формы переключает сразу'
                : 'Travel — when running over 30 yards. Combat (e.g. Moonkin) — in combat and at nodes. Own key exits form, the other form key switches directly'}
            </span>
          </div>
          {renderResetButton(handleResetFormBinds, formBinds.length === 0)}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {formBinds.map((item, idx) => {
            const isSelected =
              selectedTarget?.section === 'travelForm' && selectedTarget.index === idx;
            const isCapturing =
              capturingTarget?.section === 'travelForm' && capturingTarget.index === idx;
            const isDragged = dragState?.section === 'travelForm' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'travelForm' &&
              dragOver.idx === idx &&
              dragState?.fromIdx !== idx;
            const kindLabel =
              item.kind === 'combat'
                ? isRu
                  ? 'Боевая'
                  : 'Combat'
                : isRu
                ? 'Поход.'
                : 'Travel';

            return (
              <div
                key={`form_${item.kind}_${idx}`}
                data-bind-tile="true"
                draggable={formBinds.length > 1}
                onDragStart={(e) => {
                  if (formBinds.length <= 1) return;
                  setCapturingTarget(null);
                  setDragState({ section: 'travelForm', fromIdx: idx });
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(idx));
                }}
                onDragOver={(e) => {
                  if (dragState?.section !== 'travelForm') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOver?.section !== 'travelForm' || dragOver.idx !== idx) {
                    setDragOver({ section: 'travelForm', idx });
                  }
                }}
                onDragLeave={() => {
                  if (dragOver?.section === 'travelForm' && dragOver.idx === idx) {
                    setDragOver(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragState?.section === 'travelForm' && dragState.fromIdx !== idx) {
                    handleReorderFormBinds(dragState.fromIdx, idx);
                  }
                  setDragState(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragState(null);
                  setDragOver(null);
                }}
                onClick={() => handleTileClick({ section: 'travelForm', index: idx })}
                className={tileClass(isSelected, isCapturing, isDragged, isDragTarget)}
                title={
                  isCapturing
                    ? isRu
                      ? 'Нажмите новую клавишу (Esc — отмена)'
                      : 'Press new key (Esc to cancel)'
                    : isRu
                    ? `${item.kind === 'combat' ? 'Боевая форма' : 'Походная форма'} • Клик — переназначить клавишу и вид`
                    : `${item.kind === 'combat' ? 'Combat form' : 'Travel form'} • Click to rebind & edit kind`
                }
              >
                <button
                  type="button"
                  onClick={(e) => {
                    setCapturingTarget(null);
                    handleDeleteFormBind(idx, e);
                  }}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold tracking-wide whitespace-nowrap pointer-events-none ${
                    item.key && item.key.length > 4 ? 'text-[10px]' : 'text-xs'
                  } ${
                    item.key
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>

                <span className="absolute bottom-0.5 right-1 text-[7px] font-mono font-medium leading-none text-zinc-500 dark:text-zinc-400 pointer-events-none">
                  {kindLabel}
                </span>
              </div>
            );
          })}

          {formBinds.length < 2 &&
            renderAddButton(
              'travelForm',
              handleAddFormBind,
              'Добавить форму',
              'Add form bind'
            )}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor for Travel / Combat Form */}
        {selectedTarget?.section === 'travelForm' && selectedFormBindItem && (
          <div
            data-tour="rotation-travel-form-editor"
            onMouseDown={() => setCapturingTarget(null)}
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="inline-flex items-center p-0.5 rounded-md border border-black/15 dark:border-white/15">
                {(
                  [
                    {
                      kind: 'travel' as const,
                      label: isRu ? 'Походная' : 'Travel',
                    },
                    {
                      kind: 'combat' as const,
                      label: isRu ? 'Боевая' : 'Combat',
                    },
                  ] as const
                ).map(({ kind, label }) => {
                  const isActive = selectedFormBindItem.kind === kind;
                  const takenByOther = formBinds.some(
                    (fb, i) => i !== selectedTarget.index && fb.kind === kind
                  );
                  return (
                    <button
                      key={kind}
                      type="button"
                      disabled={takenByOther}
                      onClick={() => {
                        if (takenByOther) return;
                        soundFx.playClick();
                        handleUpdateFormBind(selectedTarget.index, { kind });
                      }}
                      title={
                        takenByOther
                          ? isRu
                            ? 'Плитка этого вида уже добавлена'
                            : 'A bind of this kind already exists'
                          : undefined
                      }
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                        isActive
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold cursor-pointer'
                          : takenByOther
                          ? 'text-zinc-400 dark:text-zinc-600 opacity-45 cursor-not-allowed'
                          : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white cursor-pointer'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setCapturingTarget(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </SpecularCard>
    </div>
  );
};
