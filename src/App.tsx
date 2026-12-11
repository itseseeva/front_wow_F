import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { LineSidebarRouteList } from './components/LineSidebarRouteList';
import { StealthHUDLeftSidebar, NavTab, RouteItem } from './components/StealthHUDLeftSidebar';
import { StealthHUDTopToolbar } from './components/StealthHUDTopToolbar';
import {
  mockStartRouteRecord,
  mockGetRouteRecordStatus,
  mockStopRouteRecord,
  mockSetActiveRoute,
  mockDeleteRoute,
  startMockAutoRouteSimulation,
} from './data/mockRoutes';
import { SettingsView } from './components/SettingsView';
import { ComboSequence } from './components/ComboSequence';
import { ComboChain, DEFAULT_COMBO_CHAINS } from './data/skillsLibrary';
import {
  AppSettings,
  SessionSummaryData,
  CalendarMonthResponse,
  DayResponse,
  SessionHeatmapResponse,
  ScheduleSettings,
  ScheduleStatus,
  RoutesChangedDetail,
  LootStatus,
  AutoRouteStatus,
  TerrainStatus,
  HealStep,
  ManaStep,
  FlaskStep,
  BuffStep,
  DebuffStep,
  BotLogEntry,
  BotLogLevel,
  LicenseInfo,
} from './types';
import { soundFx } from './utils/audio';
import { Crosshair, AlertTriangle, X, BarChart3, Clock } from 'lucide-react';
import { getPywebviewApi, isBridgeReady } from './utils/pywebviewBridge';
import { DaySummaryView } from './components/DaySummaryView';
import { LicenseModal } from './components/LicenseModal';
import { LicenseView } from './components/LicenseView';
import {
  getMockCalendarMonth,
  getMockDay,
  getMockSessionHeatmapById,
} from './data/mockCalendar';
import { toRoman, formatRouteRoman } from './utils/roman';
import {
  DEFAULT_SCHEDULE_SETTINGS,
  validateScheduleSettings,
  getMockScheduleStatus,
  normalizeScheduleSettings,
} from './data/mockSchedule';
import { ScheduleView } from './components/ScheduleView';
import { LootView } from './components/LootView';
import { SectionHelpModal, HelpSectionId } from './components/SectionHelpModal';
import { InteractiveTourGuide, TourSectionId } from './components/InteractiveTourGuide';

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const clampNumber = (val: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, val));

const normalizeDurationSec = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num);
  if (rounded < 1) return null;
  return Math.min(600, rounded);
};

const normalizeGcdSeconds = (val: unknown): number => {
  if (val === null || val === undefined || val === '') return 1.5;
  const num = Number(val);
  if (!Number.isFinite(num)) return 1.5;
  return Math.round(clampNumber(num, 0.5, 2.0) * 10) / 10;
};

const normalizeFormBinds = (
  rawFormBinds: unknown,
  legacyTravelFormKey?: unknown
): Array<{ key: string; kind: 'travel' | 'combat' }> => {
  if (Array.isArray(rawFormBinds)) {
    const result: Array<{ key: string; kind: 'travel' | 'combat' }> = [];
    const usedKinds = new Set<'travel' | 'combat'>();
    for (const item of rawFormBinds) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const key = typeof rec.key === 'string' ? rec.key.trim().toUpperCase() : '';
      if (!key) continue;
      const kind: 'travel' | 'combat' = rec.kind === 'combat' ? 'combat' : 'travel';
      if (usedKinds.has(kind)) continue;
      usedKinds.add(kind);
      result.push({ key, kind });
    }
    return result;
  }
  if (typeof legacyTravelFormKey === 'string') {
    const legacyKey = legacyTravelFormKey.trim().toUpperCase();
    if (legacyKey) {
      return [{ key: legacyKey, kind: 'travel' }];
    }
  }
  return [];
};

const VALID_BOT_LOG_LEVELS: ReadonlySet<string> = new Set([
  'info',
  'action',
  'loot',
  'combat',
  'warn',
  'error',
]);

function normalizeBotLogEntry(raw: unknown, seq: number): BotLogEntry | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    return {
      id: `log_${Date.now()}_${seq}`,
      ts: Date.now(),
      level: 'info',
      message: trimmed,
    };
  }
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const rawMsg = rec.message ?? rec.text ?? rec.msg;
  if (typeof rawMsg !== 'string' || !rawMsg.trim()) return null;
  const level: BotLogLevel =
    typeof rec.level === 'string' && VALID_BOT_LOG_LEVELS.has(rec.level)
      ? (rec.level as BotLogLevel)
      : 'info';
  const ts = typeof rec.ts === 'number' && Number.isFinite(rec.ts) ? rec.ts : Date.now();
  return {
    id: typeof rec.id === 'string' && rec.id ? rec.id : `log_${ts}_${seq}`,
    ts,
    time: typeof rec.time === 'string' ? rec.time : undefined,
    level,
    tag: typeof rec.tag === 'string' && rec.tag.trim() ? rec.tag.trim() : undefined,
    message: rawMsg.trim(),
  };
}

function normalizeHealSteps(raw: unknown): HealStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const hot = Boolean(item.hot);
      return {
        key: typeof item.key === 'string' ? item.key.toUpperCase() : '',
        hot,
        durationSec: hot ? normalizeDurationSec(item.durationSec) : null,
      };
    });
}

function normalizeManaSteps(raw: unknown): ManaStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const kind =
        item.manaKind === 'skill' || item.manaKind === 'potion' || item.manaKind === 'drink'
          ? item.manaKind
          : 'drink';
      const mpRaw = Number(item.mpBelowPercent);
      return {
        key: typeof item.key === 'string' ? item.key.toUpperCase() : '',
        mpBelowPercent: Number.isFinite(mpRaw) ? Math.round(clampNumber(mpRaw, 1, 100)) : 40,
        manaKind: kind,
      };
    });
}

function normalizeFlaskSteps(raw: unknown): FlaskStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      key: typeof item.key === 'string' ? item.key.toUpperCase() : '',
    }));
}

function normalizeBuffSteps(raw: unknown): BuffStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      key: typeof item.key === 'string' ? item.key.toUpperCase() : '',
    }));
}

function normalizeDebuffSteps(raw: unknown): DebuffStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      key: typeof item.key === 'string' ? item.key.toUpperCase() : '',
      durationSec: normalizeDurationSec(item.durationSec),
    }));
}

function migrateLegacyRotationSteps(
  rawChains: ComboChain[],
  rawHeals: HealStep[],
  rawMana: ManaStep[],
  rawFlasks: FlaskStep[]
): { chains: ComboChain[]; heals: HealStep[]; mana: ManaStep[]; flasks: FlaskStep[] } {
  const nextHeals = [...rawHeals];
  const nextMana = [...rawMana];
  const nextFlasks = [...rawFlasks];
  const nextChains = rawChains.map((chain, idx) => {
    if (idx !== 0) return chain;
    const keptSteps = [];
    for (const step of chain.steps || []) {
      if (step.stepType === 'water') {
        const mpVal =
          step.mpBelowPercent != null && Number.isFinite(Number(step.mpBelowPercent))
            ? Math.round(clampNumber(Number(step.mpBelowPercent), 1, 100))
            : 40;
        const migrated: ManaStep = {
          key: (step.key || '').toUpperCase(),
          mpBelowPercent: mpVal,
          manaKind: 'drink',
        };
        const alreadyExists = nextMana.some(
          (m) =>
            m.key === migrated.key &&
            m.manaKind === migrated.manaKind &&
            m.mpBelowPercent === migrated.mpBelowPercent
        );
        if (!alreadyExists) {
          nextMana.push(migrated);
        }
        continue;
      }
      if (step.stepType === 'potion') {
        const migrated: FlaskStep = {
          key: (step.key || '').toUpperCase(),
        };
        const alreadyExists = nextFlasks.some((f) => f.key === migrated.key);
        if (!alreadyExists) {
          nextFlasks.push(migrated);
        }
        continue;
      }
      if (step.stepType === 'paw') {
        continue;
      }
      if (step.hpBelowPercent != null && Number.isFinite(Number(step.hpBelowPercent))) {
        const migrated: HealStep = {
          key: (step.key || '').toUpperCase(),
        };
        const alreadyExists = nextHeals.some((h) => h.key === migrated.key);
        if (!alreadyExists) {
          nextHeals.push(migrated);
        }
        continue;
      }
      keptSteps.push(step);
    }
    return { ...chain, steps: keptSteps };
  });
  return { chains: nextChains, heals: nextHeals, mana: nextMana, flasks: nextFlasks };
}

function loadInitialRotationFromStorage(): {
  chains: ComboChain[];
  heals: HealStep[];
  mana: ManaStep[];
  flasks: FlaskStep[];
  buffs: BuffStep[];
  debuffs: DebuffStep[];
} {
  let initialChains: ComboChain[] = DEFAULT_COMBO_CHAINS;
  const savedChains = localStorage.getItem('wowbot_rotation');
  if (savedChains) {
    try {
      const parsed = JSON.parse(savedChains);
      if (Array.isArray(parsed) && parsed.length > 0) {
        initialChains = parsed.map((c: any) => ({
          ...c,
          steps: (c.steps || []).map((s: any, idx: number) => ({
            id: s.id || `step_${idx + 1}`,
            key: s.key || '',
            castTimeSeconds: s.castTimeSeconds ?? 0,
            repeatCount: s.repeatCount ?? 1,
            skillCooldownSeconds: s.skillCooldownSeconds != null ? Number(s.skillCooldownSeconds) : 0,
            hpBelowPercent: s.hpBelowPercent != null ? Number(s.hpBelowPercent) : null,
            stepType:
              s.stepType === 'water' || s.stepType === 'paw' || s.stepType === 'potion'
                ? s.stepType
                : 'skill',
            mpBelowPercent: s.mpBelowPercent != null ? Number(s.mpBelowPercent) : null,
            actionType: 'press' as const,
          })),
        }));
      }
    } catch {}
  }

  let initialHeals: HealStep[] = [];
  let initialMana: ManaStep[] = [];
  let initialFlasks: FlaskStep[] = [];
  let initialBuffs: BuffStep[] = [];
  let initialDebuffs: DebuffStep[] = [];
  const savedExtras = localStorage.getItem('wowbot_rotation_extras');
  if (savedExtras) {
    try {
      const parsedExtras = JSON.parse(savedExtras);
      if (parsedExtras && typeof parsedExtras === 'object') {
        initialHeals = normalizeHealSteps(parsedExtras.heals);
        initialMana = normalizeManaSteps(parsedExtras.mana);
        initialFlasks = normalizeFlaskSteps(parsedExtras.flasks);
        initialBuffs = normalizeBuffSteps(parsedExtras.buffs);
        initialDebuffs = normalizeDebuffSteps(parsedExtras.debuffs);
      }
    } catch {}
  }

  const migrated = migrateLegacyRotationSteps(
    initialChains,
    initialHeals,
    initialMana,
    initialFlasks
  );
  return {
    chains: migrated.chains,
    heals: migrated.heals,
    mana: migrated.mana,
    flasks: migrated.flasks,
    buffs: initialBuffs,
    debuffs: initialDebuffs,
  };
}

const BROWSER_MOCK_ROUTES: RouteItem[] = [
  {
    id: 'route_1',
    name: 'Маршрут I',
    type: 'КРУГ',
    duration: '≈132 с бега • 44 точки',
    points: 44,
    active: true,
  },
  {
    id: 'route_2',
    name: 'Маршрут II',
    type: 'КРУГ',
    duration: '≈145 с бега • 52 точки',
    points: 52,
    active: false,
  },
  {
    id: 'route_3',
    name: 'Маршрут III',
    type: 'ТОЧКА-ТОЧКА',
    duration: '≈98 с бега • 32 точки',
    points: 32,
    active: false,
  },
];

export const App: React.FC = () => {
  // Navigation: 'routes' | 'rotation' | 'settings'
  const [activeTab, setActiveTab] = useState<NavTab>('routes');
  const [language, setLanguage] = useState<'ru' | 'en'>(() => {
    const saved = localStorage.getItem('wowbot_lang');
    return saved === 'en' || saved === 'ru' ? saved : 'ru';
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('wowbot_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('wowbot_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Bot Execution State
  const [isBotRunning, setIsBotRunning] = useState<boolean>(false);
  const [isBotStopping, setIsBotStopping] = useState<boolean>(false);
  const [isBotPaused, setIsBotPaused] = useState<boolean>(false);
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isAutoRouteBuilding, setIsAutoRouteBuilding] = useState<boolean>(false);
  const [autoRouteError, setAutoRouteError] = useState<string | null>(null);
  const [liveAutoRouteStatus, setLiveAutoRouteStatus] = useState<AutoRouteStatus | null>(null);
  const [liveTerrainStatus, setLiveTerrainStatus] = useState<TerrainStatus | null>(null);
  const [helpModalSection, setHelpModalSection] = useState<HelpSectionId | null>(null);
  const [activeTourSection, setActiveTourSection] = useState<TourSectionId | null>(null);
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState<boolean>(false);
  const [isCollectingLogs, setIsCollectingLogs] = useState<boolean>(false);
  const [logsToast, setLogsToast] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!logsToast) return;
    const timer = setTimeout(() => {
      setLogsToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [logsToast]);

  const fetchLicenseInfo = useCallback(async () => {
    try {
      const api = await getPywebviewApi();
      if (api?.get_license) {
        const res = await api.get_license();
        if (res && typeof res === 'object') {
          setLicenseInfo(res);
        }
      } else if (!isBridgeReady() && !window.pywebview) {
        setLicenseInfo({
          enforced: false,
          ok: true,
          why: 'Проверка кода выключена (запуск из исходников)',
          daysLeft: null,
          paidUntil: null,
          code: '',
        });
      }
    } catch (err) {
      console.warn('get_license error:', err);
    }
  }, []);

  useEffect(() => {
    fetchLicenseInfo();
    const intervalId = setInterval(() => {
      fetchLicenseInfo();
    }, 60_000);
    return () => clearInterval(intervalId);
  }, [fetchLicenseInfo]);

  useEffect(() => {
    if (!globalError) return;
    const timer = setTimeout(() => {
      setGlobalError(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [globalError]);

  // Routes Management: backend is the source of truth (never stored in localStorage;
  // in pywebview starts empty until list_routes() responds; mock routes are browser-only)
  const [routes, setRoutes] = useState<RouteItem[]>([]);

  // Combo Chains & 6-section rotation extras
  const initialRotationRef = useRef<ReturnType<typeof loadInitialRotationFromStorage> | null>(null);
  if (initialRotationRef.current === null) {
    initialRotationRef.current = loadInitialRotationFromStorage();
  }
  const [chains, setChains] = useState<ComboChain[]>(() => initialRotationRef.current!.chains);
  const [heals, setHeals] = useState<HealStep[]>(() => initialRotationRef.current!.heals);
  const [mana, setMana] = useState<ManaStep[]>(() => initialRotationRef.current!.mana);
  const [flasks, setFlasks] = useState<FlaskStep[]>(() => initialRotationRef.current!.flasks);
  const [buffs, setBuffs] = useState<BuffStep[]>(() => initialRotationRef.current!.buffs);
  const [debuffs, setDebuffs] = useState<DebuffStep[]>(() => initialRotationRef.current!.debuffs);

  // App Settings: Default mode is always 'gather'
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('wowbot_settings');
    let prevKey = 'H';
    let zoomIn = 'PAGEUP';
    let zoomOut = 'PAGEDOWN';
    let startStop = 'F5';
    let interact = 'G';
    let clearTarget = language === 'en' ? "'" : 'Э';
    let reloadKey = 'F13';
    let pause = 'PAUSE';
    let herbSearch = 'F9';
    let oreSearch = 'F10';
    let autoRouteMinutes = 60;
    let auctionHouseId: number | null = null;
    let auctionRuleset: 'pvp' | 'normal' | null = null;
    let auctionFaction: 'alliance' | 'horde' | null = null;
    let lootMinValue: number | null = null;
    let gatherHerbs = true;
    let gatherOre = true;
    let gcdSeconds = 1.5;
    let formBinds: Array<{ key: string; kind: 'travel' | 'combat' }> = [];
    let avoidAllMobs = false;
    let ignoreMobs = false;
    let lowSpecMode = false;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.previousTargetKey) prevKey = parsed.previousTargetKey;
        if (parsed.minimapZoomInKey) zoomIn = parsed.minimapZoomInKey;
        if (parsed.minimapZoomOutKey) zoomOut = parsed.minimapZoomOutKey;
        if (parsed.startStopKey) startStop = parsed.startStopKey;
        if (parsed.interactKey !== undefined) interact = parsed.interactKey;
        if (parsed.clearTargetKey) {
          clearTarget =
            language === 'en' && (parsed.clearTargetKey === 'Э' || parsed.clearTargetKey === 'э')
              ? "'"
              : language === 'ru' && parsed.clearTargetKey === "'"
              ? 'Э'
              : parsed.clearTargetKey;
        }
        if (parsed.reloadKey !== undefined) {
          reloadKey = String(parsed.reloadKey).toUpperCase();
        }
        if (parsed.pauseKey) pause = parsed.pauseKey;
        if (parsed.herbSearchKey !== undefined) herbSearch = parsed.herbSearchKey;
        if (parsed.oreSearchKey !== undefined) oreSearch = parsed.oreSearchKey;
        if (parsed.autoRouteMinutes != null) autoRouteMinutes = Number(parsed.autoRouteMinutes);
        if (parsed.auctionHouseId !== undefined) auctionHouseId = parsed.auctionHouseId != null ? Number(parsed.auctionHouseId) : null;
        if (parsed.auctionRuleset !== undefined) {
          auctionRuleset = parsed.auctionRuleset === 'pvp' || parsed.auctionRuleset === 'normal' ? parsed.auctionRuleset : null;
        }
        if (parsed.auctionFaction !== undefined) {
          auctionFaction = parsed.auctionFaction === 'alliance' || parsed.auctionFaction === 'horde' ? parsed.auctionFaction : null;
        }
        if (parsed.lootMinValue !== undefined) lootMinValue = parsed.lootMinValue != null ? Number(parsed.lootMinValue) : null;
        if (parsed.gatherHerbs !== undefined) gatherHerbs = Boolean(parsed.gatherHerbs);
        if (parsed.gatherOre !== undefined) gatherOre = Boolean(parsed.gatherOre);
        if (!gatherHerbs && !gatherOre) {
          gatherHerbs = true;
          gatherOre = true;
        }
        if (parsed.gcdSeconds !== undefined) {
          gcdSeconds = normalizeGcdSeconds(parsed.gcdSeconds);
        }
        formBinds = normalizeFormBinds(parsed.formBinds, parsed.travelFormKey);
        if (parsed.avoidAllMobs !== undefined) avoidAllMobs = Boolean(parsed.avoidAllMobs);
        if (parsed.ignoreMobs !== undefined) ignoreMobs = Boolean(parsed.ignoreMobs);
        if (avoidAllMobs && ignoreMobs) avoidAllMobs = false;
        if (parsed.lowSpecMode !== undefined) lowSpecMode = Boolean(parsed.lowSpecMode);
      } catch (e) {}
    }
    return {
      previousTargetKey: prevKey,
      mode: 'gather',
      minimapZoomInKey: zoomIn,
      minimapZoomOutKey: zoomOut,
      startStopKey: startStop,
      interactKey: interact,
      clearTargetKey: clearTarget,
      reloadKey,
      pauseKey: pause,
      herbSearchKey: herbSearch,
      oreSearchKey: oreSearch,
      autoRouteMinutes,
      auctionHouseId,
      auctionRuleset,
      auctionFaction,
      lootMinValue,
      gatherHerbs,
      gatherOre,
      gcdSeconds,
      formBinds,
      avoidAllMobs,
      ignoreMobs,
      lowSpecMode,
    };
  });

  // Live Gathering Loot State (Window event 'wowbot:loot')
  const [lootStatus, setLootStatus] = useState<LootStatus>({
    items: [],
    earned_copper: null,
    earned_complete: true,
  });

  // Live Terminal Logs State (Window event 'wowbot:log' & optional api.get_logs)
  const [botLogs, setBotLogs] = useState<BotLogEntry[]>([]);
  const botLogSeqRef = useRef<number>(0);

  const rawLoadedSettingsRef = useRef<Record<string, any>>({});
  const isInitialMount = useRef<boolean>(true);
  const isConfigLoadedRef = useRef<boolean>(false);
  const isConfigLoadingRef = useRef<boolean>(false);
  const skipNextAutosaveRef = useRef<boolean>(false);
  const hasSeededBrowserMockRoutesRef = useRef<boolean>(false);
  const routesRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isBotRunningRef = useRef<boolean>(isBotRunning);
  const isBotStoppingRef = useRef<boolean>(false);
  const lowSpecModeRef = useRef<boolean>(Boolean(settings.lowSpecMode));
  const pendingLootStatusRef = useRef<LootStatus | null>(null);
  const pendingBotLogsRef = useRef<BotLogEntry[]>([]);
  const sessionStartedAtRef = useRef<number | null>(null);
  const stopGuardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusEpochRef = useRef<number>(0);
  const stopCooldownUntilRef = useRef<number>(0);
  const sessionSecondsRef = useRef<number>(sessionSeconds);
  const [activeCasting] = useState<{ chainId: string; stepId: string } | null>(null);
  const [sessionSummary, setSessionSummary] = useState<SessionSummaryData | null>(null);
  const recordingTimerRef = useRef<any>(null);
  const recordingRouteIdRef = useRef<string | null>(null);
  const fetchDayDataRef = useRef<(dateStr: string) => Promise<void>>(async () => {});

  // Calendar & Sessions History State
  const todayDateStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }, []);

  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);
  const [calendarMonthData, setCalendarMonthData] = useState<CalendarMonthResponse | null>(null);
  const [dayData, setDayData] = useState<DayResponse | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | 'all'>('all');
  const [selectedPassIndex, setSelectedPassIndex] = useState<number | null>(null);
  const [activeHeatmap, setActiveHeatmap] = useState<SessionHeatmapResponse | null>(null);
  const [isHeatmapLoading, setIsHeatmapLoading] = useState<boolean>(false);

  useEffect(() => {
    isBotRunningRef.current = isBotRunning;
  }, [isBotRunning]);

  useEffect(() => {
    lowSpecModeRef.current = Boolean(settings.lowSpecMode);
  }, [settings.lowSpecMode]);

  const isLowSpecActive = isBotRunning && Boolean(settings.lowSpecMode);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('low-spec-active', isLowSpecActive);
    return () => {
      document.documentElement.classList.remove('low-spec-active');
    };
  }, [isLowSpecActive]);

  useEffect(() => {
    sessionSecondsRef.current = sessionSeconds;
  }, [sessionSeconds]);

  // Schedule Settings & Status State
  const [scheduleSettings, setScheduleSettings] = useState<ScheduleSettings>(() => {
    const saved = localStorage.getItem('wowbot_schedule');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return normalizeScheduleSettings(parsed);
        }
      } catch {}
    }
    return DEFAULT_SCHEDULE_SETTINGS;
  });

  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(() => {
    return getMockScheduleStatus(isBotRunning, DEFAULT_SCHEDULE_SETTINGS);
  });
  const [scheduleToast, setScheduleToast] = useState<string | null>(null);

  useEffect(() => {
    if (!scheduleToast) return;
    const timer = setTimeout(() => {
      setScheduleToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [scheduleToast]);

  useEffect(() => {
    localStorage.setItem('wowbot_schedule', JSON.stringify(scheduleSettings));
  }, [scheduleSettings]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('wowbot_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('wowbot_rotation', JSON.stringify(chains));
  }, [chains]);

  useEffect(() => {
    localStorage.setItem(
      'wowbot_rotation_extras',
      JSON.stringify({ heals, mana, flasks, buffs, debuffs })
    );
  }, [heals, mana, flasks, buffs, debuffs]);

  useEffect(() => {
    localStorage.setItem('wowbot_lang', language);
    setSettings((prev) => {
      if (language === 'en' && (prev.clearTargetKey === 'Э' || prev.clearTargetKey === 'э')) {
        return { ...prev, clearTargetKey: "'" };
      }
      if (language === 'ru' && prev.clearTargetKey === "'") {
        return { ...prev, clearTargetKey: 'Э' };
      }
      return prev;
    });
  }, [language]);

  // Fetch schedule status when bot is idle/stopped
  const fetchScheduleStatus = useCallback(async () => {
    try {
      const api = await getPywebviewApi();
      if (api?.get_schedule_status) {
        const res = await api.get_schedule_status();
        if (res && res.ok) {
          setScheduleStatus(res);
          return;
        }
      }
      setScheduleStatus(getMockScheduleStatus(isBotRunningRef.current, scheduleSettings));
    } catch (e) {
      console.warn('get_schedule_status error:', e);
      setScheduleStatus(getMockScheduleStatus(isBotRunningRef.current, scheduleSettings));
    }
  }, [scheduleSettings]);

  useEffect(() => {
    if (!isBotRunning) {
      fetchScheduleStatus();
    }
  }, [isBotRunning, fetchScheduleStatus]);

  // Backend Bridge: autosave config
  const saveCurrentConfigToBackend = useCallback(
    async (
      customChains = chains,
      customSettings = settings,
      customSchedule = scheduleSettings,
      customExtras?: {
        heals?: HealStep[];
        mana?: ManaStep[];
        flasks?: FlaskStep[];
        buffs?: BuffStep[];
        debuffs?: DebuffStep[];
      }
    ) => {
      // Validate schedule before saving
      const valError = validateScheduleSettings(customSchedule, language === 'ru');
      if (valError) {
        setScheduleError(valError);
        return false;
      } else {
        setScheduleError(null);
      }

      const effectiveHeals = customExtras?.heals ?? heals;
      const effectiveMana = customExtras?.mana ?? mana;
      const effectiveFlasks = customExtras?.flasks ?? flasks;
      const effectiveBuffs = customExtras?.buffs ?? buffs;
      const effectiveDebuffs = customExtras?.debuffs ?? debuffs;

      const mainChain = customChains[0] || { steps: [] };
      const { travelFormKey: _dropRawTravelFormKey, ...cleanRawLoadedSettings } =
        rawLoadedSettingsRef.current;
      const { travelFormKey: _dropCustomTravelFormKey, ...cleanCustomSettings } = customSettings;
      const configObj = {
        settings: {
          ...cleanRawLoadedSettings,
          ...cleanCustomSettings,
          previousTargetKey: customSettings.previousTargetKey || 'H',
          mode: 'gather',
          minimapZoomInKey: customSettings.minimapZoomInKey || 'PAGEUP',
          minimapZoomOutKey: customSettings.minimapZoomOutKey || 'PAGEDOWN',
          startStopKey: customSettings.startStopKey || 'F5',
          interactKey: customSettings.interactKey || 'G',
          clearTargetKey: customSettings.clearTargetKey || (language === 'en' ? "'" : 'Э'),
          reloadKey: customSettings.reloadKey !== undefined ? String(customSettings.reloadKey).toUpperCase() : 'F13',
          pauseKey: customSettings.pauseKey || 'PAUSE',
          herbSearchKey: customSettings.herbSearchKey !== undefined ? customSettings.herbSearchKey : 'F9',
          oreSearchKey: customSettings.oreSearchKey !== undefined ? customSettings.oreSearchKey : 'F10',
          autoRouteMinutes: customSettings.autoRouteMinutes != null ? Number(customSettings.autoRouteMinutes) : 60,
          auctionHouseId: customSettings.auctionHouseId !== undefined ? (customSettings.auctionHouseId != null ? Number(customSettings.auctionHouseId) : null) : null,
          auctionRuleset: customSettings.auctionRuleset === 'pvp' || customSettings.auctionRuleset === 'normal' ? customSettings.auctionRuleset : null,
          auctionFaction: customSettings.auctionFaction === 'alliance' || customSettings.auctionFaction === 'horde' ? customSettings.auctionFaction : null,
          lootMinValue: customSettings.lootMinValue !== undefined ? (customSettings.lootMinValue != null ? Number(customSettings.lootMinValue) : null) : null,
          gatherHerbs: customSettings.gatherHerbs !== false,
          gatherOre: customSettings.gatherOre !== false,
          gcdSeconds: normalizeGcdSeconds(customSettings.gcdSeconds),
          formBinds: normalizeFormBinds(customSettings.formBinds),
          avoidAllMobs: Boolean(customSettings.avoidAllMobs) && !Boolean(customSettings.ignoreMobs),
          ignoreMobs: Boolean(customSettings.ignoreMobs),
          lowSpecMode: Boolean(customSettings.lowSpecMode),
        },
        chains: [
          {
            steps: (mainChain.steps || [])
              .filter(
                (s) =>
                  s.stepType !== 'water' &&
                  s.stepType !== 'potion' &&
                  s.stepType !== 'paw' &&
                  s.hpBelowPercent == null
              )
              .map((s) => ({
                key: s.key || '',
                repeatCount: s.repeatCount ?? 1,
                stepType: s.stepType || 'skill',
              })),
          },
        ],
        heals: normalizeHealSteps(effectiveHeals),
        mana: normalizeManaSteps(effectiveMana),
        flasks: normalizeFlaskSteps(effectiveFlasks),
        buffs: normalizeBuffSteps(effectiveBuffs),
        debuffs: normalizeDebuffSteps(effectiveDebuffs),
        schedule: customSchedule,
      };

      try {
        const api = await getPywebviewApi();
        if (api?.save_config) {
          if (!isConfigLoadedRef.current) {
            return false;
          }
          const res = await api.save_config(JSON.stringify(configObj, null, 2));
          if (res && !res.ok) {
            const errText = res.error || (language === 'ru' ? 'Ошибка сохранения' : 'Save error');
            setScheduleError(errText.startsWith('Расписание:') ? errText : `Расписание: ${errText}`);
            return false;
          } else {
            setScheduleError(null);
          }
        }
      } catch (err) {
        console.warn('save_config auto-save warning:', err);
      }
      return true;
    },
    [chains, settings, scheduleSettings, heals, mana, flasks, buffs, debuffs, language]
  );

  // Debounced autosave on chain/settings edit (only after successful load_config)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!isConfigLoadedRef.current) {
      return;
    }
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      saveCurrentConfigToBackend();
    }, 600);
    return () => clearTimeout(timer);
  }, [chains, settings, scheduleSettings, heals, mana, flasks, buffs, debuffs, saveCurrentConfigToBackend]);

  const clearStopGuardTimer = useCallback(() => {
    if (stopGuardTimerRef.current !== null) {
      clearTimeout(stopGuardTimerRef.current);
      stopGuardTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (routesRetryTimerRef.current !== null) {
        clearTimeout(routesRetryTimerRef.current);
        routesRetryTimerRef.current = null;
      }
      clearStopGuardTimer();
    };
  }, [clearStopGuardTimer]);

  // Fetch routes from backend (retries up to 10x every 300ms if api exists without list_routes yet;
  // browser-only mock fallback when window.pywebview is absent)
  const fetchRoutes = useCallback(async (attempt = 0): Promise<boolean> => {
    const currentAttempt = typeof attempt === 'number' ? attempt : 0;
    if (routesRetryTimerRef.current !== null) {
      clearTimeout(routesRetryTimerRef.current);
      routesRetryTimerRef.current = null;
    }

    try {
      const api =
        currentAttempt === 0
          ? await getPywebviewApi()
          : (typeof window !== 'undefined' ? window.pywebview?.api ?? null : null);
      const rawApi = api || (typeof window !== 'undefined' ? window.pywebview?.api : undefined);

      if (typeof rawApi?.list_routes === 'function') {
        const res = await rawApi.list_routes();
        if (res && res.ok && Array.isArray(res.routes)) {
          const isRu = language === 'ru';
          const mapped: RouteItem[] = res.routes.map((r) => ({
            id: r.id,
            name: formatRouteRoman(r.name),
            region: r.region ?? null,
            type: r.loop ? (isRu ? 'КРУГ' : 'LOOP') : (isRu ? 'ТОЧКА-ТОЧКА' : 'POINT-TO-POINT'),
            duration: isRu
              ? `≈${r.length_s} с бега • ${r.points} точек`
              : `≈${r.length_s}s run • ${r.points} pts`,
            points: r.points,
            active: Boolean(res.active_id && r.id === res.active_id),
          }));
          setRoutes(mapped);
          return true;
        }
        return false;
      }

      if (rawApi || (typeof window !== 'undefined' && window.pywebview)) {
        if (currentAttempt < 10 && isMountedRef.current) {
          routesRetryTimerRef.current = setTimeout(() => {
            routesRetryTimerRef.current = null;
            if (isMountedRef.current) {
              void fetchRoutes(currentAttempt + 1);
            }
          }, 300);
        }
        return false;
      }

      if (typeof window !== 'undefined' && !window.pywebview) {
        if (!hasSeededBrowserMockRoutesRef.current) {
          hasSeededBrowserMockRoutesRef.current = true;
          setRoutes(BROWSER_MOCK_ROUTES);
        }
      }
    } catch (err) {
      console.warn('list_routes error:', err);
    }
    return false;
  }, [language]);

  // Load config from backend; enables autosave ONLY after a successful load_config()
  const loadConfigFromBackend = useCallback(async () => {
    if (isConfigLoadedRef.current || isConfigLoadingRef.current) {
      return isConfigLoadedRef.current;
    }

    const api = await getPywebviewApi();
    if (!api?.load_config) {
      return false;
    }

    if (isConfigLoadedRef.current || isConfigLoadingRef.current) {
      return isConfigLoadedRef.current;
    }

    isConfigLoadingRef.current = true;
    try {
      const res = await api.load_config();
      if (res && res.ok) {
        let didHydrateState = false;

        if (res.config) {
          let parsed = res.config;
          if (typeof parsed === 'string') {
            try {
              parsed = JSON.parse(parsed);
            } catch (e) {
              console.warn('load_config JSON parse error:', e);
            }
          }

          if (parsed && typeof parsed === 'object') {
            // Restore AppSettings
            if (parsed.settings) {
              didHydrateState = true;
              const { travelFormKey: _dropLoadedTravelFormKey, ...cleanLoadedRaw } = parsed.settings;
              rawLoadedSettingsRef.current = { ...cleanLoadedRaw };
              setSettings((prev) => {
                const { travelFormKey: _dropPrevTravelFormKey, ...cleanPrev } = prev;
                return {
                  ...cleanPrev,
                  previousTargetKey: parsed.settings.previousTargetKey ?? prev.previousTargetKey,
                  mode: 'gather',
                  minimapZoomInKey: parsed.settings.minimapZoomInKey ?? prev.minimapZoomInKey,
                  minimapZoomOutKey: parsed.settings.minimapZoomOutKey ?? prev.minimapZoomOutKey,
                  startStopKey: parsed.settings.startStopKey ?? prev.startStopKey,
                  interactKey: parsed.settings.interactKey ?? prev.interactKey,
                  clearTargetKey: (() => {
                    const raw = parsed.settings.clearTargetKey ?? prev.clearTargetKey;
                    const activeLang = localStorage.getItem('wowbot_lang') === 'en' ? 'en' : 'ru';
                    if (activeLang === 'en' && (raw === 'Э' || raw === 'э')) return "'";
                    if (activeLang === 'ru' && raw === "'") return 'Э';
                    return raw;
                  })(),
                  reloadKey:
                    parsed.settings.reloadKey !== undefined
                      ? String(parsed.settings.reloadKey).toUpperCase()
                      : (prev.reloadKey ?? 'F13'),
                  pauseKey: parsed.settings.pauseKey ?? prev.pauseKey,
                  herbSearchKey: parsed.settings.herbSearchKey ?? prev.herbSearchKey,
                  oreSearchKey: parsed.settings.oreSearchKey ?? prev.oreSearchKey,
                  autoRouteMinutes: parsed.settings.autoRouteMinutes != null ? Number(parsed.settings.autoRouteMinutes) : (prev.autoRouteMinutes ?? 60),
                  auctionHouseId: parsed.settings.auctionHouseId !== undefined ? (parsed.settings.auctionHouseId != null ? Number(parsed.settings.auctionHouseId) : null) : (prev.auctionHouseId ?? null),
                  auctionRuleset:
                    parsed.settings.auctionRuleset !== undefined
                      ? (parsed.settings.auctionRuleset === 'pvp' || parsed.settings.auctionRuleset === 'normal' ? parsed.settings.auctionRuleset : null)
                      : (prev.auctionRuleset ?? null),
                  auctionFaction:
                    parsed.settings.auctionFaction !== undefined
                      ? (parsed.settings.auctionFaction === 'alliance' || parsed.settings.auctionFaction === 'horde' ? parsed.settings.auctionFaction : null)
                      : (prev.auctionFaction ?? null),
                  lootMinValue: parsed.settings.lootMinValue !== undefined ? (parsed.settings.lootMinValue != null ? Number(parsed.settings.lootMinValue) : null) : (prev.lootMinValue ?? null),
                  gatherHerbs: (() => {
                    const h = parsed.settings.gatherHerbs !== undefined ? Boolean(parsed.settings.gatherHerbs) : (prev.gatherHerbs ?? true);
                    const o = parsed.settings.gatherOre !== undefined ? Boolean(parsed.settings.gatherOre) : (prev.gatherOre ?? true);
                    return !h && !o ? true : h;
                  })(),
                  gatherOre: (() => {
                    const h = parsed.settings.gatherHerbs !== undefined ? Boolean(parsed.settings.gatherHerbs) : (prev.gatherHerbs ?? true);
                    const o = parsed.settings.gatherOre !== undefined ? Boolean(parsed.settings.gatherOre) : (prev.gatherOre ?? true);
                    return !h && !o ? true : o;
                  })(),
                  gcdSeconds:
                    parsed.settings.gcdSeconds !== undefined
                      ? normalizeGcdSeconds(parsed.settings.gcdSeconds)
                      : normalizeGcdSeconds(prev.gcdSeconds),
                  formBinds:
                    parsed.settings.formBinds !== undefined || parsed.settings.travelFormKey !== undefined
                      ? normalizeFormBinds(parsed.settings.formBinds, parsed.settings.travelFormKey)
                      : prev.formBinds ?? [],
                  avoidAllMobs: (() => {
                    const nextIgnore =
                      parsed.settings.ignoreMobs !== undefined
                        ? Boolean(parsed.settings.ignoreMobs)
                        : Boolean(prev.ignoreMobs);
                    const nextAvoid =
                      parsed.settings.avoidAllMobs !== undefined
                        ? Boolean(parsed.settings.avoidAllMobs)
                        : Boolean(prev.avoidAllMobs);
                    return nextIgnore ? false : nextAvoid;
                  })(),
                  ignoreMobs:
                    parsed.settings.ignoreMobs !== undefined
                      ? Boolean(parsed.settings.ignoreMobs)
                      : Boolean(prev.ignoreMobs),
                  lowSpecMode:
                    parsed.settings.lowSpecMode !== undefined
                      ? Boolean(parsed.settings.lowSpecMode)
                      : Boolean(prev.lowSpecMode),
                };
              });
            }

            // Restore ComboChains & top-level heals/mana/flasks/buffs/debuffs (with legacy migration)
            const loadedHeals = normalizeHealSteps(parsed.heals);
            const loadedMana = normalizeManaSteps(parsed.mana);
            const loadedFlasks = normalizeFlaskSteps(parsed.flasks);
            const loadedBuffs = normalizeBuffSteps(parsed.buffs);
            const loadedDebuffs = normalizeDebuffSteps(parsed.debuffs);

            if (Array.isArray(parsed.chains) && parsed.chains.length > 0) {
              didHydrateState = true;
              const rawLoadedChains: ComboChain[] = parsed.chains.map((chain: any, cIdx: number) => {
                const fallbackChain = DEFAULT_COMBO_CHAINS[cIdx] || DEFAULT_COMBO_CHAINS[0];
                return {
                  ...fallbackChain,
                  id: chain.id || fallbackChain.id || `chain_${cIdx + 1}`,
                  name: chain.name || fallbackChain.name || (cIdx === 0 ? 'Основная ротация' : `Цепочка ${cIdx + 1}`),
                  steps: (chain.steps || []).map((step: any, sIdx: number) => ({
                    id: step.id || `step_${sIdx + 1}`,
                    key: step.key || '',
                    castTimeSeconds: 0,
                    skillCooldownSeconds: 0,
                    repeatCount: step.repeatCount ?? 1,
                    hpBelowPercent: step.hpBelowPercent != null ? Number(step.hpBelowPercent) : null,
                    stepType:
                      step.stepType === 'water' || step.stepType === 'paw' || step.stepType === 'potion'
                        ? step.stepType
                        : 'skill',
                    mpBelowPercent: step.mpBelowPercent != null ? Number(step.mpBelowPercent) : null,
                    actionType: 'press' as const,
                  })),
                };
              });
              const migrated = migrateLegacyRotationSteps(
                rawLoadedChains,
                loadedHeals,
                loadedMana,
                loadedFlasks
              );
              setChains(migrated.chains);
              setHeals(migrated.heals);
              setMana(migrated.mana);
              setFlasks(migrated.flasks);
              setBuffs(loadedBuffs);
              setDebuffs(loadedDebuffs);
            } else {
              didHydrateState = true;
              setHeals(loadedHeals);
              setMana(loadedMana);
              setFlasks(loadedFlasks);
              setBuffs(loadedBuffs);
              setDebuffs(loadedDebuffs);
            }

            // Restore ScheduleSettings
            if (parsed.schedule && typeof parsed.schedule === 'object') {
              didHydrateState = true;
              setScheduleSettings(normalizeScheduleSettings(parsed.schedule));
            }
          }
        }

        if (didHydrateState) {
          skipNextAutosaveRef.current = true;
        }
        isConfigLoadedRef.current = true;
        return true;
      } else if (res && !res.ok) {
        console.warn('load_config error:', res.error);
      }
    } catch (err) {
      console.warn('load_config error:', err);
    } finally {
      isConfigLoadingRef.current = false;
    }

    return false;
  }, []);

  // 2) Startup bootstrap: load config and routes when bridge is actually ready
  // (list_routes is a function), via getPywebviewApi(), and always on 'pywebviewready'
  useEffect(() => {
    let cancelled = false;
    let ranWithApi = false;
    let bootstrapInFlight = false;

    const runWithApi = async () => {
      if (cancelled || ranWithApi || bootstrapInFlight || !isBridgeReady()) return;
      bootstrapInFlight = true;
      try {
        const [configOk, routesOk] = await Promise.all([
          loadConfigFromBackend(),
          fetchRoutes(),
        ]);
        if (!cancelled && configOk && routesOk) {
          ranWithApi = true;
        }
      } finally {
        bootstrapInFlight = false;
      }
    };

    if (isBridgeReady()) {
      void runWithApi();
    } else {
      getPywebviewApi().then((api) => {
        if (cancelled) return;
        if (api && isBridgeReady()) {
          void runWithApi();
        } else if (typeof window !== 'undefined' && !window.pywebview) {
          void fetchRoutes();
        }
      });
    }

    const onPywebviewReady = async () => {
      if (cancelled) return;
      bootstrapInFlight = true;
      try {
        const [configOk, routesOk] = await Promise.all([
          loadConfigFromBackend(),
          fetchRoutes(),
        ]);
        if (!cancelled && configOk && routesOk) {
          ranWithApi = true;
        }
      } finally {
        bootstrapInFlight = false;
      }
    };

    window.addEventListener('pywebviewready', onPywebviewReady);
    return () => {
      cancelled = true;
      window.removeEventListener('pywebviewready', onPywebviewReady);
    };
  }, [loadConfigFromBackend, fetchRoutes]);

  const activateRunningBotUI = useCallback(
    (paused: boolean) => {
      clearStopGuardTimer();
      stopCooldownUntilRef.current = 0;
      isBotStoppingRef.current = false;
      setIsBotStopping(false);
      isBotRunningRef.current = true;
      setGlobalError(null);
      soundFx.playStart();
      sessionStartedAtRef.current = Date.now();
      pendingLootStatusRef.current = null;
      pendingBotLogsRef.current = [];
      setSessionSeconds(0);
      setLootStatus({ items: [], earned_copper: null, earned_complete: true });
      setBotLogs([]);
      setIsBotRunning(true);
      setIsBotPaused(paused);
      if (!lowSpecModeRef.current) {
        getPywebviewApi()
          .then((api) => {
            if (api?.get_logs) {
              api
                .get_logs()
                .then((res) => {
                  if (lowSpecModeRef.current && isBotRunningRef.current && !isBotStoppingRef.current) {
                    return;
                  }
                  if (res && res.ok && Array.isArray(res.logs) && res.logs.length > 0) {
                    const normalized = res.logs
                      .map((item) => normalizeBotLogEntry(item, ++botLogSeqRef.current))
                      .filter((item): item is BotLogEntry => item !== null)
                      .slice(-500);
                    if (normalized.length > 0) {
                      setBotLogs(normalized);
                    }
                  }
                })
                .catch(() => {});
            }
          })
          .catch(() => {});
      }
      fetchScheduleStatus();
      if (todayDateStr) {
        setSelectedDate(todayDateStr);
        fetchDayDataRef.current(todayDateStr);
      }
      setSelectedSessionId('live');
      setSelectedPassIndex(null);
      setActiveTab('summary');
    },
    [clearStopGuardTimer, fetchScheduleStatus, todayDateStr]
  );

  // 3) Bot status polling: 1s normally, 4.5s while running in Low-Spec PC mode
  useEffect(() => {
    let cancelled = false;
    const pollIntervalMs = isBotRunning && Boolean(settings.lowSpecMode) && !isBotStopping ? 4500 : 1000;

    const interval = setInterval(async () => {
      try {
        const api = await getPywebviewApi();
        if (!api?.get_status) return;

        const pollEpoch = statusEpochRef.current;
        const status = await api.get_status();
        if (cancelled || !status || pollEpoch !== statusEpochRef.current) return;

        // Take schedule from get_status() if available
        if (status.schedule !== undefined) {
          setScheduleStatus(status.schedule);
        }

        // If bot started externally (e.g. via start_autoroute, schedule, or hotkey).
        // Never fire while stopping (running: true is just a stop in progress) or during brief post-stop cooldown.
        if (
          !isBotRunningRef.current &&
          !isBotStoppingRef.current &&
          status.running &&
          Date.now() >= stopCooldownUntilRef.current
        ) {
          activateRunningBotUI(Boolean(status.paused));
          return;
        }

        // Update paused state from get_status()
        if (status.running && !isBotStoppingRef.current) {
          setIsBotPaused(Boolean(status.paused));
        } else {
          setIsBotPaused(false);
        }

        // Bot finished stopping (either after Stop button or stopped on its own)
        if ((isBotRunningRef.current || isBotStoppingRef.current) && !status.running) {
          clearStopGuardTimer();
          statusEpochRef.current += 1;
          isBotStoppingRef.current = false;
          setIsBotStopping(false);
          isBotRunningRef.current = false;
          setIsBotRunning(false);
          setIsBotPaused(false);

          if (pendingLootStatusRef.current) {
            setLootStatus(pendingLootStatusRef.current);
            pendingLootStatusRef.current = null;
          }
          if (pendingBotLogsRef.current.length > 0) {
            const buffered = pendingBotLogsRef.current;
            pendingBotLogsRef.current = [];
            setBotLogs((prev) => {
              const next = [...prev, ...buffered];
              return next.length > 500 ? next.slice(-500) : next;
            });
          }

          soundFx.playStop();
          fetchScheduleStatus();

          let backendSummary: SessionSummaryData | null = null;
          if (api.get_last_session) {
            try {
              backendSummary = await api.get_last_session();
            } catch (err) {
              console.warn('get_last_session error:', err);
            }
          }

          const elapsedFallback =
            sessionSecondsRef.current > 0
              ? sessionSecondsRef.current
              : sessionStartedAtRef.current
              ? Math.max(0, Math.round((Date.now() - sessionStartedAtRef.current) / 1000))
              : 0;
          sessionStartedAtRef.current = null;

          if (backendSummary) {
            setSessionSummary(backendSummary);
            setActiveTab('summary');
          } else if (elapsedFallback > 0) {
            setSessionSummary({
              started_at_ms: Date.now() - elapsedFallback * 1000,
              stopped_at_ms: Date.now(),
              duration_s: elapsedFallback,
              kills: 0,
              kills_per_hour: 0,
              avg_kill_gap_s: null,
              lost: 0,
              stop_reason: 'auto',
            });
            setActiveTab('summary');
          }

          if (todayDateStr) {
            setSelectedDate(todayDateStr);
            fetchDayDataRef.current(todayDateStr);
          }
        }
      } catch (err) {
        console.warn('get_status poll warning:', err);
      }
    }, pollIntervalMs);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [
    activateRunningBotUI,
    clearStopGuardTimer,
    fetchScheduleStatus,
    isBotRunning,
    isBotStopping,
    settings.lowSpecMode,
    todayDateStr,
  ]);

  // Route Selection & Deletion Handlers (allow playing without route on re-clicking selected route)
  const handleSelectRoute = async (id: string) => {
    soundFx.playClick();
    const isAlreadyActive = routes.some((r) => r.id === id && r.active);
    const targetId = isAlreadyActive ? null : id;
    try {
      const api = await getPywebviewApi();
      let res: { ok: boolean; error?: string } | null = null;
      if (api?.set_active_route) {
        res = await api.set_active_route(targetId as any);
      } else {
        res = await mockSetActiveRoute(targetId);
      }

      if (res && res.ok) {
        setRoutes((prev) =>
          prev.map((r) => ({ ...r, active: targetId !== null && r.id === targetId }))
        );
      } else {
        const errMsg = res?.error || (language === 'ru' ? 'Не удалось выбрать маршрут' : 'Failed to select route');
        setGlobalError(errMsg);
      }
    } catch (err: any) {
      console.warn('set_active_route error:', err);
      setGlobalError(err?.message || (language === 'ru' ? 'Ошибка при выборе маршрута' : 'Error selecting route'));
    }
  };

  const handleDeleteRoute = async (id: string) => {
    soundFx.playClick();
    setRoutes((prev) => {
      const filtered = prev.filter((r) => r.id !== id);
      return filtered;
    });
    try {
      const api = await getPywebviewApi();
      if (api?.delete_route) {
        const res = await api.delete_route(id);
        if (res && !res.ok && res.error) {
          setGlobalError(res.error);
          fetchRoutes();
        }
      } else {
        await mockDeleteRoute(id);
      }
    } catch (e: any) {
      console.warn('delete_route error:', e);
    }
  };

  const handleRenameRoute = async (id: string, newName: string) => {
    soundFx.playClick();
    const formatted = formatRouteRoman(newName.trim());
    setRoutes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, name: formatted } : r))
    );
    try {
      const api = await getPywebviewApi();
      if (api?.rename_route) {
        await api.rename_route(id, formatted);
      }
    } catch (e) {
      console.warn('rename_route error:', e);
    }
  };

  // Start inline route recording without popup window
  const handleStartRouteRecord = async () => {
    soundFx.playClick();
    const isRu = language === 'ru';
    const newRouteId = `route_${Date.now()}`;
    const romanIndex = toRoman(routes.length + 1);
    const defaultName = isRu ? `Маршрут ${romanIndex}` : `Route ${romanIndex}`;

    const newRoute: RouteItem = {
      id: newRouteId,
      name: defaultName,
      type: isRu ? 'КРУГ' : 'LOOP',
      duration: isRu ? 'идёт запись...' : 'recording...',
      points: 0,
      active: true,
      isRecording: true,
      recordingSeconds: 0,
    };

    recordingRouteIdRef.current = newRouteId;
    setRoutes((prev) => [
      ...prev.map((r) => ({ ...r, active: false })),
      newRoute,
    ]);

    try {
      const api = await getPywebviewApi();
      if (api?.start_route_record) {
        await api.start_route_record(defaultName);
      } else {
        await mockStartRouteRecord(defaultName);
      }
    } catch (err) {
      console.warn('start_route_record error:', err);
    }

    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = setInterval(async () => {
      try {
        const api = await getPywebviewApi();
        let status: any = null;
        if (api?.get_route_record_status) {
          status = await api.get_route_record_status();
        } else {
          status = await mockGetRouteRecordStatus();
        }

        if (status) {
          setRoutes((prev) =>
            prev.map((r) =>
              r.id === newRouteId
                ? {
                    ...r,
                    points: status.points ? status.points.length : r.points,
                    recordingSeconds: status.seconds != null ? status.seconds : (r.recordingSeconds || 0) + 1,
                  }
                : r
            )
          );
        }
      } catch (e) {
        console.warn('record status poll warning:', e);
      }
    }, 1000);
  };

  // Stop inline route recording (Save)
  const handleSaveRecording = async (routeId?: string) => {
    soundFx.playClick();
    const activeRecId = routeId || recordingRouteIdRef.current;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    recordingRouteIdRef.current = null;

    try {
      const api = await getPywebviewApi();
      let res: any = null;
      if (api?.stop_route_record) {
        res = await api.stop_route_record(true);
      } else {
        res = await mockStopRouteRecord(true);
      }

      if (res && res.ok) {
        const isRu = language === 'ru';
        const finalRoute = res.route;
        const pts = finalRoute?.points || 44;
        const dur = finalRoute?.length_s || 128;
        const finalId = finalRoute?.id || activeRecId;

        // Replace temporary id with res.route.id and do NOT set active: true locally
        setRoutes((prev) =>
          prev.map((r) =>
            r.id === activeRecId
              ? {
                  ...r,
                  id: finalId,
                  name: finalRoute?.name || r.name,
                  isRecording: false,
                  isCreating: false,
                  points: pts,
                  duration: isRu
                    ? `≈${dur} с бега • ${pts} точек`
                    : `≈${dur}s run • ${pts} pts`,
                  type: finalRoute?.loop ? (isRu ? 'КРУГ' : 'LOOP') : (isRu ? 'ТОЧКА-ТОЧКА' : 'POINT-TO-POINT'),
                }
              : r
          )
        );

        if (finalRoute?.id) {
          let setRes: { ok: boolean; error?: string } | null = null;
          if (api?.set_active_route) {
            setRes = await api.set_active_route(finalRoute.id);
          } else {
            setRes = await mockSetActiveRoute(finalRoute.id);
          }

          if (setRes && setRes.ok) {
            await fetchRoutes();
          } else if (setRes && !setRes.ok && setRes.error) {
            setGlobalError(setRes.error);
          }
        } else {
          await fetchRoutes();
        }

        if (res.terrain && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('wowbot:terrain-status', { detail: res.terrain }));
        }
      }
    } catch (err) {
      console.warn('stop_route_record save error:', err);
    }
  };

  // Cancel inline route recording (Cancel)
  const handleCancelRecording = async (routeId?: string) => {
    soundFx.playClick();
    const activeRecId = routeId || recordingRouteIdRef.current;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    recordingRouteIdRef.current = null;

    try {
      const api = await getPywebviewApi();
      if (api?.stop_route_record) {
        await api.stop_route_record(false);
      } else {
        await mockStopRouteRecord(false);
      }
    } catch (err) {
      console.warn('stop_route_record cancel error:', err);
    }

    setRoutes((prev) => {
      const filtered = prev.filter((r) => r.id !== activeRecId);
      if (filtered.length > 0 && !filtered.some((r) => r.active)) {
        filtered[0].active = true;
      }
      return filtered;
    });
  };

  // Start auto-route generation (backend builds route and starts bot)
  const handleStartAutoRoute = async () => {
    if (isAutoRouteBuilding) return;
    soundFx.playClick();
    setAutoRouteError(null);
    const isRu = language === 'ru';
    try {
      const api = await getPywebviewApi();
      if (!window.pywebview) {
        startMockAutoRouteSimulation();
        setIsAutoRouteBuilding(true);
        setSelectedDate(todayDateStr);
        setSelectedSessionId('live');
        setSelectedPassIndex(null);
        setActiveTab('summary');
        setScheduleToast(
          isRu ? 'Строю автомаршрут вокруг персонажа…' : 'Building auto route around character…'
        );
        return;
      }

      if (!api?.start_autoroute) {
        const msg = isRu
          ? 'Бот не ответил: метод start_autoroute недоступен'
          : 'Bot did not respond: start_autoroute unavailable';
        setAutoRouteError(msg);
        setGlobalError(msg);
        return;
      }

      const res = await api.start_autoroute();
      if (res?.ok) {
        setIsAutoRouteBuilding(true);
        setSelectedDate(todayDateStr);
        setSelectedSessionId('live');
        setSelectedPassIndex(null);
        setActiveTab('summary');
        setScheduleToast(
          isRu ? 'Строю автомаршрут вокруг персонажа…' : 'Building auto route around character…'
        );
      } else {
        const errMsg =
          res?.error || (isRu ? 'Не удалось построить автомаршрут' : 'Failed to build auto route');
        setAutoRouteError(errMsg);
      }
    } catch (e: unknown) {
      console.warn('start_autoroute error:', e);
      const errText = e instanceof Error ? e.message : String(e || '');
      const msg = isRu
        ? `Бот не ответил: ${errText || 'неизвестная ошибка'}`
        : `Bot did not respond: ${errText || 'unknown error'}`;
      setAutoRouteError(msg);
      setGlobalError(msg);
    }
  };

  // Listen for bot auto-stop of route recording
  useEffect(() => {
    const handleStopped = (e: Event) => {
      const customEvent = e as CustomEvent<any>;
      const detail = customEvent.detail;
      const activeRecId = recordingRouteIdRef.current;
      if (!activeRecId) return;

      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      recordingRouteIdRef.current = null;

      if (detail?.route) {
        const isRu = language === 'ru';
        const finalRoute = detail.route;
        const pts = finalRoute.points || 42;
        const dur = finalRoute.length_s || 130;
        const finalId = finalRoute.id || activeRecId;

        setRoutes((prev) =>
          prev.map((r) =>
            r.id === activeRecId
              ? {
                  ...r,
                  id: finalId,
                  name: finalRoute.name || r.name,
                  isRecording: false,
                  isCreating: false,
                  points: pts,
                  duration: isRu
                    ? `≈${dur} с бега • ${pts} точек`
                    : `≈${dur}s run • ${pts} pts`,
                  type: finalRoute.loop ? (isRu ? 'КРУГ' : 'LOOP') : (isRu ? 'ТОЧКА-ТОЧКА' : 'POINT-TO-POINT'),
                }
              : r
          )
        );

        getPywebviewApi().then(async (api) => {
          if (finalRoute?.id) {
            let setRes: { ok: boolean; error?: string } | null = null;
            if (api?.set_active_route) {
              setRes = await api.set_active_route(finalRoute.id);
            } else {
              setRes = await mockSetActiveRoute(finalRoute.id);
            }
            if (setRes && setRes.ok) {
              await fetchRoutes();
            } else if (setRes && !setRes.ok && setRes.error) {
              setGlobalError(setRes.error);
            }
          } else {
            await fetchRoutes();
          }
        });
      } else {
        setRoutes((prev) => {
          const filtered = prev.filter((r) => r.id !== activeRecId);
          if (filtered.length > 0 && !filtered.some((r) => r.active)) {
            filtered[0].active = true;
          }
          return filtered;
        });
      }
    };

    window.addEventListener('wowbot:route-record-stopped', handleStopped);
    return () => window.removeEventListener('wowbot:route-record-stopped', handleStopped);
  }, [fetchRoutes, language]);

  // Listen for 'wowbot:autoroute-status' & 'wowbot:terrain-status' globally so tab transitions never miss an event
  useEffect(() => {
    getPywebviewApi().then((api) => {
      if (api?.get_autoroute_status) {
        api.get_autoroute_status().then((res) => {
          if (res && res.status) {
            setIsAutoRouteBuilding(res.status === 'building');
            setLiveAutoRouteStatus(res);
          }
        }).catch(() => {});
      }
    });

    const handleAutoRouteStatus = (e: Event) => {
      let detail = (e as CustomEvent).detail as AutoRouteStatus | string | undefined;
      if (typeof detail === 'string') {
        try {
          detail = JSON.parse(detail) as AutoRouteStatus;
        } catch {
          return;
        }
      }
      if (!detail || !detail.status) return;

      setLiveAutoRouteStatus(detail);

      if (detail.status === 'building') {
        setIsAutoRouteBuilding(true);
        setAutoRouteError(null);
      } else if (detail.status === 'error') {
        setIsAutoRouteBuilding(false);
        const reason = detail.note || (language === 'ru' ? 'Ошибка построения автомаршрута' : 'Auto-route failed');
        setAutoRouteError(reason);
      } else if (detail.status === 'ready') {
        setIsAutoRouteBuilding(false);
        const noteStr = detail.note || '';
        const notStartedMatch = noteStr.match(/бот не запустился\s*:\s*(.+)/i);
        if (notStartedMatch) {
          const reason = notStartedMatch[1].trim() || noteStr;
          setAutoRouteError(reason);
          setGlobalError(reason);
        } else {
          setAutoRouteError(null);
        }
      } else {
        setIsAutoRouteBuilding(false);
      }
    };

    const handleTerrainStatus = (e: Event) => {
      let detail = (e as CustomEvent).detail as TerrainStatus | string | undefined;
      if (typeof detail === 'string') {
        try {
          detail = JSON.parse(detail) as TerrainStatus;
        } catch {
          return;
        }
      }
      if (detail) {
        setLiveTerrainStatus(detail.status === 'ready' ? null : detail);
      }
    };

    window.addEventListener('wowbot:autoroute-status', handleAutoRouteStatus);
    window.addEventListener('wowbot:terrain-status', handleTerrainStatus);
    return () => {
      window.removeEventListener('wowbot:autoroute-status', handleAutoRouteStatus);
      window.removeEventListener('wowbot:terrain-status', handleTerrainStatus);
    };
  }, []);

  // Listen for 'wowbot:routes-changed'
  useEffect(() => {
    const handleRoutesChanged = (e: any) => {
      const detail: RoutesChangedDetail | undefined = e?.detail;
      fetchRoutes();
      if (detail?.reason === 'autoroute') {
        setIsAutoRouteBuilding(false);
        const isRu = language === 'ru';
        const name = detail.name || (isRu ? 'Автомаршрут' : 'Auto Route');
        setScheduleToast(
          isRu ? `Бот построил автомаршрут: ${name}` : `Bot built auto route: ${name}`
        );
      }
    };

    window.addEventListener('wowbot:routes-changed', handleRoutesChanged);
    return () => window.removeEventListener('wowbot:routes-changed', handleRoutesChanged);
  }, [fetchRoutes, language]);

  // Listen for live gathering loot status: 'wowbot:loot'
  useEffect(() => {
    const handleLootEvent = (e: any) => {
      const detail: LootStatus | undefined = e?.detail;
      if (!detail || !Array.isArray(detail.items)) return;

      if (lowSpecModeRef.current && isBotRunningRef.current && !isBotStoppingRef.current) {
        pendingLootStatusRef.current = detail;
        return;
      }

      pendingLootStatusRef.current = null;
      setLootStatus(detail);
    };

    window.addEventListener('wowbot:loot', handleLootEvent);
    return () => window.removeEventListener('wowbot:loot', handleLootEvent);
  }, []);

  // Listen for bot pause status: 'wowbot:pause'
  useEffect(() => {
    const handlePauseEvent = (e: any) => {
      const detail = e?.detail;
      if (detail && typeof detail.paused === 'boolean') {
        setIsBotPaused(detail.paused);
      }
    };

    window.addEventListener('wowbot:pause', handlePauseEvent);
    return () => window.removeEventListener('wowbot:pause', handlePauseEvent);
  }, []);

  // Listen for live bot terminal logs: 'wowbot:log'
  useEffect(() => {
    const handleLogEvent = (e: Event) => {
      let detail: unknown = (e as CustomEvent).detail;
      if (typeof detail === 'string') {
        const trimmed = detail.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            detail = JSON.parse(trimmed);
          } catch {
            // Keep as plain string log line
          }
        }
      }
      if (detail == null) return;

      const suppressLiveRender =
        lowSpecModeRef.current && isBotRunningRef.current && !isBotStoppingRef.current;

      if (typeof detail === 'object' && !Array.isArray(detail) && (detail as Record<string, unknown>).clear === true) {
        pendingBotLogsRef.current = [];
        if (!suppressLiveRender) {
          setBotLogs([]);
        }
        return;
      }

      const rawList: unknown[] = Array.isArray(detail)
        ? detail
        : typeof detail === 'object' && Array.isArray((detail as Record<string, unknown>).logs)
        ? ((detail as Record<string, unknown>).logs as unknown[])
        : [detail];

      const incoming: BotLogEntry[] = [];
      for (const item of rawList) {
        const normalized = normalizeBotLogEntry(item, ++botLogSeqRef.current);
        if (normalized) incoming.push(normalized);
      }

      if (incoming.length === 0) return;

      if (suppressLiveRender) {
        const merged = [...pendingBotLogsRef.current, ...incoming];
        pendingBotLogsRef.current = merged.length > 500 ? merged.slice(-500) : merged;
        return;
      }

      const buffered = pendingBotLogsRef.current;
      pendingBotLogsRef.current = [];
      setBotLogs((prev) => {
        const next = buffered.length > 0 ? [...prev, ...buffered, ...incoming] : [...prev, ...incoming];
        return next.length > 500 ? next.slice(-500) : next;
      });
    };

    window.addEventListener('wowbot:log', handleLogEvent);
    return () => window.removeEventListener('wowbot:log', handleLogEvent);
  }, []);

  // Browser preview only: stream sample wowbot:log events while mock bot runs
  useEffect(() => {
    if (!isBotRunning || isBotPaused || settings.lowSpecMode) return;
    if (typeof window === 'undefined' || window.pywebview) return;

    const isRuLocal = language === 'ru';
    const sampleEntries: Array<{ level: BotLogLevel; tag: string; message: string }> = isRuLocal
      ? [
          { level: 'info', tag: 'СТАРТ', message: 'Сессия запущена — проверка привязки окна и панели умений' },
          { level: 'action', tag: 'ФОРМА', message: 'Включена походная форма (дистанция до точки 48 ярдов)' },
          { level: 'action', tag: 'МАРШРУТ', message: 'Движение к точке #12, поиск ресурсов по пути' },
          { level: 'action', tag: 'СБОР', message: 'Обнаружен узел «Залежи осквернённого железа» — сближение' },
          { level: 'loot', tag: 'ЛУТ', message: 'Собрано: Руда осквернённого железа ×3 (+96 сер.)' },
          { level: 'combat', tag: 'БОЙ', message: 'Агр цели рядом с узлом — вход в боевую ротацию' },
          { level: 'combat', tag: 'РОТАЦИЯ', message: 'Наложен дебаф, переход к основной цепочке умений' },
          { level: 'loot', tag: 'ЛУТ', message: 'Добыча с моба: Ткань пустоты ×2, Частица тени ×1' },
          { level: 'action', tag: 'ХИЛ', message: 'HP 68% вне боя — восстановление здоровья перед бегом' },
          { level: 'action', tag: 'СБОР', message: 'Собрана «Осквернённая трава» ×2 (+90 сер.)' },
        ]
      : [
          { level: 'info', tag: 'START', message: 'Session started — verifying window focus and action bar' },
          { level: 'action', tag: 'FORM', message: 'Entered travel form (48 yds to next waypoint)' },
          { level: 'action', tag: 'ROUTE', message: 'Moving to waypoint #12, scanning nearby resource nodes' },
          { level: 'action', tag: 'GATHER', message: 'Detected Fel Iron Deposit — approaching node' },
          { level: 'loot', tag: 'LOOT', message: 'Gathered: Fel Iron Ore ×3 (+96s)' },
          { level: 'combat', tag: 'COMBAT', message: 'Mob aggro near node — engaging combat rotation' },
          { level: 'combat', tag: 'ROTATION', message: 'Debuff applied, cycling main combat chain' },
          { level: 'loot', tag: 'LOOT', message: 'Mob drop: Netherweave Cloth ×2, Mote of Shadow ×1' },
          { level: 'action', tag: 'HEAL', message: 'HP 68% out of combat — topping off before travel' },
          { level: 'action', tag: 'GATHER', message: 'Gathered Felweed ×2 (+90s)' },
        ];

    let idx = 0;
    const emitNext = () => {
      const entry = sampleEntries[idx % sampleEntries.length];
      idx += 1;
      window.dispatchEvent(new CustomEvent('wowbot:log', { detail: entry }));
    };

    const initialTimer = setTimeout(emitNext, 450);
    const streamInterval = setInterval(emitNext, 2600);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(streamInterval);
    };
  }, [isBotRunning, isBotPaused, settings.lowSpecMode, language]);

  // Calendar Data Fetching & Month Navigation
  const fetchCalendarMonth = useCallback(async (year: number, month: number) => {
    try {
      const api = await getPywebviewApi();
      let res: CalendarMonthResponse | null = null;
      if (api?.get_calendar_month) {
        res = await api.get_calendar_month(year, month);
      } else {
        res = getMockCalendarMonth(year, month);
      }
      if (res && res.ok) {
        setCalendarMonthData(res);
      }
    } catch (err) {
      console.warn('get_calendar_month error:', err);
      setCalendarMonthData(getMockCalendarMonth(year, month));
    }
  }, []);

  const fetchDayData = useCallback(async (dateStr: string) => {
    try {
      const api = await getPywebviewApi();
      let res: DayResponse | null = null;
      if (api?.get_day) {
        res = await api.get_day(dateStr);
      } else {
        res = getMockDay(dateStr);
      }
      if (res && res.ok) {
        setDayData(res);
        setSelectedSessionId('all');
        setSelectedPassIndex(null);
      }
    } catch (err) {
      console.warn('get_day error:', err);
      setDayData(getMockDay(dateStr));
    }
  }, []);

  fetchDayDataRef.current = fetchDayData;

  const handlePrevMonth = useCallback(() => {
    setCalendarMonth((prevM) => {
      if (prevM === 1) {
        setCalendarYear((prevY) => prevY - 1);
        return 12;
      }
      return prevM - 1;
    });
  }, []);

  const handleNextMonth = useCallback(() => {
    setCalendarMonth((prevM) => {
      if (prevM === 12) {
        setCalendarYear((prevY) => prevY + 1);
        return 1;
      }
      return prevM + 1;
    });
  }, []);

  // Fetch month data when year or month changes
  useEffect(() => {
    fetchCalendarMonth(calendarYear, calendarMonth);
  }, [calendarYear, calendarMonth, fetchCalendarMonth]);

  // Initial select day logic: today if sessions exist, else last day with sessions
  useEffect(() => {
    if (!calendarMonthData) return;
    const pad = (n: number) => String(n).padStart(2, '0');
    const ym = `${calendarYear}-${pad(calendarMonth)}`;

    setSelectedDate((prevDate) => {
      if (prevDate && prevDate.startsWith(ym)) {
        return prevDate;
      }
      const todayYm = todayDateStr.slice(0, 7);
      if (todayYm === ym && calendarMonthData.days.some((d) => d.date === todayDateStr)) {
        return todayDateStr;
      }
      if (calendarMonthData.days.length > 0) {
        return calendarMonthData.days[calendarMonthData.days.length - 1].date;
      }
      return todayDateStr.startsWith(ym) ? todayDateStr : `${ym}-01`;
    });
  }, [calendarMonthData, calendarYear, calendarMonth, todayDateStr]);

  // When selectedDate changes, fetch day data
  useEffect(() => {
    if (selectedDate) {
      fetchDayData(selectedDate);
    }
  }, [selectedDate, fetchDayData]);

  // Load heatmap when dayData, selectedSessionId, or selectedPassIndex changes
  useEffect(() => {
    if (!dayData || !dayData.sessions || dayData.sessions.length === 0) {
      setActiveHeatmap(null);
      return;
    }

    const latestSession = dayData.sessions[dayData.sessions.length - 1];
    const targetSession = selectedSessionId === 'all'
      ? latestSession
      : dayData.sessions.find((s) => s.session_id === selectedSessionId) || latestSession;

    if (!targetSession) {
      setActiveHeatmap(null);
      return;
    }

    let isMounted = true;
    setIsHeatmapLoading(true);

    const loadHeatmap = async () => {
      try {
        const api = await getPywebviewApi();
        let res: SessionHeatmapResponse | null = null;
        if (api?.get_session_heatmap_by_id) {
          res = await api.get_session_heatmap_by_id(targetSession.session_id, selectedPassIndex);
        } else {
          res = getMockSessionHeatmapById(targetSession.session_id, selectedPassIndex);
        }

        if (isMounted && res) {
          setActiveHeatmap(res);
        }
      } catch (err) {
        console.warn('get_session_heatmap_by_id error:', err);
        if (isMounted) {
          setActiveHeatmap(getMockSessionHeatmapById(targetSession.session_id, selectedPassIndex));
        }
      } finally {
        if (isMounted) setIsHeatmapLoading(false);
      }
    };

    loadHeatmap();

    return () => {
      isMounted = false;
    };
  }, [dayData, selectedSessionId, selectedPassIndex]);

  // Listen to 'wowbot:history-updated' with detail { date: string }
  useEffect(() => {
    const handleHistoryUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ date: string }>;
      const updatedDate = customEvent.detail?.date;
      if (!updatedDate) return;
      const [y, m] = updatedDate.split('-').map(Number);
      if (y === calendarYear && m === calendarMonth) {
        fetchCalendarMonth(calendarYear, calendarMonth);
      }
      if (updatedDate === selectedDate) {
        fetchDayData(selectedDate);
      }
    };

    window.addEventListener('wowbot:history-updated', handleHistoryUpdated);
    return () => {
      window.removeEventListener('wowbot:history-updated', handleHistoryUpdated);
    };
  }, [calendarYear, calendarMonth, selectedDate, fetchCalendarMonth, fetchDayData]);

  // Listen to 'wowbot:session-heatmap'
  useEffect(() => {
    const handleHeatmapEvent = (e: Event) => {
      const customEvent = e as CustomEvent<SessionHeatmapResponse>;
      if (!customEvent.detail) return;
      if (selectedSessionId !== 'all' || selectedDate !== todayDateStr) return;
      setActiveHeatmap(customEvent.detail);
      if (customEvent.detail.status !== 'building') {
        setIsHeatmapLoading(false);
      }
    };
    window.addEventListener('wowbot:session-heatmap', handleHeatmapEvent);
    return () => window.removeEventListener('wowbot:session-heatmap', handleHeatmapEvent);
  }, [selectedSessionId, selectedDate, todayDateStr]);

  // Export calendar JSON
  const handleExportCalendar = useCallback(() => {
    soundFx.playClick();
    const payload = {
      title: 'WoW Forever Calendar History Export',
      exportedAt: new Date().toISOString(),
      month: {
        year: calendarYear,
        month: calendarMonth,
        totals: calendarMonthData?.totals,
        days: calendarMonthData?.days,
      },
      selectedDay: dayData,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wow_history_${calendarYear}_${String(calendarMonth).padStart(2, '0')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [calendarYear, calendarMonth, calendarMonthData, dayData]);

  // Listen to 'wowbot:schedule-status' (fires on every phase change)
  useEffect(() => {
    const handleScheduleStatus = (e: Event) => {
      const customEvent = e as CustomEvent<ScheduleStatus>;
      if (customEvent.detail) {
        setScheduleStatus(customEvent.detail);
      }
    };
    window.addEventListener('wowbot:schedule-status', handleScheduleStatus);
    return () => window.removeEventListener('wowbot:schedule-status', handleScheduleStatus);
  }, []);

  // Listen for backend session summary event: 'wowbot:session-summary'
  useEffect(() => {
    const handleSessionSummaryEvent = (e: Event) => {
      const customEvent = e as CustomEvent<SessionSummaryData | null>;
      const detail = customEvent.detail;
      if (!detail) return;

      // Reset live gathering loot counter on session summary
      pendingLootStatusRef.current = null;
      setLootStatus({ items: [], earned_copper: null, earned_complete: true });

      const isScheduledBreakWhileRunning =
        isBotRunningRef.current &&
        !isBotStoppingRef.current &&
        detail.stop_reason !== 'user' &&
        Boolean(scheduleSettings.enabled);

      if (isScheduledBreakWhileRunning) {
        // Scheduled session completed while bot keeps running:
        // Do NOT open modal summary! Show brief toast notification.
        const durMin = Math.max(1, Math.round((detail.duration_s || 0) / 60));
        const collected = (detail.kills || 0) + (detail.khorium || 0) + (detail.adamantite || 0) + (detail.fel_iron || 0);
        const toastMsg = language === 'ru'
          ? `Сессия по расписанию: ${durMin} мин, собрано ${collected}`
          : `Scheduled session: ${durMin} min, gathered ${collected}`;
        setScheduleToast(toastMsg);
        if (todayDateStr) {
          fetchDayData(todayDateStr);
        }
        fetchCalendarMonth(calendarYear, calendarMonth);
      } else {
        // Bot has stopped (or just finished stopping after Stop button / hotkey): open summary immediately
        const wasStopping = isBotStoppingRef.current || isBotRunningRef.current;
        clearStopGuardTimer();
        statusEpochRef.current += 1;
        if (wasStopping) {
          stopCooldownUntilRef.current = Date.now() + 1500;
        }
        sessionStartedAtRef.current = null;
        isBotStoppingRef.current = false;
        setIsBotStopping(false);
        isBotRunningRef.current = false;
        setIsBotRunning(false);
        setIsBotPaused(false);
        if (pendingBotLogsRef.current.length > 0) {
          const buffered = pendingBotLogsRef.current;
          pendingBotLogsRef.current = [];
          setBotLogs((prev) => {
            const next = [...prev, ...buffered];
            return next.length > 500 ? next.slice(-500) : next;
          });
        }
        if (wasStopping) {
          soundFx.playStop();
          fetchScheduleStatus();
        }
        setSessionSummary(detail);
        setActiveTab('summary');
        if (todayDateStr) {
          setSelectedDate(todayDateStr);
          fetchDayData(todayDateStr);
        }
        fetchCalendarMonth(calendarYear, calendarMonth);
      }
    };

    window.addEventListener('wowbot:session-summary', handleSessionSummaryEvent);
    return () => {
      window.removeEventListener('wowbot:session-summary', handleSessionSummaryEvent);
    };
  }, [
    calendarYear,
    calendarMonth,
    todayDateStr,
    fetchDayData,
    fetchCalendarMonth,
    clearStopGuardTimer,
    fetchScheduleStatus,
    scheduleSettings.enabled,
    language,
  ]);

  // Bot Start / Stop
  const handleToggleBot = async () => {
    if (isBotStoppingRef.current) return;

    const isRu = language === 'ru';
    const api = await getPywebviewApi();

    if (isBotRunningRef.current) {
      // Mark as stopping BEFORE calling api.stop_bot() so polling won't re-enable running UI
      isBotStoppingRef.current = true;
      setIsBotStopping(true);
      setIsBotPaused(false);
      statusEpochRef.current += 1;

      if (api?.stop_bot) {
        // 15s safeguard in case running: false never arrives
        clearStopGuardTimer();
        stopGuardTimerRef.current = setTimeout(() => {
          stopGuardTimerRef.current = null;
          if (!isBotStoppingRef.current) return;
          console.warn('stop_bot safeguard triggered: running: false not received within 15s');
          statusEpochRef.current += 1;
          isBotStoppingRef.current = false;
          setIsBotStopping(false);
          isBotRunningRef.current = false;
          setIsBotRunning(false);
          setIsBotPaused(false);
          soundFx.playStop();
          fetchScheduleStatus();
        }, 15000);

        try {
          await api.stop_bot();
        } catch (err) {
          console.warn('stop_bot error:', err);
        }
      } else {
        // Browser preview mock mode (no pywebview get_status poll)
        clearStopGuardTimer();
        isBotStoppingRef.current = false;
        setIsBotStopping(false);
        isBotRunningRef.current = false;
        setIsBotRunning(false);
        setIsBotPaused(false);
        soundFx.playStop();
        fetchScheduleStatus();
        setSessionSummary(null);
        setActiveTab('summary');
      }
    } else {
      // 1. Check board connection and start bot via backend
      await saveCurrentConfigToBackend();

      if (api?.start_bot) {
        try {
          const res = await api.start_bot();
          if (!res || !res.ok) {
            soundFx.playStop();
            const errMsg = res?.error || (isRu
              ? 'Ошибка: плата управления не подключена'
              : 'Error: Controller board not connected');
            setGlobalError(errMsg);
            return;
          }
        } catch (err: any) {
          soundFx.playStop();
          setGlobalError(err?.message || (isRu
            ? 'Ошибка связи: плата не отвечает'
            : 'Connection error: board not responding'));
          return;
        }
      } else {
        // In browser mock mode: check if board is mock-connected
        const isMockBoardConnected = localStorage.getItem('wowbot_board_connected') !== 'false';
        if (!isMockBoardConnected) {
          soundFx.playStop();
          setGlobalError(isRu ? 'Ошибка: плата управления не подключена' : 'Error: Controller board not connected');
          return;
        }
      }

      // 2. Only if board connection and start succeed:
      activateRunningBotUI(false);

      // In browser preview: dispatch mock live loot for testing
      if (!api?.start_bot && typeof window !== 'undefined') {
        if (activeRoute) {
          setTimeout(() => {
            if (!isBotRunningRef.current || lowSpecModeRef.current) return;
            window.dispatchEvent(
              new CustomEvent('wowbot:loot', {
                detail: {
                  items: [
                    { item_id: 23424, name: 'Руда оскверненного железа', count: 6, price: 3200, value: 19200, vendor: 200, quality: 1, source: 'gather' },
                    { item_id: 22785, name: 'Оскверненная трава', count: 4, price: 4500, value: 18000, vendor: 250, quality: 1, source: 'gather' },
                    { item_id: 23425, name: 'Адамантитовая руда', count: 5, price: 4800, value: 24000, vendor: 350, quality: 1, source: 'gather' },
                    { item_id: 22786, name: 'Снолист', count: 3, price: 3900, value: 11700, vendor: 250, quality: 1, source: 'gather' },
                    { item_id: 22573, name: 'Частица земли', count: 4, price: 2100, value: 8400, vendor: 100, quality: 1, source: 'gather' },
                    { item_id: 23427, name: 'Этерниевая руда', count: 2, price: 5400, value: 10800, vendor: 400, quality: 2, source: 'gather' },
                    { item_id: 21877, name: 'Ткань пустоты', count: 8, price: 1100, value: 8800, vendor: 150, quality: 1, source: 'mob' },
                    { item_id: 22577, name: 'Частица тени', count: 3, price: 4200, value: 12600, vendor: 100, quality: 1, source: 'mob' },
                    { item_id: 24478, name: 'Испорченная шкура', count: 4, price: 1800, value: 7200, vendor: 220, quality: 1, source: 'mob' },
                    { item_id: 25707, name: 'Скверночешуя', count: 2, price: 3100, value: 6200, vendor: 300, quality: 2, source: 'mob' },
                    { item_id: 22829, name: 'Мощное лечебное зелье', count: 2, price: 2400, value: 4800, vendor: 500, quality: 1, source: 'mob' },
                    { item_id: 29434, name: 'Клинок Запределья', count: 1, price: 14500, value: 14500, vendor: 4200, quality: 2, source: 'mob' },
                  ],
                  earned_copper: 146200,
                  earned_complete: true,
                },
              })
            );
          }, 2500);
        } else {
          // Without active route: terrain & dynamic route build (~40s) before loot begins
          setTimeout(() => {
            if (!isBotRunningRef.current || lowSpecModeRef.current) return;
            window.dispatchEvent(
              new CustomEvent('wowbot:loot', {
                detail: {
                  items: [
                    { item_id: 22785, name: 'Оскверненная трава', count: 2, price: 4500, value: 9000, vendor: 250, quality: 1, source: 'gather' },
                  ],
                  earned_copper: 9000,
                  earned_complete: true,
                },
              })
            );
          }, 42000);
        }

        // Start mock autoroute simulation in browser preview
        if (!activeRoute) {
          startMockAutoRouteSimulation();
        }
      }
    }
  };

  // Open statistics report
  const handleOpenStats = async () => {
    soundFx.playClick();
    if (!sessionSummary) {
      try {
        const api = await getPywebviewApi();
        if (api?.get_last_session) {
          const s = await api.get_last_session();
          if (s) {
            setSessionSummary(s);
          }
        }
      } catch (err) {
        console.warn('get_last_session error:', err);
      }
    }
    setActiveTab('summary');
  };

  // Session timer ticker (paused while Low-Spec PC mode is active to avoid 1s React re-renders)
  useEffect(() => {
    let interval: any = null;
    if (isBotRunning && !settings.lowSpecMode) {
      interval = setInterval(() => {
        setSessionSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isBotRunning, settings.lowSpecMode]);

  // Global F5 key shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        handleToggleBot();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBotRunning, handleToggleBot]);

  // Export JSON file download
  const handleExportJson = () => {
    soundFx.playClick();
    const output = {
      settings,
      chains,
      heals,
      mana,
      flasks,
      buffs,
      debuffs,
      routes,
    };
    const jsonStr = JSON.stringify(output, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wowbot_config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const isRu = language === 'ru';
  const activeRoute = routes.find((r) => r.active) || null;

  const handleCollectLogs = useCallback(async () => {
    if (isCollectingLogs) return;
    setIsCollectingLogs(true);
    try {
      const api = await getPywebviewApi();
      let res: { ok: boolean; path: string | null; error: string | null };

      if (api?.collect_logs) {
        res = await api.collect_logs();
      } else if (!isBridgeReady() && !window.pywebview) {
        await new Promise((r) => setTimeout(r, 800));
        res = {
          ok: true,
          path: 'C:\\Users\\you\\Desktop\\EZF логи 2026-12-07 19-30.zip',
          error: null,
        };
      } else {
        res = {
          ok: false,
          path: null,
          error: isRu
            ? 'Метод сбора логов недоступен в текущей версии бэкенда'
            : 'Log collection is unavailable in the current backend version',
        };
      }

      if (res?.ok) {
        const rawPath = res.path || '';
        const fileName = rawPath.split('\\').pop()?.split('/').pop() || rawPath;
        setLogsToast({
          ok: true,
          text: isRu
            ? `Логи собраны: ${fileName} — на рабочем столе. Отправь этот файл.`
            : `Logs collected: ${fileName} — on the desktop. Send this file.`,
        });
      } else {
        setLogsToast({
          ok: false,
          text:
            res?.error ||
            (isRu ? 'Не удалось собрать архив логов' : 'Failed to collect logs archive'),
        });
      }
    } catch (err: any) {
      setLogsToast({
        ok: false,
        text:
          err?.message ||
          (isRu ? 'Не удалось собрать архив логов' : 'Failed to collect logs archive'),
      });
    } finally {
      setIsCollectingLogs(false);
    }
  }, [isCollectingLogs, isRu]);

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden flex flex-row ${
        theme === 'dark' ? 'dark bg-[#09090b] text-zinc-100' : 'light bg-zinc-100/90 text-zinc-900'
      } ${isLowSpecActive ? 'low-spec-active' : ''} font-sans select-none transition-colors duration-250`}
    >
      {/* =========================================================================
          LEFT SIDEBAR: Sleek Stealth HUD (Responsive scalable width: 270px -> 410px)
          ========================================================================= */}
      <StealthHUDLeftSidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab === 'summary' && isBotRunning) {
            setSelectedSessionId('live');
          }
          setActiveTab(tab);
        }}
        routes={routes}
        onSelectRoute={handleSelectRoute}
        onDeleteRoute={handleDeleteRoute}
        onRecordRouteClick={handleStartRouteRecord}
        selectedDate={selectedDate}
        onSelectDate={(newDate) => {
          setSelectedDate(newDate);
          fetchDayData(newDate);
        }}
        calendarMonthData={calendarMonthData}
        calendarYear={calendarYear}
        calendarMonth={calendarMonth}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onRefreshCalendar={() => {
          fetchCalendarMonth(calendarYear, calendarMonth);
          fetchDayData(selectedDate);
        }}
        onExportCalendar={handleExportCalendar}
        language={language}
        theme={theme}
        isBotRunning={isBotRunning}
        lootStatus={lootStatus}
        licenseInfo={licenseInfo}
        onOpenSectionHelp={(sectionId) => {
          setActiveTab(sectionId);
          if (sectionId !== 'license') {
            setActiveTourSection(sectionId as TourSectionId);
          }
        }}
      />

      {/* =========================================================================
          MAIN DYNAMIC VIEWPORT AREA (Expands proportionally on large/fullscreen monitors)
          ========================================================================= */}
      <div className="relative flex-1 h-full min-w-0 overflow-hidden flex flex-col">
        {/* TOP BAR ROW: Notifications to the left of the top toolbar on the same row */}
        <div className="w-full shrink-0 h-16 sm:h-20 flex items-center justify-end gap-3 px-4 sm:px-6 2xl:px-10 z-30 pointer-events-auto">
          {globalError && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-950/90 border border-red-500/50 text-red-100 text-xs font-mono shadow-[0_8px_28px_rgba(239,68,68,0.3)] backdrop-blur-md animate-fadeIn select-none min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span className="truncate">{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="ml-1 text-red-400 hover:text-white p-0.5 rounded cursor-pointer transition-colors shrink-0"
                title={isRu ? 'Закрыть' : 'Close'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!globalError &&
            licenseInfo?.enforced &&
            licenseInfo.ok &&
            licenseInfo.daysLeft !== null &&
            licenseInfo.daysLeft <= 3 && (
              <button
                type="button"
                onClick={() => {
                  soundFx.playClick();
                  setActiveTab('license');
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-500/45 bg-amber-950/65 hover:bg-amber-950/80 backdrop-blur-md text-amber-100 text-xs font-mono transition-colors cursor-pointer min-w-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {isRu
                    ? `Код кончается через ${licenseInfo.daysLeft} дн — продли подписку`
                    : `Access code expires in ${licenseInfo.daysLeft} d — renew subscription`}
                </span>
              </button>
            )}

          <StealthHUDTopToolbar
            language={language}
            onToggleLanguage={() => setLanguage((l) => (l === 'ru' ? 'en' : 'ru'))}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            isBotRunning={isBotRunning}
            isBotStopping={isBotStopping}
            isBotPaused={isBotPaused}
            pauseKey={settings.pauseKey}
            onToggleBot={handleToggleBot}
            onCollectLogs={handleCollectLogs}
            isCollectingLogs={isCollectingLogs}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenStats={handleOpenStats}
          />
        </div>

        {/* SCROLLABLE VIEWPORT CONTENT (Physically below the top toolbar, zero collision possible) */}
        <div className="relative flex-1 w-full min-h-0 overflow-y-auto">
          {/* 1. ROUTES VIEW: Clean Route Card with Line-Sidebar Rail */}
          {activeTab === 'routes' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-8 flex flex-col justify-start animate-assemble">
              <div className="w-full max-w-5xl 2xl:max-w-7xl mx-auto flex flex-col gap-4">
                <LineSidebarRouteList
                  routes={routes}
                  activeRouteId={activeRoute?.id || ''}
                  onSelectRoute={handleSelectRoute}
                  onRenameRoute={handleRenameRoute}
                  onDeleteRoute={handleDeleteRoute}
                  onRecordRoute={handleStartRouteRecord}
                  onAutoRoute={handleStartAutoRoute}
                  isAutoRouteBuilding={isAutoRouteBuilding}
                  autoRouteError={autoRouteError}
                  onSaveRecording={handleSaveRecording}
                  onCancelRecording={handleCancelRecording}
                  language={language}
                />
              </div>
            </div>
          )}

          {/* 2. ROTATION VIEW: Full Interactive ComboSequence & Keybind Editor */}
          {activeTab === 'rotation' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-12 flex flex-col justify-start animate-assemble">
              <div className="w-full max-w-5xl 2xl:max-w-7xl mx-auto flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10">
                  <div>
                    <h1 className="text-sm 2xl:text-base font-semibold tracking-wide text-zinc-950 dark:text-white font-mono flex items-center gap-2">
                      <Crosshair className="w-4 h-4 text-zinc-700 dark:text-zinc-300" strokeWidth={1.5} />
                      <span>{isRu ? 'Боевая ротация и бинды' : 'Combat rotation & binds'}</span>
                    </h1>
                    <p className="text-[11px] 2xl:text-xs text-zinc-500 mt-0.5 font-mono">
                      {isRu
                        ? 'Бой, хил, мана, фласки, бафы на себя и дебафы'
                        : 'Combat, heals, mana, flasks, self buffs, and debuffs'}
                    </p>
                  </div>
                </div>

                {/* 6-Section Monochrome Combat Rotation & Binds Editor */}
                <ComboSequence
                  chains={chains}
                  onChainsChange={(newChains) => {
                    setChains(newChains);
                    saveCurrentConfigToBackend(newChains, settings, scheduleSettings);
                  }}
                  heals={heals}
                  onHealsChange={(newHeals) => {
                    setHeals(newHeals);
                    saveCurrentConfigToBackend(chains, settings, scheduleSettings, { heals: newHeals });
                  }}
                  mana={mana}
                  onManaChange={(newMana) => {
                    setMana(newMana);
                    saveCurrentConfigToBackend(chains, settings, scheduleSettings, { mana: newMana });
                  }}
                  flasks={flasks}
                  onFlasksChange={(newFlasks) => {
                    setFlasks(newFlasks);
                    saveCurrentConfigToBackend(chains, settings, scheduleSettings, { flasks: newFlasks });
                  }}
                  buffs={buffs}
                  onBuffsChange={(newBuffs) => {
                    setBuffs(newBuffs);
                    saveCurrentConfigToBackend(chains, settings, scheduleSettings, { buffs: newBuffs });
                  }}
                  debuffs={debuffs}
                  onDebuffsChange={(newDebuffs) => {
                    setDebuffs(newDebuffs);
                    saveCurrentConfigToBackend(chains, settings, scheduleSettings, { debuffs: newDebuffs });
                  }}
                  gcdSeconds={settings.gcdSeconds ?? 1.5}
                  onGcdSecondsChange={(newGcd) => {
                    const nextSettings: AppSettings = { ...settings, gcdSeconds: newGcd };
                    setSettings(nextSettings);
                    saveCurrentConfigToBackend(chains, nextSettings, scheduleSettings);
                  }}
                  formBinds={settings.formBinds ?? []}
                  onFormBindsChange={(newFormBinds) => {
                    const { travelFormKey: _dropTravelFormKey, ...cleanSettings } = settings;
                    const nextSettings: AppSettings = { ...cleanSettings, formBinds: newFormBinds };
                    setSettings(nextSettings);
                    saveCurrentConfigToBackend(chains, nextSettings, scheduleSettings);
                  }}
                  activeCasting={activeCasting}
                  isBotRunning={isBotRunning}
                  language={language}
                  theme={theme}
                />
              </div>
            </div>
          )}

          {/* 3. SCHEDULE VIEW: Interactive Timeline, Dual-Track Sliders & Presets */}
          {activeTab === 'schedule' && (
            <ScheduleView
              scheduleSettings={scheduleSettings}
              onScheduleSettingsChange={(newSchedule) => {
                const maintChanged =
                  (newSchedule.maintenanceUntil ?? null) !==
                  (scheduleSettings.maintenanceUntil ?? null);
                setScheduleSettings(newSchedule);
                saveCurrentConfigToBackend(chains, settings, newSchedule).then(() => {
                  if (maintChanged) {
                    fetchScheduleStatus();
                  }
                });
              }}
              scheduleStatus={scheduleStatus}
              scheduleError={scheduleError}
              language={language}
              onToast={(msg) => setScheduleToast(msg)}
            />
          )}

          {/* 4. LOOT VIEW: Mob drop filter card with auto & custom threshold */}
          {activeTab === 'loot' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-16 flex flex-col justify-start animate-assemble">
              <LootView
                settings={settings}
                onSettingsChange={(newSettings) => {
                  setSettings(newSettings);
                  try {
                    localStorage.setItem('wowbot_settings', JSON.stringify(newSettings));
                  } catch {}
                  saveCurrentConfigToBackend(chains, newSettings, scheduleSettings);
                }}
                language={language}
                isBotRunning={isBotRunning}
                isBotStopping={isBotStopping}
                onToast={(msg) => setScheduleToast(msg)}
              />
            </div>
          )}

          {/* 5. SETTINGS VIEW: Full AppSettings Editor & Farm Schedule */}
          {activeTab === 'settings' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-24 flex flex-col justify-start animate-assemble">
              <div className="w-full max-w-3xl 2xl:max-w-5xl mx-auto rounded-2xl p-5 2xl:p-8">
                <SettingsView
                  settings={settings}
                  onSettingsChange={(newSettings) => {
                    setSettings(newSettings);
                    try {
                      localStorage.setItem('wowbot_settings', JSON.stringify(newSettings));
                    } catch {}
                    saveCurrentConfigToBackend(chains, newSettings, scheduleSettings);
                  }}
                  scheduleSettings={scheduleSettings}
                  onScheduleSettingsChange={(newSchedule) => {
                    setScheduleSettings(newSchedule);
                    saveCurrentConfigToBackend(chains, settings, newSchedule);
                  }}
                  scheduleError={scheduleError}
                  onBack={() => setActiveTab('routes')}
                  onNavigateToSchedule={() => setActiveTab('schedule')}
                  onExportJson={handleExportJson}
                  language={language}
                  onLanguageChange={setLanguage}
                  theme={theme}
                  onThemeChange={setTheme}
                  onToast={(msg) => setScheduleToast(msg)}
                  licenseInfo={licenseInfo}
                  onOpenLicenseModal={() => setIsLicenseModalOpen(true)}
                />
              </div>
            </div>
          )}

          {/* 5. SUMMARY VIEW: Detailed Day & Session Analytics linked with Calendar */}
          {activeTab === 'summary' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-10 flex flex-col justify-start animate-assemble">
              <DaySummaryView
                selectedDate={selectedDate}
                dayData={dayData}
                selectedSessionId={selectedSessionId}
                onSelectSessionId={setSelectedSessionId}
                selectedPassIndex={selectedPassIndex}
                onSelectPassIndex={setSelectedPassIndex}
                heatmap={activeHeatmap}
                isHeatmapLoading={isHeatmapLoading}
                language={language}
                isBotRunning={isBotRunning}
                isBotPaused={isBotPaused}
                pauseKey={settings.pauseKey}
                sessionSeconds={sessionSeconds}
                lootStatus={lootStatus}
                botLogs={botLogs}
                onClearBotLogs={() => setBotLogs([])}
                activeRoute={activeRoute}
                scheduleStatus={scheduleStatus}
                scheduleSettings={scheduleSettings}
                initialAutoRouteStatus={liveAutoRouteStatus}
                initialTerrainStatus={liveTerrainStatus}
                lowSpecMode={Boolean(settings.lowSpecMode)}
                onStopBot={handleToggleBot}
              />
            </div>
          )}

          {/* 6. LICENSE VIEW: Dedicated Access Code Section */}
          {activeTab === 'license' && (
            <div className="w-full p-4 sm:p-6 2xl:p-10 pt-2 sm:pt-4 pb-16 flex flex-col justify-start animate-assemble">
              <LicenseView
                licenseInfo={licenseInfo}
                onLicenseUpdated={(updated) => setLicenseInfo(updated)}
                onRefreshLicense={fetchLicenseInfo}
                language={language}
              />
            </div>
          )}
        </div>
      </div>

      {/* Floating Scheduled Session Toast Notification */}
      {scheduleToast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl border border-black/15 dark:border-white/15 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md shadow-lg text-xs font-mono text-zinc-950 dark:text-white flex items-center gap-2.5 animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-zinc-950 dark:bg-white animate-pulse" />
          <span>{scheduleToast}</span>
          <button
            type="button"
            onClick={() => setScheduleToast(null)}
            className="ml-2 text-zinc-400 hover:text-zinc-950 dark:hover:text-white p-0.5 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Collect Logs Toast Notification */}
      {logsToast && (
        <div
          className={`fixed ${
            scheduleToast ? 'bottom-20' : 'bottom-6'
          } right-6 z-50 px-4 py-2.5 rounded-xl backdrop-blur-md text-xs font-mono flex items-center gap-2.5 animate-fadeIn max-w-md ${
            logsToast.ok
              ? 'border border-black/15 dark:border-white/15 bg-white/95 dark:bg-zinc-900/95 shadow-lg text-zinc-950 dark:text-white'
              : 'border border-red-500/50 bg-red-950/95 shadow-[0_12px_40px_rgba(239,68,68,0.35)] text-red-100'
          }`}
        >
          {logsToast.ok ? (
            <span className="w-2 h-2 rounded-full bg-zinc-950 dark:bg-white animate-pulse shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="leading-snug">{logsToast.text}</span>
          <button
            type="button"
            onClick={() => setLogsToast(null)}
            className={`ml-2 p-0.5 rounded cursor-pointer shrink-0 transition-colors ${
              logsToast.ok
                ? 'text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                : 'text-red-400 hover:text-white'
            }`}
            title={isRu ? 'Закрыть' : 'Close'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stylish Glass Modal: Как это работает */}
      <SectionHelpModal
        isOpen={Boolean(helpModalSection)}
        sectionId={helpModalSection}
        onClose={() => setHelpModalSection(null)}
        onStartTour={(sectionId) => setActiveTourSection(sectionId as TourSectionId)}
        language={language}
      />

      {/* Interactive Mobile-Game Style Spotlight Tour Guide */}
      <InteractiveTourGuide
        activeSection={activeTourSection}
        onClose={() => setActiveTourSection(null)}
        language={language}
      />

      {/* Access Code / License Activation Modal */}
      <LicenseModal
        isOpen={isLicenseModalOpen}
        onClose={() => setIsLicenseModalOpen(false)}
        language={language}
        licenseInfo={licenseInfo}
        onLicenseUpdated={(updated) => setLicenseInfo(updated)}
      />
    </div>
  );
};
