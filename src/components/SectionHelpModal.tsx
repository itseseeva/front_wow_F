import React, { useEffect } from 'react';
import {
  X,
  Route,
  Crosshair,
  CalendarClock,
  BarChart3,
  SlidersHorizontal,
  Compass,
  Sparkles,
  Shield,
  Clock,
  Coins,
  Layers,
  CheckCircle2,
  Lightbulb,
  Zap,
} from 'lucide-react';
import { SpecularButton } from './ui/Specular';
import { soundFx } from '../utils/audio';

export type HelpSectionId = 'routes' | 'rotation' | 'schedule' | 'loot' | 'summary' | 'settings';

interface SectionHelpModalProps {
  isOpen: boolean;
  sectionId: HelpSectionId | null;
  onClose: () => void;
  onStartTour?: (sectionId: HelpSectionId) => void;
  language?: 'ru' | 'en';
}

interface SectionHelpData {
  titleRu: string;
  titleEn: string;
  badgeRu: string;
  badgeEn: string;
  icon: React.ComponentType<{ className?: string }>;
  introRu: string;
  introEn?: string;
  steps: {
    titleRu: string;
    titleEn: string;
    descRu: string;
    descEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
  tipRu: string;
  tipEn: string;
}

const SECTION_HELP_CONTENT: Record<HelpSectionId, SectionHelpData> = {
  routes: {
    titleRu: 'Маршруты',
    titleEn: 'Routes',
    badgeRu: 'Свой круг • Автомаршрут • Сбор',
    badgeEn: 'Custom Loop • Auto Route • Gathering',
    icon: Route,
    introRu:
      'Выберите готовый маршрут, запишите свой круг или просто нажмите «Старт» — бот сам проложит путь для сбора руды и травы в текущей локации.',
    introEn:
      'Pick an existing route, record your own loop, or just press Start — the bot will build a gathering path for your current zone automatically.',
    steps: [
      {
        titleRu: '1. Первый запуск в зоне',
        titleEn: '1. First Run in a Zone',
        descRu:
          'При первом запуске в новой локации боту нужно 2–3 минуты на подготовку — в это время персонаж просто стоит на месте. В следующие разы в этой же зоне он стартует сразу.',
        descEn:
          'On the first run in a new zone, the bot needs 2–3 minutes to prepare while your character stands still. Every next run in that zone starts right away.',
        icon: Compass,
      },
      {
        titleRu: '2. Свой маршрут',
        titleEn: '2. Custom Route',
        descRu:
          'Нажмите «Записать», пробегите удобный круг по локации и сохраните его. Бот будет фармить по вашему маршруту, двигаясь естественно и плавно.',
        descEn:
          'Click "Record", run a comfortable loop through the zone, and save it. The bot will farm along your route with natural, smooth movement.',
        icon: Route,
      },
      {
        titleRu: '3. Автомаршрут',
        titleEn: '3. Auto Route',
        descRu:
          'Не хотите записывать круг вручную — просто запускайте бота. Он сам построит маршрут по точкам руды и травы рядом с вами и сохранит его для следующих запусков. Длину круга можно задать в Настройках.',
        descEn:
          'Don’t want to record a loop manually? Just start the bot. It will generate a route through nearby herb and ore spots and save it for next time. You can adjust the loop length in Settings.',
        icon: Sparkles,
      },
      {
        titleRu: '4. Сбор по пути',
        titleEn: '4. Gathering Along the Way',
        descRu:
          'Во время пробежки бот сам сворачивает к ближайшей руде и траве, переключает поиск ресурсов и аккуратно обходит препятствия.',
        descEn:
          'While running, the bot automatically detours to nearby ore and herbs, switches resource tracking on its own, and smoothly navigates around obstacles.',
        icon: Layers,
      },
    ],
    tipRu: 'Запишите маршрут там, где сами любите фармить — так бот будет собирать именно ваши привычные споты.',
    tipEn: 'Record a route where you enjoy farming yourself so the bot covers your favorite spots.',
  },

  rotation: {
    titleRu: 'Боевая ротация и бинды',
    titleEn: 'Combat Rotation & Binds',
    badgeRu: 'Бой • Хил • Мана • Фласки • Бафы • Дебафы',
    badgeEn: 'Combat • Heal • Mana • Flasks • Buffs • Debuffs',
    icon: Crosshair,
    introRu:
      'Настройте клавиши для всех шести разделов: бой, хил, мана, фласки, бафы на себя и дебафы. Время каста и откаты бот узнаёт сам из игры (слоты 1–12 основной панели).',
    introEn:
      'Configure keys across all six sections: combat, heal, mana, flasks, self buffs, and debuffs. The bot reads cast times and cooldowns directly from the game (action bar slots 1–12).',
    steps: [
      {
        titleRu: '1. Бой и ГКД',
        titleEn: '1. Combat & GCD',
        descRu:
          'Добавляйте боевые умения кнопкой «+» и перетаскивайте плитки для порядка — все умения идут по очереди. Клик по плитке включает мигание для быстрой смены клавиши, а в шапке справа задаётся ГКД (1.5 с у большинства классов, 1.0 с у разбойника и кошки).',
        descEn:
          'Add combat skills with "+" and drag tiles to reorder — all abilities run sequentially. Clicking a tile blinks it to rebind the key, and the GCD field in the top-right sets your global cooldown (1.5s for most classes, 1.0s for Rogue and Cat Form).',
        icon: Zap,
      },
      {
        titleRu: '2. Мультипликатор нажатий (×1–×5)',
        titleEn: '2. Repeat Multiplier (×1–×5)',
        descRu:
          'В правом верхнем углу каждой плитки «Боя» отображается ×1. Клик по значку переключает количество нажатий подряд от ×1 до ×5 и сбрасывает обратно на ×1 — полезно для умений без ГКД.',
        descEn:
          'Each Combat tile shows a ×1 badge in the top-right corner. Clicking it cycles consecutive presses from ×1 up to ×5 and back to ×1 — useful for off-GCD abilities.',
        icon: Sparkles,
      },
      {
        titleRu: '3. Хил',
        titleEn: '3. Heal',
        descRu:
          'Укажите клавиши лечащих умений. Когда лечиться, бот решает сам: в бою оценивает, успеет ли добить моба, а вне боя подлечивается при заметной просадке HP.',
        descEn:
          'Bind your healing spells. The bot decides when to heal on its own: in combat based on finishing the mob, and out of combat when HP drops noticeably.',
        icon: Shield,
      },
      {
        titleRu: '4. Мана',
        titleEn: '4. Mana',
        descRu:
          'Добавьте скилы, зелья или воду, укажите порог «МП ниже, %» и вид бинда. Скил жмётся раньше зелья, если доступен, а воду бот пьёт только вне боя.',
        descEn:
          'Add skills, potions, or water with an "MP below, %" threshold and bind type. Skills cast before potions when ready, and water is used out of combat.',
        icon: Sparkles,
      },
      {
        titleRu: '5. Фласки',
        titleEn: '5. Flasks',
        descRu:
          'Добавьте клавиши зелий лечения — бот сам использует доступную фласку в опасный момент боя.',
        descEn:
          'Bind your healing potions so the bot automatically uses an available flask in emergencies.',
        icon: Crosshair,
      },
      {
        titleRu: '6. Бафы на себя',
        titleEn: '6. Self Buffs',
        descRu:
          'Укажите клавиши защитных и усиливающих бафов — бот поддерживает их и обновляет, когда эффект заканчивается.',
        descEn:
          'Bind your defensive and empowering self-buffs so the bot keeps them active and refreshes them when they expire.',
        icon: Layers,
      },
      {
        titleRu: '7. Дебафы',
        titleEn: '7. Debuffs',
        descRu:
          'Вешаются в начале боя слева направо по порядку и обновляются снова, как только спали с цели.',
        descEn:
          'Applied in order from left to right at combat start and refreshed as soon as they wear off.',
        icon: Clock,
      },
    ],
    tipRu: 'Клик по любой плитке сразу включает ввод новой клавиши (Esc — отмена), а «Сбросить» очищает только выбранный раздел.',
    tipEn: 'Click any tile to immediately capture a new key (Esc to cancel), and use "Reset" to clear only that section.',
  },

  schedule: {
    titleRu: 'Расписание',
    titleEn: 'Schedule',
    badgeRu: 'Дни недели • Окна • Перерывы',
    badgeEn: 'Days • Windows • Breaks',
    icon: CalendarClock,
    introRu:
      'Настройте, в какие дни и часы бот может фармить. Он сам разобьёт день на сессии и сделает перерывы, чтобы игра выглядела естественно.',
    introEn:
      'Choose which days and hours the bot is allowed to farm. It splits the day into sessions with natural breaks automatically.',
    steps: [
      {
        titleRu: '1. Дни недели',
        titleEn: '1. Days of the Week',
        descRu:
          'Выберите нужный день и задайте для него удобные часы. Выходные можно полностью выключить, а готовый день — быстро скопировать на остальные кнопкой «Скопировать день».',
        descEn:
          'Pick a day and set its active hours. Turn off days you want to skip, or use "Copy day" to apply one day’s setup to the rest of the week.',
        icon: CalendarClock,
      },
      {
        titleRu: '2. Стиль игры',
        titleEn: '2. Play Style',
        descRu:
          'Выберите готовый режим: «Осторожный» — короче сессии и длиннее паузы, «Обычный» — сбалансированный вариант, «Интенсивный» — больше фарма, или «Свой» для ручной настройки.',
        descEn:
          'Pick a preset: "Cautious" for shorter sessions and longer breaks, "Normal" for a balanced pace, "Intensive" for more farming, or "Custom" to tune it yourself.',
        icon: Sparkles,
      },
      {
        titleRu: '3. Часы фарма',
        titleEn: '3. Active Hours',
        descRu:
          'Задайте до 4 временных окон в день — в том числе с переходом через полночь. Бот сам слегка сдвигает время старта и завершения, чтобы каждый день не выглядел под копирку.',
        descEn:
          'Add up to 4 time windows per day — including overnight hours. The bot slightly varies start and end times so every day feels natural.',
        icon: Clock,
      },
      {
        titleRu: '4. Перерывы и отдых',
        titleEn: '4. Breaks & Rest',
        descRu:
          'Между сессиями бот делает короткие и длинные перерывы и выходит в меню персонажей. В Настройках также можно включить шанс случайного выходного дня.',
        descEn:
          'Between sessions, the bot takes short and long breaks and logs out to the character screen. You can also enable a random day-off chance in Settings.',
        icon: Clock,
      },
      {
        titleRu: '5. Спокойное завершение',
        titleEn: '5. Clean Finish',
        descRu:
          'Когда время сессии подходит к концу, бот не бросает дело на полпути: спокойно заканчивает бой, дособирает ближайший ресурс и только потом уходит на перерыв.',
        descEn:
          'When a session wraps up, the bot never quits mid-action: it finishes the current fight, grabs the nearby node, and then takes its break.',
        icon: Shield,
      },
    ],
    tipRu: 'Делайте расписание немного разным по дням недели — так график выглядит как у живого игрока.',
    tipEn: 'Vary your hours slightly across the week so your schedule looks like a real player’s routine.',
  },

  loot: {
    titleRu: 'Фильтр лута',
    titleEn: 'Loot Filter',
    badgeRu: 'Трава и руда • Ценная добыча • Память дропа',
    badgeEn: 'Herbs & Ore • Valuable Drops • Drop Memory',
    icon: Coins,
    introRu:
      'Выберите, какие ресурсы собирать на маршруте (траву, руду или оба), и настройте подбор предметов с мобов, чтобы сумки не забивались дешёвым хламом.',
    introEn:
      'Choose which resources to gather along the route (herbs, ore, or both) and control mob loot filtering so your bags stay free of cheap clutter.',
    steps: [
      {
        titleRu: '1. Фильтр сбора ресурсов',
        titleEn: '1. Resource Gathering Filter',
        descRu:
          'Включайте или отключайте сбор травы и руды по отдельности — можно оставить только один ресурс, чтобы бот не отвлекался на лишнее.',
        descEn:
          'Toggle herbs and ore independently — leave just one active so the bot focuses strictly on a single resource.',
        icon: Layers,
      },
      {
        titleRu: '2. Умный подбор',
        titleEn: '2. Smart Filtering',
        descRu:
          'Включите автофильтр, чтобы бот сам отдавал приоритет руде, травам и самым дорогим предметам с мобов, а мелочь оставлял на месте.',
        descEn:
          'Turn on auto-filtering so the bot prioritizes ore, herbs, and the highest-value mob drops while leaving cheap clutter behind.',
        icon: Sparkles,
      },
      {
        titleRu: '3. Минимальная цена',
        titleEn: '3. Minimum Price',
        descRu:
          'Задайте минимальную стоимость предмета: всё, что дешевле этой суммы, бот не будет подбирать, даже если в сумках много свободного места.',
        descEn:
          'Set a minimum item value: anything worth less than this amount will always be skipped, even when your bags have plenty of space.',
        icon: Coins,
      },
      {
        titleRu: '4. Память дропа',
        titleEn: '4. Drop Memory',
        descRu:
          'Здесь собирается список всех предметов, которые выпадали с мобов в ваших локациях, вместе с их ценами — удобно проверять, что реально приносит золото.',
        descEn:
          'Shows every item dropped by mobs in your farming spots along with its price — handy for seeing what actually makes gold.',
        icon: Shield,
      },
    ],
    tipRu: 'Если хотите собирать только самое дорогое, укажите свой минимальный порог цены — бот сразу перестанет брать дешёвый лут.',
    tipEn: 'If you only want high-value drops, set your own minimum price floor so cheap items are skipped immediately.',
  },

  summary: {
    titleRu: 'Итоги и заработок',
    titleEn: 'Summary & Earnings',
    badgeRu: 'Доход • История по дням • Карта',
    badgeEn: 'Earnings • Daily History • Map',
    icon: BarChart3,
    introRu:
      'Здесь собрана вся статистика фарма: текущий прогресс, заработок за день по ценам аукциона, история прошлых запусков и карта добычи.',
    introEn:
      'All your farming stats in one place: live session progress, daily earnings based on auction prices, past history, and your gathering map.',
    steps: [
      {
        titleRu: '1. Текущая сессия',
        titleEn: '1. Current Session',
        descRu:
          'Верхние карточки показывают время работы, заработанную сумму и средний доход в час, а полоса расписания ниже — когда запланированы следующие перерывы.',
        descEn:
          'The top cards track uptime, total earnings, and gold per hour, while the schedule bar below shows upcoming sessions and breaks.',
        icon: Clock,
      },
      {
        titleRu: '2. Оценка добычи',
        titleEn: '2. Loot Valuation',
        descRu:
          'Стоимость руды, трав и предметов рассчитывается по актуальным ценам аукциона вашего сервера. Если аукцион не выбран, используется обычная цена продажи торговцу.',
        descEn:
          'Ore, herbs, and drops are valued using current auction prices for your server. If no auction house is selected, standard vendor prices are used.',
        icon: Coins,
      },
      {
        titleRu: '3. История по дням',
        titleEn: '3. Daily History',
        descRu:
          'В календаре слева можно открыть любой прошлый день и посмотреть, сколько времени шёл фарм, что было собрано и сколько золота это принесло.',
        descEn:
          'Use the calendar on the left to open any past day and review farm time, collected items, and total gold earned.',
        icon: CalendarClock,
      },
      {
        titleRu: '4. Карта добычи',
        titleEn: '4. Gathering Map',
        descRu:
          'На карте показано, где именно на маршруте собиралась руда и трава, а где были бои — так легко понять, какие участки круга самые прибыльные.',
        descEn:
          'The map shows where ore and herbs were gathered and where fights happened, making it easy to spot the most profitable parts of your loop.',
        icon: Compass,
      },
    ],
    tipRu: 'Если рядом с предметами написано «нет цен», откройте Настройки → Аукцион и проверьте выбор сервера.',
    tipEn: 'If items show "no prices", open Settings → Auction and check your selected server.',
  },

  settings: {
    titleRu: 'Настройки и клавиши',
    titleEn: 'Settings & Keybinds',
    badgeRu: 'Клавиши • Расписание • Автомаршрут • Аукцион',
    badgeEn: 'Keybinds • Schedule • Auto Route • Auction',
    icon: SlidersHorizontal,
    introRu:
      'Настройте горячие клавиши, расписание, длину автомаршрута и ваш сервер аукциона. Всё сохраняется автоматически.',
    introEn:
      'Configure hotkeys, schedule options, auto-route length, and your auction server. Everything saves automatically.',
    steps: [
      {
        titleRu: '1. Расписание фарма',
        titleEn: '1. Farm Schedule',
        descRu:
          'Здесь можно включить или выключить работу по расписанию и задать шанс случайного выходного. Само расписание по дням и часам настраивается в разделе «Расписание».',
        descEn:
          'Turn scheduled farming on or off and set a random day-off chance. Daily hours and windows are configured in the Schedule tab.',
        icon: Clock,
      },
      {
        titleRu: '2. Автомаршрут и аукцион',
        titleEn: '2. Auto Route & Auction',
        descRu:
          'Выберите желаемую длительность автомаршрута (30–120 мин) и укажите свой сервер в блоке «Аукцион» — или оставьте «Авто», чтобы цены подтягивались сами.',
        descEn:
          'Choose your preferred auto-route length (30–120 min) and pick your realm under Auction — or leave it on "Auto" to track prices automatically.',
        icon: Coins,
      },
      {
        titleRu: '3. Клавиши игры',
        titleEn: '3. Game Keys',
        descRu:
          'Назначьте в настройках игры те же клавиши для «Взаимодействия с целью» и «Предыдущей цели», что указаны здесь. Для «Сброса цели» и поиска ресурсов просто выберите удобные свободные клавиши.',
        descEn:
          'Bind "Interact With Target" and "Previous Target" in your game settings to match the keys shown here. For "Clear Target" and resource tracking, simply pick convenient free keys.',
        icon: Sparkles,
      },
      {
        titleRu: '4. Управление ботом',
        titleEn: '4. Bot Controls',
        descRu:
          '«Старт / Стоп» запускает и останавливает бота, а «Пауза» временно отдаёт управление вам — нажали ещё раз, и бот продолжает с того же места.',
        descEn:
          '"Start / Stop" starts or stops the bot, while "Pause" hands control back to you temporarily — press it again to continue right where you left off.',
        icon: Layers,
      },
    ],
    tipRu: 'После смены клавиш в этом разделе введите /reload в чате игры, чтобы новые настройки сразу вступили в силу.',
    tipEn: 'After changing keybinds here, type /reload in game chat so the new settings take effect right away.',
  },
};

export const SectionHelpModal: React.FC<SectionHelpModalProps> = ({
  isOpen,
  sectionId,
  onClose,
  onStartTour,
  language = 'ru',
}) => {
  const isRu = language === 'ru';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundFx.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !sectionId) return null;

  const content = SECTION_HELP_CONTENT[sectionId];
  if (!content) return null;

  const MainIcon = content.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-md animate-fadeIn select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFx.playClick();
          onClose();
        }
      }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-black/15 dark:border-white/15 bg-zinc-900/90 dark:bg-[#09090b]/92 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-zinc-100 overflow-hidden animate-assemble"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Specular top glow line */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-start justify-between p-4 sm:p-5 pb-3 border-b border-black/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 dark:bg-white/[0.06] border border-black/10 dark:border-white/10 flex items-center justify-center shrink-0 shadow-sm">
              <MainIcon className="w-5 h-5 text-zinc-950 dark:text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-mono font-bold text-zinc-950 dark:text-white">
                  {isRu ? content.titleRu : content.titleEn}
                </h2>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-zinc-950/10 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 border border-black/10 dark:border-white/10">
                  {isRu ? 'КАК ЭТО РАБОТАЕТ' : 'HOW IT WORKS'}
                </span>
              </div>
              <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                {isRu ? content.badgeRu : content.badgeEn}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={isRu ? 'Закрыть (Esc)' : 'Close (Esc)'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs font-sans">
          {/* Intro description */}
          <div className="p-3.5 rounded-xl bg-black/20 dark:bg-white/[0.03] border border-black/10 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-300 leading-relaxed font-mono text-[11px] sm:text-xs">
            <p>{isRu ? content.introRu : content.introEn}</p>
          </div>

          {/* Detailed step cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {content.steps.map((step, idx) => {
              const StepIcon = step.icon;
              return (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-black/20 dark:bg-white/[0.03] border border-black/10 dark:border-white/[0.08] hover:border-black/20 dark:hover:border-white/20 transition-all flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-black/40 dark:bg-white/[0.08] border border-black/10 dark:border-white/10 flex items-center justify-center shrink-0">
                      <StepIcon className="w-3 h-3 text-zinc-900 dark:text-zinc-200" />
                    </span>
                    <h3 className="font-mono font-bold text-xs text-zinc-950 dark:text-white">
                      {isRu ? step.titleRu : step.titleEn}
                    </h3>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {isRu ? step.descRu : step.descEn}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Pro Tip Box */}
          <div className="p-3.5 rounded-xl bg-black/30 dark:bg-white/[0.05] border border-black/15 dark:border-white/15 flex items-start gap-2.5 text-zinc-700 dark:text-zinc-300">
            <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-zinc-950 dark:text-white" />
            <div className="text-[11px] leading-relaxed">
              <strong className="font-mono font-semibold block text-zinc-950 dark:text-white mb-0.5">
                {isRu ? 'Полезный совет:' : 'Pro Tip:'}
              </strong>
              <span>{isRu ? content.tipRu : content.tipEn}</span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-3 bg-black/10 dark:bg-white/[0.02] shrink-0">
          <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline">
            {isRu ? 'Нажмите Esc или кликните снаружи для закрытия' : 'Press Esc or click outside to dismiss'}
          </span>

          <div className="flex items-center gap-2 ml-auto">
            {onStartTour && (
              <SpecularButton
                onClick={() => {
                  soundFx.playClick();
                  onClose();
                  onStartTour(sectionId);
                }}
                className="h-8 px-3 rounded-lg text-xs font-mono font-medium cursor-pointer border border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 bg-black/5 dark:bg-white/5 text-zinc-800 dark:text-zinc-200 hover:bg-black/10 dark:hover:bg-white/10 transition-all shadow-none"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1 text-zinc-950 dark:text-white" />
                <span>{isRu ? 'Интерактивный тур' : 'Interactive Tour'}</span>
              </SpecularButton>
            )}

            <SpecularButton
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="h-8 px-4 rounded-lg text-xs font-mono font-semibold cursor-pointer border border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/40 bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              <span>{isRu ? 'Понятно' : 'Got it'}</span>
            </SpecularButton>
          </div>
        </div>
      </div>
    </div>
  );
};
