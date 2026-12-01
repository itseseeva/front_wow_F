import React, { useState, useEffect, useRef } from 'react';
import { ComboChain, ChainStep } from '../data/skillsLibrary';
import { HealStep, ManaStep, FlaskStep, BuffStep, DebuffStep } from '../types';
import {
  Plus,
  RotateCcw,
  X,
  Zap,
  Heart,
  Droplet,
  FlaskRound,
  Sword,
  Shield,
  Skull,
  Info,
} from 'lucide-react';
import { Language, Theme } from '../utils/i18n';
import { soundFx } from '../utils/audio';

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
  activeCasting?: { chainId: string; stepId: string } | null;
  isBotRunning?: boolean;
  onToast?: (message: string) => void;
  onError?: (message: string) => void;
  language?: Language;
  theme?: Theme;
}

type SectionId = 'combat' | 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs';

type SelectedTarget =
  | { section: 'combat'; stepId: string }
  | { section: 'heals'; index: number }
  | { section: 'mana'; index: number }
  | { section: 'flasks'; index: number }
  | { section: 'buffs'; index: number }
  | { section: 'debuffs'; index: number }
  | null;

// Extract clean physical game key name from KeyboardEvent
const getPhysicalKeyFromEvent = (e: React.KeyboardEvent): string | null => {
  if (e.key === 'Escape') return null;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  if (e.key === 'Backspace' || e.key === 'Delete') return '';

  if (e.key === 'Tab') return 'TAB';
  if (/^F([1-9]|1[0-2])$/i.test(e.key)) {
    return e.key.toUpperCase();
  }

  // Tilde / Backquote key (` / ~ / ё)
  if (e.code === 'Backquote' || e.key === '`' || e.key === '~' || e.key === 'ё' || e.key === 'Ё') {
    return '`';
  }

  if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') return '-';
  if (e.key === '=' || e.code === 'Equal') return '=';
  if (e.code === 'BracketLeft' || e.key === '[') return '[';
  if (e.code === 'BracketRight' || e.key === ']') return ']';
  if (e.code === 'Semicolon' || e.key === ';') return ';';
  if (e.code === 'Quote' || e.key === "'") return "'";
  if (e.code === 'Slash' || e.key === '/') return '/';

  let keyStr = e.key.toUpperCase();
  if (e.code.startsWith('Key')) {
    keyStr = e.code.replace('Key', '');
  } else if (e.code.startsWith('Digit')) {
    keyStr = e.code.replace('Digit', '');
  } else if (e.code.startsWith('Numpad')) {
    keyStr = 'NUM' + e.code.replace('Numpad', '');
  } else if (e.key === ' ' || e.code === 'Space') {
    keyStr = 'SPACE';
  } else if (e.key === 'ArrowUp') keyStr = 'UP';
  else if (e.key === 'ArrowDown') keyStr = 'DOWN';
  else if (e.key === 'ArrowLeft') keyStr = 'LEFT';
  else if (e.key === 'ArrowRight') keyStr = 'RIGHT';

  return keyStr.slice(0, 5);
};

interface InlineKeyControlProps {
  value: string;
  onChange: (key: string) => void;
  isCapturing: boolean;
  setIsCapturing: (v: boolean) => void;
  isRu: boolean;
  dataTour?: string;
}

const InlineKeyControl: React.FC<InlineKeyControlProps> = ({
  value,
  onChange,
  isCapturing,
  setIsCapturing,
  isRu,
  dataTour,
}) => (
  <div data-tour={dataTour} className="inline-flex items-center gap-1.5">
    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
      {isRu ? 'Клавиша:' : 'Key:'}
    </span>
    <button
      type="button"
      tabIndex={0}
      onClick={() => setIsCapturing(true)}
      onBlur={() => setIsCapturing(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setIsCapturing(false);
          e.currentTarget.blur();
          return;
        }
        const captured = getPhysicalKeyFromEvent(e);
        if (captured !== null) {
          e.preventDefault();
          e.stopPropagation();
          onChange(captured.toUpperCase());
          setIsCapturing(false);
          e.currentTarget.blur();
        }
      }}
      className={`h-7 px-2 rounded-md font-mono font-bold text-xs uppercase inline-flex items-center justify-center border transition-all cursor-pointer outline-none select-none ${
        isCapturing
          ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white animate-pulse bg-black/10 dark:bg-white/15'
          : value
          ? 'border-black/20 dark:border-white/20 text-zinc-950 dark:text-white hover:border-black/45 dark:hover:border-white/45 bg-transparent'
          : 'border-dashed border-black/20 dark:border-white/20 text-zinc-400 hover:border-black/45 dark:hover:border-white/45 bg-transparent'
      }`}
      title={isRu ? 'Кликните и нажмите клавишу (Esc — отмена)' : 'Click and press key (Esc to cancel)'}
    >
      {isCapturing ? (isRu ? 'ЖМИ...' : 'PRESS...') : value || '—'}
    </button>
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="w-6 h-6 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white text-[11px] inline-flex items-center justify-center transition-colors cursor-pointer"
        title={isRu ? 'Очистить клавишу' : 'Clear key'}
      >
        ✕
      </button>
    )}
  </div>
);

interface InlinePercentInputProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (raw: string) => void;
  onBlur: () => void;
}

const InlinePercentInput: React.FC<InlinePercentInputProps> = ({
  label,
  value,
  placeholder,
  onChange,
  onBlur,
}) => (
  <div className="inline-flex items-center gap-1.5">
    <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">{label}</span>
    <div className="inline-flex items-center gap-0.5 h-7 px-2 rounded-md border border-black/15 dark:border-white/15 focus-within:border-zinc-950 dark:focus-within:border-white bg-transparent">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        onBlur={onBlur}
        className="w-8 bg-transparent text-center font-mono tabular-nums font-bold text-xs text-zinc-950 dark:text-white outline-none"
      />
      <span className="text-[10px] font-mono text-zinc-500">%</span>
    </div>
  </div>
);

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

  // Unified single selection across all 6 horizontal sections
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(() => {
    const firstStep = combatSteps[0];
    return firstStep ? { section: 'combat', stepId: firstStep.id } : null;
  });

  // Active '+' capture section
  const [addingSection, setAddingSection] = useState<SectionId | null>(null);
  const addingBtnRef = useRef<HTMLButtonElement | null>(null);

  // Key capture inside active inline editor bar
  const [isEditorKeyCapturing, setIsEditorKeyCapturing] = useState<boolean>(false);

  // Scoped drag-and-drop per section
  const [dragState, setDragState] = useState<{ section: SectionId; fromIdx: number } | null>(null);
  const [dragOver, setDragOver] = useState<{ section: SectionId; idx: number } | null>(null);

  // Buffered numeric string for smooth editing
  const [manaMpStr, setManaMpStr] = useState<string>('40');

  // Non-destructive preview editor state when InteractiveTourGuide highlights an editor of an empty section
  const [tourPreviewSection, setTourPreviewSection] = useState<'combat' | 'mana' | null>(null);

  const lastSelectionKeyRef = useRef<string | null>(null);
  const combatStepsRef = useRef(combatSteps);
  combatStepsRef.current = combatSteps;
  const manaRef = useRef(mana);
  manaRef.current = mana;

  // Auto-open the matching inline editor when the Interactive Tour jumps to a bind-editing step
  useEffect(() => {
    const handleRotationTourStep = (e: Event) => {
      const selector = (e as CustomEvent<{ selector: string | null }>).detail?.selector ?? null;
      if (selector === '[data-tour="rotation-combat-editor"]') {
        const first = combatStepsRef.current[0];
        if (first) {
          setTourPreviewSection(null);
          setSelectedTarget({ section: 'combat', stepId: first.id });
        } else {
          setSelectedTarget(null);
          setTourPreviewSection('combat');
        }
      } else if (selector === '[data-tour="rotation-mana-editor"]') {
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
    }
  }, [
    selectedTarget,
    combatSteps.length,
    heals.length,
    mana.length,
    flasks.length,
    buffs.length,
    debuffs.length,
  ]);

  // Sync string buffers when selection changes
  useEffect(() => {
    if (!selectedTarget) {
      lastSelectionKeyRef.current = null;
      setIsEditorKeyCapturing(false);
      return;
    }

    const selKey =
      selectedTarget.section === 'combat'
        ? `combat:${selectedTarget.stepId}`
        : `${selectedTarget.section}:${selectedTarget.index}`;

    if (lastSelectionKeyRef.current === selKey) return;
    lastSelectionKeyRef.current = selKey;
    setIsEditorKeyCapturing(false);

    if (selectedTarget.section === 'mana') {
      const item = mana[selectedTarget.index];
      if (item) setManaMpStr(String(item.mpBelowPercent ?? 40));
    }
  }, [selectedTarget, mana]);

  // ---------- Generic selection sync for array sections ----------
  const syncSelectionAfterReorder = (
    sec: 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs',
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
    sec: 'heals' | 'mana' | 'flasks' | 'buffs' | 'debuffs',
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
      independent: false,
      actionType: 'press',
      stepType: 'skill',
    };
    onChainsChange(
      chains.map((c) => (c.id === currentChain.id ? { ...c, steps: [...combatSteps, newStep] } : c))
    );
    setAddingSection(null);
    setSelectedTarget({ section: 'combat', stepId: newId });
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
                  independent: false,
                  actionType: 'press' as const,
                  stepType: 'skill' as const,
                },
              ],
            }
          : c
      )
    );
    setSelectedTarget({ section: 'combat', stepId: freshId });
  };

  // ---------- 2. HEALS handlers ----------
  const handleAddHeal = (key: string) => {
    soundFx.playClick();
    const next: HealStep[] = [...heals, { key: key.toUpperCase() }];
    onHealsChange(next);
    setAddingSection(null);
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
    if (selectedTarget?.section === 'mana') setSelectedTarget(null);
  };

  // ---------- 4. FLASKS handlers ----------
  const handleAddFlask = (key: string) => {
    soundFx.playClick();
    const next: FlaskStep[] = [...flasks, { key: key.toUpperCase() }];
    onFlasksChange(next);
    setAddingSection(null);
    setSelectedTarget({ section: 'flasks', index: next.length - 1 });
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
    if (selectedTarget?.section === 'flasks') setSelectedTarget(null);
  };

  // ---------- 5. BUFFS handlers ----------
  const handleAddBuff = (key: string) => {
    soundFx.playClick();
    const next: BuffStep[] = [...buffs, { key: key.toUpperCase() }];
    onBuffsChange(next);
    setAddingSection(null);
    setSelectedTarget({ section: 'buffs', index: next.length - 1 });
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
    if (selectedTarget?.section === 'buffs') setSelectedTarget(null);
  };

  // ---------- 6. DEBUFFS handlers ----------
  const handleAddDebuff = (key: string) => {
    soundFx.playClick();
    const next: DebuffStep[] = [...debuffs, { key: key.toUpperCase() }];
    onDebuffsChange(next);
    setAddingSection(null);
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
    if (selectedTarget?.section === 'debuffs') setSelectedTarget(null);
  };

  // Active item lookups
  const selectedCombatStep =
    selectedTarget?.section === 'combat'
      ? combatSteps.find((s) => s.id === selectedTarget.stepId) || null
      : null;

  const selectedHealItem =
    selectedTarget?.section === 'heals' ? heals[selectedTarget.index] || null : null;
  const selectedManaItem =
    selectedTarget?.section === 'mana' ? mana[selectedTarget.index] || null : null;
  const selectedFlaskItem =
    selectedTarget?.section === 'flasks' ? flasks[selectedTarget.index] || null : null;
  const selectedBuffItem =
    selectedTarget?.section === 'buffs' ? buffs[selectedTarget.index] || null : null;
  const selectedDebuffItem =
    selectedTarget?.section === 'debuffs' ? debuffs[selectedTarget.index] || null : null;

  // Stealth ghost containers: invisible at rest, subtle border visible only on hover (matching ScheduleView)
  const ghostSectionClass =
    'group/section w-full rounded-xl border border-transparent hover:border-black/10 dark:hover:border-white/[0.08] bg-transparent p-3 flex flex-col gap-2.5 transition-all duration-200';

  const headerDividerClass =
    'flex items-start sm:items-center justify-between gap-2 pb-1.5 border-b border-transparent group-hover/section:border-black/[0.07] dark:group-hover/section:border-white/[0.07] transition-colors duration-200';

  const tileClass = (isSelected: boolean, isDragged: boolean, isDragTarget: boolean) =>
    `w-11 h-11 rounded-lg p-1 relative flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-150 group select-none ${
      isDragged
        ? 'opacity-30 scale-90 border border-dashed border-zinc-400 dark:border-zinc-500'
        : isDragTarget
        ? 'border-2 border-zinc-950 dark:border-white scale-105 bg-black/10 dark:bg-white/15 z-30'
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
            setAddingSection(null);
            return;
          }
          const captured = getPhysicalKeyFromEvent(e);
          if (captured !== null) {
            e.preventDefault();
            e.stopPropagation();
            onCaptured(captured);
          }
        }}
        className="w-11 h-11 rounded-lg border-2 border-zinc-950 dark:border-white bg-black/10 dark:bg-white/15 text-zinc-950 dark:text-white animate-pulse font-mono font-bold text-[10px] flex items-center justify-center cursor-pointer shrink-0 outline-none"
        title={isRu ? 'Нажмите клавишу (Esc — отмена)' : 'Press key (Esc to cancel)'}
      >
        {isRu ? 'ЖМИ' : 'PRESS'}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => {
          soundFx.playClick();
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
    <div className="flex flex-col gap-2.5 w-full select-none text-zinc-900 dark:text-zinc-100 font-sans">
      {/* =====================================================================
          1. БОЙ / COMBAT
          ===================================================================== */}
      <section data-tour="rotation-combat" className={ghostSectionClass}>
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
          {renderResetButton(handleResetCombat)}
        </div>

        {/* Tiles Row */}
        <div className="flex flex-wrap items-center gap-2 min-h-[44px]">
          {combatSteps.map((step, idx) => {
            const isCasting =
              activeCasting?.chainId === currentChain.id && activeCasting?.stepId === step.id;
            const isSelected =
              selectedTarget?.section === 'combat' && selectedTarget.stepId === step.id;
            const isDragged = dragState?.section === 'combat' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'combat' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={step.id}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'combat', stepId: step.id })}
                className={tileClass(isSelected || isCasting, isDragged, isDragTarget)}
                title={isRu ? 'Клик — настроить, перетаскивание — порядок' : 'Click to edit, drag to reorder'}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                {combatSteps.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleDeleteCombatStep(step.id, e)}
                    title={isRu ? 'Удалить' : 'Delete'}
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                  >
                    ✕
                  </button>
                )}

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    step.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {step.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('combat', handleAddCombatStep, 'Добавить умение', 'Add combat skill')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor */}
        {(selectedCombatStep || tourPreviewSection === 'combat') && (
          <div
            data-tour="rotation-combat-editor"
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={selectedCombatStep ? selectedCombatStep.key || '' : '1'}
                onChange={(k) => {
                  if (selectedCombatStep) handleUpdateCombatStep(selectedCombatStep.id, { key: k });
                }}
                isCapturing={selectedCombatStep ? isEditorKeyCapturing : false}
                setIsCapturing={(v) => {
                  if (selectedCombatStep) setIsEditorKeyCapturing(v);
                }}
                isRu={isRu}
              />

              <span className="hidden sm:inline-block h-4 w-px bg-black/10 dark:bg-white/10" />

              {/* Mode toggle: Sequential / ASAP */}
              <div className="inline-flex items-center p-0.5 rounded-md border border-black/15 dark:border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCombatStep) {
                      handleUpdateCombatStep(selectedCombatStep.id, { independent: false });
                    }
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                    !(selectedCombatStep?.independent ?? false)
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {isRu ? 'По очереди' : 'Sequential'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCombatStep) {
                      handleUpdateCombatStep(selectedCombatStep.id, { independent: true });
                    }
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono transition cursor-pointer inline-flex items-center gap-1 ${
                    selectedCombatStep?.independent
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  <Zap fill="none" className="w-2.5 h-2.5" />
                  <span>{isRu ? 'По готовности' : 'ASAP'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setTourPreviewSection(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          2. ХИЛ / HEALS (key only)
          ===================================================================== */}
      <section data-tour="rotation-heals" className={ghostSectionClass}>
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
            const isDragged = dragState?.section === 'heals' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'heals' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`heal_${idx}_${item.key}`}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'heals', index: idx })}
                className={tileClass(isSelected, isDragged, isDragTarget)}
                title={isRu ? `Хил #${idx + 1}` : `Heal #${idx + 1}`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleDeleteHeal(idx, e)}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    item.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('heals', handleAddHeal, 'Добавить хил', 'Add heal skill')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor (Key only) */}
        {selectedTarget?.section === 'heals' && selectedHealItem && (
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={selectedHealItem.key}
                onChange={(k) => handleUpdateHeal(selectedTarget.index, { key: k })}
                isCapturing={isEditorKeyCapturing}
                setIsCapturing={setIsEditorKeyCapturing}
                isRu={isRu}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedTarget(null)}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          3. МАНА / MANA
          ===================================================================== */}
      <section data-tour="rotation-mana" className={ghostSectionClass}>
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
            const isDragged = dragState?.section === 'mana' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'mana' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`mana_${idx}_${item.key}`}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'mana', index: idx })}
                className={tileClass(isSelected, isDragged, isDragTarget)}
                title={
                  isRu
                    ? `${
                        item.manaKind === 'skill'
                          ? 'Скил'
                          : item.manaKind === 'potion'
                          ? 'Зелье'
                          : 'Вода (вне боя)'
                      } • МП <${item.mpBelowPercent}%`
                    : `${item.manaKind} • MP <${item.mpBelowPercent}%`
                }
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleDeleteMana(idx, e)}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    item.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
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
            className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={
                  selectedTarget?.section === 'mana' && selectedManaItem
                    ? selectedManaItem.key
                    : '—'
                }
                onChange={(k) => {
                  if (selectedTarget?.section === 'mana') {
                    handleUpdateMana(selectedTarget.index, { key: k });
                  }
                }}
                isCapturing={selectedTarget?.section === 'mana' ? isEditorKeyCapturing : false}
                setIsCapturing={(v) => {
                  if (selectedTarget?.section === 'mana') setIsEditorKeyCapturing(v);
                }}
                isRu={isRu}
              />

              <span className="hidden sm:inline-block h-4 w-px bg-black/10 dark:bg-white/10" />

              <InlinePercentInput
                label={isRu ? 'МП ниже:' : 'MP below:'}
                value={selectedTarget?.section === 'mana' && selectedManaItem ? manaMpStr : '40'}
                placeholder="40"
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
                setTourPreviewSection(null);
              }}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          4. ФЛАСКИ / FLASKS
          ===================================================================== */}
      <section data-tour="rotation-flasks" className={ghostSectionClass}>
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
            const isSelected = selectedTarget?.section === 'flasks' && selectedTarget.index === idx;
            const isDragged = dragState?.section === 'flasks' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'flasks' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`flask_${idx}_${item.key}`}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'flasks', index: idx })}
                className={tileClass(isSelected, isDragged, isDragTarget)}
                title={isRu ? `Фласка #${idx + 1}` : `Flask #${idx + 1}`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleDeleteFlask(idx, e)}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    item.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('flasks', handleAddFlask, 'Добавить фласку', 'Add flask')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor (Key only) */}
        {selectedTarget?.section === 'flasks' && selectedFlaskItem && (
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={selectedFlaskItem.key}
                onChange={(k) => handleUpdateFlask(selectedTarget.index, { key: k })}
                isCapturing={isEditorKeyCapturing}
                setIsCapturing={setIsEditorKeyCapturing}
                isRu={isRu}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedTarget(null)}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          5. БАФЫ НА СЕБЯ / SELF BUFFS
          ===================================================================== */}
      <section data-tour="rotation-buffs" className={ghostSectionClass}>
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
            const isSelected = selectedTarget?.section === 'buffs' && selectedTarget.index === idx;
            const isDragged = dragState?.section === 'buffs' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'buffs' && dragOver.idx === idx && dragState?.fromIdx !== idx;

            return (
              <div
                key={`buff_${idx}_${item.key}`}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'buffs', index: idx })}
                className={tileClass(isSelected, isDragged, isDragTarget)}
                title={isRu ? `Баф #${idx + 1}` : `Buff #${idx + 1}`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleDeleteBuff(idx, e)}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    item.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('buffs', handleAddBuff, 'Добавить баф', 'Add self buff')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor */}
        {selectedTarget?.section === 'buffs' && selectedBuffItem && (
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={selectedBuffItem.key}
                onChange={(k) => handleUpdateBuff(selectedTarget.index, { key: k })}
                isCapturing={isEditorKeyCapturing}
                setIsCapturing={setIsEditorKeyCapturing}
                isRu={isRu}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedTarget(null)}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          6. ДЕБАФЫ / DEBUFFS
          ===================================================================== */}
      <section data-tour="rotation-debuffs" className={ghostSectionClass}>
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
            const isSelected =
              selectedTarget?.section === 'debuffs' && selectedTarget.index === idx;
            const isDragged = dragState?.section === 'debuffs' && dragState.fromIdx === idx;
            const isDragTarget =
              dragOver?.section === 'debuffs' &&
              dragOver.idx === idx &&
              dragState?.fromIdx !== idx;

            return (
              <div
                key={`debuff_${idx}_${item.key}`}
                draggable
                onDragStart={(e) => {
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
                onClick={() => setSelectedTarget({ section: 'debuffs', index: idx })}
                className={tileClass(isSelected, isDragged, isDragTarget)}
                title={isRu ? `Дебаф #${idx + 1}` : `Debuff #${idx + 1}`}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono tabular-nums pointer-events-none text-zinc-400 dark:text-zinc-600">
                  {idx + 1}
                </span>

                <button
                  type="button"
                  onClick={(e) => handleDeleteDebuff(idx, e)}
                  title={isRu ? 'Удалить' : 'Delete'}
                  className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-zinc-200 dark:bg-zinc-900 border border-black/20 dark:border-white/30 text-zinc-700 dark:text-zinc-300 text-[8px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-zinc-950 hover:text-white dark:hover:bg-white dark:hover:text-black cursor-pointer z-30"
                >
                  ✕
                </button>

                <div
                  className={`w-full text-center font-mono font-bold text-xs tracking-wide pointer-events-none ${
                    item.key ? 'text-zinc-950 dark:text-white' : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {item.key || '—'}
                </div>
              </div>
            );
          })}

          {renderAddButton('debuffs', handleAddDebuff, 'Добавить дебаф', 'Add debuff')}
        </div>

        {/* Ultra-Minimalist Single-Line Horizontal Editor */}
        {selectedTarget?.section === 'debuffs' && selectedDebuffItem && (
          <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <InlineKeyControl
                value={selectedDebuffItem.key}
                onChange={(k) => handleUpdateDebuff(selectedTarget.index, { key: k })}
                isCapturing={isEditorKeyCapturing}
                setIsCapturing={setIsEditorKeyCapturing}
                isRu={isRu}
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedTarget(null)}
              className="p-1 rounded text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
              title={isRu ? 'Свернуть' : 'Close'}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Bottom caption explaining cast times & cooldowns */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/[0.08] text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
          <span>
            {isRu
              ? 'время каста и откаты бот узнаёт из игры (слоты 1–12 основной панели)'
              : 'bot reads cast times and cooldowns from the game (action bar slots 1–12)'}
          </span>
        </div>
        <span className="hidden md:inline text-[10px] text-zinc-400 dark:text-zinc-500">
          {isRu
            ? 'Клик — редактировать • Перетаскивание — порядок'
            : 'Click to edit • Drag to reorder'}
        </span>
      </div>
    </div>
  );
};
