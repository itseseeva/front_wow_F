import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { X, ChevronLeft, ChevronRight, Check, Sparkles, Lightbulb } from 'lucide-react';
import { soundFx } from '../utils/audio';

export type TourSectionId = 'routes' | 'rotation' | 'schedule' | 'loot' | 'summary' | 'settings';

export interface TourStep {
  targetSelector: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  tipRu?: string;
  tipEn?: string;
  preferredPosition?: 'bottom' | 'top' | 'left' | 'right';
}

export const TOUR_STEPS: Record<TourSectionId, TourStep[]> = {
  routes: [
    {
      targetSelector: '[data-tour="routes-list"]',
      titleRu: '1. Первый запуск в зоне',
      titleEn: '1. First Run in a Zone',
      descRu:
        'При первом запуске в новой локации боту нужно 2–3 минуты на подготовку — в это время персонаж просто стоит на месте. В следующие разы в этой же зоне он стартует сразу.',
      descEn:
        'On the first run in a new zone, the bot needs 2–3 minutes to prepare while your character stands still. Every next run in that zone starts right away.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="routes-record"]',
      titleRu: '2. Свой маршрут',
      titleEn: '2. Custom Route',
      descRu:
        'Нажмите «Записать», пробегите удобный круг по локации и сохраните его. Бот будет фармить по вашему маршруту, двигаясь естественно и плавно.',
      descEn:
        'Click "Record", run a comfortable loop through the zone, and save it. The bot will farm along your route with natural, smooth movement.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="routes-autoroute"]',
      titleRu: '3. Автомаршрут',
      titleEn: '3. Auto Route',
      descRu:
        'Не хотите записывать круг вручную — просто запускайте бота. Он сам построит маршрут по точкам руды и травы рядом с вами и сохранит его для следующих запусков. Длину круга можно задать в Настройках.',
      descEn:
        'Don’t want to record a loop manually? Just start the bot. It will generate a route through nearby herb and ore spots and save it for next time. You can adjust the loop length in Settings.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="routes-list"]',
      titleRu: '4. Сбор по пути',
      titleEn: '4. Gathering Along the Way',
      descRu:
        'Во время пробежки бот сам сворачивает к ближайшей руде и траве, переключает поиск ресурсов и аккуратно обходит препятствия.',
      descEn:
        'While running, the bot automatically detours to nearby ore and herbs, switches resource tracking on its own, and smoothly navigates around obstacles.',
      tipRu: 'Запишите маршрут там, где сами любите фармить — так бот будет собирать именно ваши привычные споты.',
      tipEn: 'Record a route where you enjoy farming yourself so the bot covers your favorite spots.',
      preferredPosition: 'top',
    },
  ],

  rotation: [
    {
      targetSelector: '[data-tour="rotation-combat"]',
      titleRu: '1. Бой',
      titleEn: '1. Combat',
      descRu:
        'Основная цепочка боевых умений. Добавляйте клавиши кнопкой «+», перетаскивайте плитки мышкой для порядка и используйте «Сбросить», чтобы вернуть стандартный слот.',
      descEn:
        'Your main chain of offensive abilities. Add keys with "+", drag tiles to reorder them, and click "Reset" to restore the default slot.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="rotation-combat-multiplier"]',
      titleRu: '2. Мультипликатор нажатий (×1–×5)',
      titleEn: '2. Repeat Multiplier (×1–×5)',
      descRu:
        'В правом верхнем углу каждой плитки «Боя» есть значок ×1. Нажимайте на него, чтобы задать, сколько раз подряд прожать умение (от ×1 до ×5, затем снова ×1) — удобно для способностей без ГКД.',
      descEn:
        'Each Combat tile has a ×1 badge in the top-right corner. Click it to set how many times in a row to press the skill (cycles ×1 to ×5 and back to ×1) — handy for off-GCD abilities.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="rotation-combat-gcd"]',
      titleRu: '3. Общий откат (ГКД)',
      titleEn: '3. Global Cooldown (GCD)',
      descRu:
        'Все умения в «Бое» нажимаются по очереди. В поле «ГКД» в шапке укажите общий откат вашего персонажа (от 0.5 до 2.0 с): 1.5 с у большинства классов, 1.0 с у разбойника и кошки.',
      descEn:
        'All Combat skills are pressed sequentially. Use the "GCD" field in the header to set your character’s global cooldown (0.5–2.0s): 1.5s for most classes, 1.0s for Rogue and Cat Form.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="rotation-heals"]',
      titleRu: '4. Хил',
      titleEn: '4. Heal',
      descRu:
        'Добавьте клавиши лечащих умений. Когда лечиться, бот решает сам: в бою оценивает, успеет ли добить моба, а вне боя подлечивается при заметной просадке HP.',
      descEn:
        'Bind your healing spells. The bot decides when to heal on its own: in combat based on whether it can finish the mob, and out of combat when HP drops noticeably.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="rotation-mana"]',
      titleRu: '5. Мана',
      titleEn: '5. Mana',
      descRu:
        'Сюда добавляются умения, зелья и вода для восстановления маны. Скил жмётся раньше зелья, если доступен, а воду бот пьёт только вне боя.',
      descEn:
        'Add skills, potions, and water to restore mana. Skills are cast before potions when available, and water is only drunk out of combat.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="rotation-mana-editor"]',
      titleRu: '6. Настройка бинда маны',
      titleEn: '6. Mana Bind Editor',
      descRu:
        'Клик по плитке позволяет сразу переназначить клавишу, а в панели снизу задаётся порог «МП ниже, %» (1–100%) и вид: «Скил», «Зелье» или «Вода (вне боя)».',
      descEn:
        'Click a tile to rebind its key directly, and use the panel below to set the "MP below, %" threshold (1–100%) and type: "Skill", "Potion", or "Drink (OOC)".',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="rotation-flasks"]',
      titleRu: '7. Фласки',
      titleEn: '7. Flasks',
      descRu:
        'Укажите клавиши зелий лечения для экстренной помощи. В критический момент боя бот сам выпьет доступную фласку.',
      descEn:
        'Bind your healing potions for emergency survival. When health drops critically low in combat, the bot drinks an available flask automatically.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="rotation-buffs"]',
      titleRu: '8. Бафы на себя',
      titleEn: '8. Self Buffs',
      descRu:
        'Клавиши защитных и усиливающих бафов на персонажа. Бот поддерживает их автоматически и обновляет, когда эффект спадает.',
      descEn:
        'Keys for defensive and empowering self-buffs. The bot keeps them active automatically and refreshes them when they expire.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="rotation-debuffs"]',
      titleRu: '9. Дебафы',
      titleEn: '9. Debuffs',
      descRu:
        'Проклятия и ослабления цели. Вешаются в начале боя слева направо по порядку и накладываются снова, как только спали.',
      descEn:
        'Curses and target debuffs. Applied in order from left to right at combat start and refreshed whenever they expire.',
      preferredPosition: 'top',
    },
  ],

  schedule: [
    {
      targetSelector: '[data-tour="schedule-days"]',
      titleRu: '1. Дни недели',
      titleEn: '1. Days of the Week',
      descRu:
        'Выберите нужный день и задайте для него удобные часы. Выходные можно полностью выключить, а готовый день — быстро скопировать на остальные кнопкой «Скопировать день».',
      descEn:
        'Pick a day and set its active hours. Turn off days you want to skip, or use "Copy day" to apply one day’s setup to the rest of the week.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="schedule-styles"]',
      titleRu: '2. Стиль игры',
      titleEn: '2. Play Style',
      descRu:
        'Выберите готовый режим: «Осторожный» — короче сессии и длиннее паузы, «Обычный» — сбалансированный вариант, «Интенсивный» — больше фарма, или «Свой» для ручной настройки.',
      descEn:
        'Pick a preset: "Cautious" for shorter sessions and longer breaks, "Normal" for a balanced pace, "Intensive" for more farming, or "Custom" to tune it yourself.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="schedule-windows"]',
      titleRu: '3. Часы фарма',
      titleEn: '3. Active Hours',
      descRu:
        'Задайте до 4 временных окон в день — в том числе с переходом через полночь. Бот сам слегка сдвигает время старта и завершения, чтобы каждый день не выглядел под копирку.',
      descEn:
        'Add up to 4 time windows per day — including overnight hours. The bot slightly varies start and end times so every day feels natural.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="schedule-breaks"]',
      titleRu: '4. Перерывы и отдых',
      titleEn: '4. Breaks & Rest',
      descRu:
        'Между сессиями бот делает короткие и длинные перерывы и выходит в меню персонажей. В Настройках также можно включить шанс случайного выходного дня.',
      descEn:
        'Between sessions, the bot takes short and long breaks and logs out to the character screen. You can also enable a random day-off chance in Settings.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="schedule-finetune"]',
      titleRu: '5. Спокойное завершение',
      titleEn: '5. Clean Finish',
      descRu:
        'Когда время сессии подходит к концу, бот не бросает дело на полпути: спокойно заканчивает бой, дособирает ближайший ресурс и только потом уходит на перерыв.',
      descEn:
        'When a session wraps up, the bot never quits mid-action: it finishes the current fight, grabs the nearby node, and then takes its break.',
      tipRu: 'Делайте расписание немного разным по дням недели — так график выглядит как у живого игрока.',
      tipEn: 'Vary your hours slightly across the week so your schedule looks like a real player’s routine.',
      preferredPosition: 'top',
    },
  ],

  loot: [
    {
      targetSelector: '[data-tour="loot-gather-filter"]',
      titleRu: '1. Фильтр сбора ресурсов',
      titleEn: '1. Resource Gathering Filter',
      descRu:
        'Выберите, что собирать на маршруте: траву, руду или оба ресурса сразу. Можно отключить один из них, чтобы бот собирал только нужный ресурс.',
      descEn:
        'Choose what to gather along the route: herbs, ore, or both. Disable one so the bot focuses strictly on a single resource.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="loot-auto-toggle"]',
      titleRu: '2. Умный подбор с мобов',
      titleEn: '2. Smart Mob Filtering',
      descRu:
        'Включите автофильтр, чтобы бот сам отдавал приоритет руде, травам и самым дорогим предметам с мобов, а мелочь оставлял на месте.',
      descEn:
        'Turn on auto-filtering so the bot prioritizes ore, herbs, and the highest-value mob drops while leaving cheap clutter behind.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="loot-threshold-inputs"]',
      titleRu: '3. Минимальная цена',
      titleEn: '3. Minimum Price',
      descRu:
        'Задайте минимальную стоимость предмета: всё, что дешевле этой суммы, бот не будет подбирать, даже если в сумках много свободного места.',
      descEn:
        'Set a minimum item value: anything worth less than this amount will always be skipped, even when your bags have plenty of space.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="loot-now"]',
      titleRu: '4. Адаптация к зоне',
      titleEn: '4. Adapts to Your Spot',
      descRu:
        'Если вы перешли в новую локацию, фильтру не нужна ручная настройка — просто пофармите немного, и он сам подстроится под цены добычи в этом месте.',
      descEn:
        'When you move to a new zone, no manual tuning is needed — farm for a little while and the filter adjusts to the loot values of that spot.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="loot-memory"]',
      titleRu: '5. Память дропа',
      titleEn: '5. Drop Memory',
      descRu:
        'Здесь собирается список всех предметов, которые выпадали с мобов в ваших локациях, вместе с их ценами — удобно проверять, что реально приносит золото.',
      descEn:
        'Shows every item dropped by mobs in your farming spots along with its price — handy for seeing what actually makes gold.',
      tipRu: 'Если хотите собирать только самое дорогое, укажите свой минимальный порог цены — бот сразу перестанет брать дешёвый лут.',
      tipEn: 'If you only want high-value drops, set your own minimum price floor so cheap items are skipped immediately.',
      preferredPosition: 'top',
    },
  ],

  summary: [
    {
      targetSelector: '[data-tour="summary-live-cards"]',
      titleRu: '1. Текущая сессия',
      titleEn: '1. Current Session',
      descRu:
        'Верхние карточки показывают время работы, заработанную сумму и средний доход в час, а полоса расписания ниже — когда запланированы следующие перерывы.',
      descEn:
        'The top cards track uptime, total earnings, and gold per hour, while the schedule bar below shows upcoming sessions and breaks.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="summary-gold-rate"]',
      titleRu: '2. Оценка добычи',
      titleEn: '2. Loot Valuation',
      descRu:
        'Стоимость руды, трав и предметов рассчитывается по актуальным ценам аукциона вашего сервера. Если аукцион не выбран, используется обычная цена продажи торговцу.',
      descEn:
        'Ore, herbs, and drops are valued using current auction prices for your server. If no auction house is selected, standard vendor prices are used.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="summary-calendar"]',
      titleRu: '3. История по дням',
      titleEn: '3. Daily History',
      descRu:
        'В календаре слева можно открыть любой прошлый день и посмотреть, сколько времени шёл фарм, что было собрано и сколько золота это принесло.',
      descEn:
        'Use the calendar on the left to open any past day and review farm time, collected items, and total gold earned.',
      preferredPosition: 'right',
    },
    {
      targetSelector: '[data-tour="summary-heatmap"]',
      titleRu: '4. Карта добычи',
      titleEn: '4. Gathering Map',
      descRu:
        'На карте показано, где именно на маршруте собиралась руда и трава, а где были бои — так легко понять, какие участки круга самые прибыльные.',
      descEn:
        'The map shows where ore and herbs were gathered and where fights happened, making it easy to spot the most profitable parts of your loop.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="summary-sales-log"]',
      titleRu: '5. Журнал продаж',
      titleEn: '5. Sales Log',
      descRu:
        'Показывает предметы, проданные торговцу за день. Если что-то ценное ушло дёшево — нажмите «Больше не продавать», и бот добавит предмет в исключения.',
      descEn:
        'Lists items sold to vendors for the day. If something valuable was sold too cheap, click "Never sell" to exclude it going forward.',
      tipRu: 'Чтобы изменения в списке исключений и новые продажи сразу применились, сделайте /reload в игре.',
      tipEn: 'Run /reload in game to apply exclusion changes and refresh recent sales right away.',
      preferredPosition: 'bottom',
    },
  ],

  settings: [
    {
      targetSelector: '[data-tour="settings-schedule"]',
      titleRu: '1. Расписание фарма',
      titleEn: '1. Farm Schedule',
      descRu:
        'Здесь можно включить или выключить работу по расписанию и задать шанс случайного выходного. Само расписание по дням и часам настраивается в разделе «Расписание».',
      descEn:
        'Turn scheduled farming on or off and set a random day-off chance. Daily hours and windows are configured in the Schedule tab.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="settings-autoroute"]',
      titleRu: '2. Автомаршрут',
      titleEn: '2. Auto Route',
      descRu:
        'Задайте удобную длительность круга (30–120 минут) — бот будет ориентироваться на неё, когда строит маршрут сам.',
      descEn:
        'Choose a loop length (30–120 minutes) — the bot uses it whenever it builds a route for you.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="settings-auction"]',
      titleRu: '3. Цены аукциона',
      titleEn: '3. Auction Prices',
      descRu:
        'Выберите свой сервер или оставьте «Авто», чтобы в Итогах и фильтре лута показывались актуальные цены вашего аукциона.',
      descEn:
        'Select your realm or keep "Auto" so Summary and the loot filter use current prices from your auction house.',
      preferredPosition: 'bottom',
    },
    {
      targetSelector: '[data-tour="settings-keybinds"]',
      titleRu: '4. Клавиши игры',
      titleEn: '4. Game Keys',
      descRu:
        '«Взаимодействие с целью» и «Предыдущая цель» должны совпадать с настройками в игре. Для «Сброса цели» просто выберите любую свободную одиночную клавишу.',
      descEn:
        '"Interact With Target" and "Previous Target" must match your in-game bindings. For "Clear Target", simply pick any free single key.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="settings-pause"]',
      titleRu: '5. Пауза',
      titleEn: '5. Pause',
      descRu:
        'Нажмите клавишу «Пауза», если нужно на минуту взять управление на себя. Повторное нажатие сразу вернёт бота к работе.',
      descEn:
        'Press "Pause" whenever you want to take over for a moment. Press it again to let the bot resume right away.',
      preferredPosition: 'top',
    },
    {
      targetSelector: '[data-tour="settings-radar"]',
      titleRu: '6. Поиск трав и минералов',
      titleEn: '6. Tracking Herbs & Minerals',
      descRu:
        'Выберите свободные клавиши для поиска трав и руды (удобнее всего F9 и F10) — выносить их на панель в игре не нужно.',
      descEn:
        'Pick free keys for herb and mineral tracking (F9 and F10 work great) — no need to put them on your action bars.',
      tipRu: 'После смены клавиш в этом разделе введите /reload в чате игры, чтобы новые настройки сразу вступили в силу.',
      tipEn: 'After changing keybinds here, type /reload in game chat so the new settings take effect right away.',
      preferredPosition: 'top',
    },
  ],
};

const FALLBACK_SELECTORS: Record<string, string[]> = {
  '[data-tour="rotation-combat-multiplier"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-combat-editor"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-mana-editor"]': ['[data-tour="rotation-mana"]'],
  '[data-tour="rotation-heals"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-mana"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-flasks"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-buffs"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="rotation-debuffs"]': ['[data-tour="rotation-combat"]'],
  '[data-tour="loot-gather-filter"]': ['[data-tour="loot-card"]'],
  '[data-tour="loot-threshold-inputs"]': ['[data-tour="loot-auto-toggle"]', '[data-tour="loot-card"]'],
  '[data-tour="loot-auto-toggle"]': ['[data-tour="loot-card"]'],
  '[data-tour="loot-now"]': ['[data-tour="loot-card"]'],
  '[data-tour="loot-memory"]': ['[data-tour="loot-now"]', '[data-tour="loot-card"]'],
  '[data-tour="schedule-windows"]': ['[data-tour="schedule-day-config"]', '[data-tour="schedule-styles"]', '[data-tour="schedule-days"]'],
  '[data-tour="schedule-breaks"]': ['[data-tour="schedule-day-config"]', '[data-tour="schedule-styles"]', '[data-tour="schedule-days"]'],
  '[data-tour="schedule-finetune"]': ['[data-tour="schedule-day-config"]', '[data-tour="schedule-styles"]', '[data-tour="schedule-days"]'],
  '[data-tour="summary-heatmap"]': ['[data-tour="summary-live-cards"]', '[data-tour="summary-overview"]'],
  '[data-tour="summary-sales-log"]': ['[data-tour="summary-heatmap"]', '[data-tour="summary-overview"]'],
  '[data-tour="summary-gold-rate"]': ['[data-tour="summary-live-cards"]', '[data-tour="summary-overview"]'],
  '[data-tour="summary-live-cards"]': ['[data-tour="summary-overview"]'],
  '[data-tour="summary-calendar"]': ['[data-tour="summary-overview"]'],
  '[data-tour="settings-schedule"]': ['[data-tour="settings-tabs"]', '[data-tour="settings-autoroute"]', '[data-tour="settings-keybinds"]'],
  '[data-tour="settings-autoroute"]': ['[data-tour="settings-tabs"]', '[data-tour="settings-schedule"]', '[data-tour="settings-keybinds"]'],
  '[data-tour="settings-auction"]': ['[data-tour="settings-tabs"]', '[data-tour="settings-autoroute"]', '[data-tour="settings-schedule"]'],
  '[data-tour="settings-pause"]': ['[data-tour="settings-keybinds"]', '[data-tour="settings-tabs"]'],
  '[data-tour="settings-radar"]': ['[data-tour="settings-keybinds"]', '[data-tour="settings-tabs"]'],
  '[data-tour="settings-keybinds"]': ['[data-tour="settings-tabs"]', '[data-tour="settings-autoroute"]'],
  '[data-tour="routes-record"]': ['[data-tour="routes-list"]'],
  '[data-tour="routes-autoroute"]': ['[data-tour="routes-list"]'],
};

const SETTINGS_TOUR_TAB_MAP: Record<string, 'keybinds' | 'schedule' | 'autoroute' | 'auction'> = {
  '[data-tour="settings-schedule"]': 'schedule',
  '[data-tour="settings-autoroute"]': 'autoroute',
  '[data-tour="settings-auction"]': 'auction',
  '[data-tour="settings-keybinds"]': 'keybinds',
  '[data-tour="settings-pause"]': 'keybinds',
  '[data-tour="settings-radar"]': 'keybinds',
};

interface InteractiveTourGuideProps {
  activeSection: TourSectionId | null;
  onClose: () => void;
  language?: 'ru' | 'en';
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

type Side = 'top' | 'bottom' | 'left' | 'right';

const GAP = 18;
const MARGIN = 16;
const TARGET_BUFFER = 6;

const clamp = (val: number, min: number, max: number) =>
  Math.max(min, Math.min(max, val));

const getIntersectionArea = (
  a: { left: number; top: number; right: number; bottom: number },
  b: { left: number; top: number; right: number; bottom: number }
) => {
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return xOverlap * yOverlap;
};

const isVisibleElement = (el: Element | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

const resolveTargetElement = (selector: string): HTMLElement | null => {
  const primary = document.querySelector(selector);
  if (isVisibleElement(primary)) return primary;

  const fallbacks = FALLBACK_SELECTORS[selector] || [];
  for (const fb of fallbacks) {
    const el = document.querySelector(fb);
    if (isVisibleElement(el)) return el;
  }
  return null;
};

const findScrollContainer = (el: HTMLElement): HTMLElement | null => {
  let parent = el.parentElement;
  while (parent) {
    const style = window.getComputedStyle(parent);
    if (
      (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
      parent.scrollHeight > parent.clientHeight + 2
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
};

const OPPOSITE_SIDE: Record<Side, Side> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

const computeCardPlacement = (
  targetRect: TargetRect,
  cardWidth: number,
  cardHeight: number,
  vw: number,
  vh: number,
  preferred: Side
): { top: number; left: number; hasOverlap: boolean } => {
  const maxLeft = Math.max(MARGIN, vw - cardWidth - MARGIN);
  const maxTop = Math.max(MARGIN, vh - cardHeight - MARGIN);

  const bufferedTarget = {
    left: targetRect.left - TARGET_BUFFER,
    top: targetRect.top - TARGET_BUFFER,
    right: targetRect.right + TARGET_BUFFER,
    bottom: targetRect.bottom + TARGET_BUFFER,
  };

  const allSides: Side[] = ['bottom', 'top', 'right', 'left'];
  const orderedSides: Side[] = [
    preferred,
    OPPOSITE_SIDE[preferred],
    ...allSides.filter((s) => s !== preferred && s !== OPPOSITE_SIDE[preferred]),
  ];

  const makeSideCandidate = (side: Side) => {
    let rawTop = 0;
    let rawLeft = 0;
    if (side === 'bottom') {
      rawTop = targetRect.bottom + GAP;
      rawLeft = targetRect.left + (targetRect.width - cardWidth) / 2;
    } else if (side === 'top') {
      rawTop = targetRect.top - GAP - cardHeight;
      rawLeft = targetRect.left + (targetRect.width - cardWidth) / 2;
    } else if (side === 'right') {
      rawLeft = targetRect.right + GAP;
      rawTop = targetRect.top + (targetRect.height - cardHeight) / 2;
    } else {
      rawLeft = targetRect.left - GAP - cardWidth;
      rawTop = targetRect.top + (targetRect.height - cardHeight) / 2;
    }
    const left = clamp(rawLeft, MARGIN, maxLeft);
    const top = clamp(rawTop, MARGIN, maxTop);
    const rect = { left, top, right: left + cardWidth, bottom: top + cardHeight };
    const overlap = getIntersectionArea(rect, bufferedTarget);
    const exactOverlap = getIntersectionArea(rect, targetRect);
    return { left, top, overlap, exactOverlap };
  };

  let bestCandidate: { left: number; top: number; overlap: number; exactOverlap: number } | null = null;

  for (const side of orderedSides) {
    const cand = makeSideCandidate(side);
    if (cand.overlap === 0) {
      return { top: cand.top, left: cand.left, hasOverlap: false };
    }
    if (!bestCandidate || cand.overlap < bestCandidate.overlap) {
      bestCandidate = cand;
    }
  }

  // Fallback corners if target is very tall/wide and all 4 direct sides intersect
  const corners = [
    { left: maxLeft, top: maxTop },
    { left: maxLeft, top: MARGIN },
    { left: MARGIN, top: maxTop },
    { left: MARGIN, top: MARGIN },
  ];

  for (const corner of corners) {
    const rect = {
      left: corner.left,
      top: corner.top,
      right: corner.left + cardWidth,
      bottom: corner.top + cardHeight,
    };
    const overlap = getIntersectionArea(rect, bufferedTarget);
    const exactOverlap = getIntersectionArea(rect, targetRect);
    if (overlap === 0) {
      return { top: corner.top, left: corner.left, hasOverlap: false };
    }
    if (!bestCandidate || overlap < bestCandidate.overlap) {
      bestCandidate = { ...corner, overlap, exactOverlap };
    }
  }

  return {
    top: bestCandidate?.top ?? maxTop,
    left: bestCandidate?.left ?? maxLeft,
    hasOverlap: (bestCandidate?.exactOverlap ?? 0) > 0,
  };
};

export const InteractiveTourGuide: React.FC<InteractiveTourGuideProps> = ({
  activeSection,
  onClose,
  language = 'ru',
}) => {
  const isRu = language === 'ru';
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number }>({ width: 360, height: 240 });
  const [cardPosition, setCardPosition] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const [hasOverlap, setHasOverlap] = useState<boolean>(false);
  const [isPositioned, setIsPositioned] = useState<boolean>(false);
  const [hasEntered, setHasEntered] = useState<boolean>(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const observedTargetRef = useRef<HTMLElement | null>(null);

  // Reset step index and entrance state when activeSection changes
  useEffect(() => {
    setCurrentStepIndex(0);
    setIsPositioned(false);
    setHasEntered(false);

    if (!activeSection) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setHasEntered(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [activeSection]);

  const steps = activeSection ? TOUR_STEPS[activeSection] || [] : [];
  const currentStep = steps[currentStepIndex] || null;

  // Automatically switch SettingsView sub-tab so every Settings tour step is visible
  useEffect(() => {
    if (activeSection !== 'settings' || !currentStep) return;
    const targetTab = SETTINGS_TOUR_TAB_MAP[currentStep.targetSelector];
    if (targetTab) {
      window.dispatchEvent(
        new CustomEvent('wowbot:settings-tour-tab', { detail: { tab: targetTab } })
      );
    }
  }, [activeSection, currentStep, currentStepIndex]);

  // Automatically open/close ComboSequence inline editors during the Rotation tour
  useEffect(() => {
    if (activeSection !== 'rotation' || !currentStep) {
      window.dispatchEvent(
        new CustomEvent('wowbot:rotation-tour-step', { detail: { selector: null } })
      );
      return;
    }
    window.dispatchEvent(
      new CustomEvent('wowbot:rotation-tour-step', {
        detail: { selector: currentStep.targetSelector },
      })
    );
  }, [activeSection, currentStep, currentStepIndex]);

  useEffect(() => {
    return () => {
      window.dispatchEvent(
        new CustomEvent('wowbot:rotation-tour-step', { detail: { selector: null } })
      );
    };
  }, []);

  // Measure tooltip card dimensions accurately with ResizeObserver
  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    if (!cardEl || !activeSection || !currentStep) return;

    const measure = () => {
      const w = cardEl.offsetWidth;
      const h = cardEl.offsetHeight;
      if (w > 0 && h > 0) {
        setCardSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(cardEl);
    return () => ro.disconnect();
  }, [activeSection, currentStep, currentStepIndex, language]);

  // Measure target element position relative to viewport
  const updateTargetPosition = useCallback(() => {
    if (!currentStep) {
      setTargetRect(null);
      return;
    }

    const el = resolveTargetElement(currentStep.targetSelector);
    observedTargetRef.current = el;

    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 6;

    const left = Math.max(8, rect.left - pad);
    const top = Math.max(8, rect.top - pad);
    const right = Math.min(vw - 8, rect.right + pad);
    const bottom = Math.min(vh - 8, rect.bottom + pad);

    setTargetRect({
      top,
      left,
      right,
      bottom,
      width: Math.max(16, right - left),
      height: Math.max(16, bottom - top),
    });
  }, [currentStep]);

  // Smart scroll when step opens/changes so there is room for both target and card
  useEffect(() => {
    if (!activeSection || !currentStep) return;

    const performSmartScroll = () => {
      const el = resolveTargetElement(currentStep.targetSelector);
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const estimatedCardH = cardRef.current?.offsetHeight || cardSize.height || 260;
      const neededRoom = estimatedCardH + GAP + MARGIN + 8;
      const preferred = currentStep.preferredPosition || 'bottom';
      const scrollContainer = findScrollContainer(el);

      const hasRoomBelow = vh - rect.bottom >= neededRoom;
      const hasRoomAbove = rect.top >= neededRoom;
      const isComfortablyInView = rect.top >= 24 && rect.bottom <= vh - 24;

      if (isComfortablyInView && (hasRoomBelow || hasRoomAbove)) {
        return;
      }

      if (scrollContainer) {
        let desiredTop = rect.top;
        if (rect.height > vh - 120) {
          desiredTop = 32;
        } else if (preferred === 'bottom') {
          desiredTop = Math.max(32, vh - rect.height - neededRoom);
        } else if (preferred === 'top') {
          desiredTop = Math.min(vh - rect.height - 32, neededRoom);
        } else {
          desiredTop = Math.max(32, (vh - rect.height) / 2);
        }

        const delta = rect.top - desiredTop;
        if (Math.abs(delta) > 8) {
          scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
        }
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    };

    // Wait one frame and a short beat for newly switched tabs or auto-opened inline editors before scrolling
    const rafId = requestAnimationFrame(performSmartScroll);
    const scrollTimer = setTimeout(performSmartScroll, 70);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(scrollTimer);
    };
  }, [activeSection, currentStep, currentStepIndex]);

  // Track target position across animations, scroll, resize, and DOM mutations
  useEffect(() => {
    if (!activeSection || !currentStep) return;

    updateTargetPosition();

    // Re-measure through tab-switch CSS animations, auto-opened editors, and smooth scrolls
    const timers = [20, 80, 180, 360, 540].map((ms) => setTimeout(updateTargetPosition, ms));

    let ro: ResizeObserver | null = null;
    if (observedTargetRef.current) {
      ro = new ResizeObserver(updateTargetPosition);
      ro.observe(observedTargetRef.current);
    }

    window.addEventListener('resize', updateTargetPosition);
    window.addEventListener('scroll', updateTargetPosition, true);

    return () => {
      timers.forEach(clearTimeout);
      ro?.disconnect();
      window.removeEventListener('resize', updateTargetPosition);
      window.removeEventListener('scroll', updateTargetPosition, true);
    };
  }, [activeSection, currentStep, updateTargetPosition]);

  // Position the floating tooltip card without overlapping targetRect
  useLayoutEffect(() => {
    if (!activeSection || !currentStep) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardWidth = cardSize.width || Math.min(380, vw - 32);
    const cardHeight = cardSize.height || 240;

    if (!targetRect) {
      setCardPosition({
        top: Math.max(MARGIN, (vh - cardHeight) / 2),
        left: Math.max(MARGIN, (vw - cardWidth) / 2),
      });
      setHasOverlap(false);
      setIsPositioned(true);
      return;
    }

    const preferred = currentStep.preferredPosition || 'bottom';
    const placement = computeCardPlacement(targetRect, cardWidth, cardHeight, vw, vh, preferred);

    setCardPosition({ top: placement.top, left: placement.left });
    setHasOverlap(placement.hasOverlap);
    setIsPositioned(true);
  }, [activeSection, targetRect, currentStep, cardSize]);

  // Keyboard navigation: Escape closes, ArrowRight/Enter advances, ArrowLeft goes back
  useEffect(() => {
    if (!activeSection) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundFx.playClick();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (currentStepIndex < steps.length - 1) {
          soundFx.playClick();
          setCurrentStepIndex((prev) => prev + 1);
        } else {
          soundFx.playClick();
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentStepIndex > 0) {
          soundFx.playClick();
          setCurrentStepIndex((prev) => prev - 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSection, currentStepIndex, steps.length, onClose]);

  if (!activeSection || !currentStep) return null;

  const isLastStep = currentStepIndex >= steps.length - 1;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  // Calculate crisp rectangular clip-path cutout for the backdrop blur layer
  const blurClipPath = targetRect
    ? `polygon(evenodd, 0px 0px, ${vw}px 0px, ${vw}px ${vh}px, 0px ${vh}px, 0px 0px, ${
        targetRect.left + 2
      }px ${targetRect.top + 2}px, ${targetRect.left + 2}px ${targetRect.bottom - 2}px, ${
        targetRect.right - 2
      }px ${targetRect.bottom - 2}px, ${targetRect.right - 2}px ${targetRect.top + 2}px, ${
        targetRect.left + 2
      }px ${targetRect.top + 2}px)`
    : undefined;

  // Calculate 4-edge connecting pointer line between targetRect and card
  let lineStart = { x: 0, y: 0 };
  let lineEnd = { x: 0, y: 0 };
  const showPointerLine = Boolean(targetRect && isPositioned && !hasOverlap);

  if (targetRect && showPointerLine) {
    const cardRight = cardPosition.left + cardSize.width;
    const cardBottom = cardPosition.top + cardSize.height;
    const cardCenterX = cardPosition.left + cardSize.width / 2;
    const cardCenterY = cardPosition.top + cardSize.height / 2;

    if (cardPosition.top >= targetRect.bottom) {
      // Card is below target
      lineStart = {
        x: clamp(cardCenterX, targetRect.left + 14, targetRect.right - 14),
        y: targetRect.bottom,
      };
      lineEnd = { x: cardCenterX, y: cardPosition.top };
    } else if (cardBottom <= targetRect.top) {
      // Card is above target
      lineStart = {
        x: clamp(cardCenterX, targetRect.left + 14, targetRect.right - 14),
        y: targetRect.top,
      };
      lineEnd = { x: cardCenterX, y: cardBottom };
    } else if (cardPosition.left >= targetRect.right) {
      // Card is right of target
      lineStart = {
        x: targetRect.right,
        y: clamp(cardCenterY, targetRect.top + 14, targetRect.bottom - 14),
      };
      lineEnd = { x: cardPosition.left, y: cardCenterY };
    } else {
      // Card is left of target
      lineStart = {
        x: targetRect.left,
        y: clamp(cardCenterY, targetRect.top + 14, targetRect.bottom - 14),
      };
      lineEnd = { x: cardRight, y: cardCenterY };
    }
  }

  const isVisible = isPositioned && hasEntered;

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden select-none transition-opacity duration-300 ease-out ${
        hasEntered ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* 1. Backdrop Dim with Sharp Rectangular Cutout */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <mask id="tour-spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                ry={12}
                fill="black"
              />
            )}
          </mask>
        </defs>

        <rect
          width="100%"
          height="100%"
          fill="rgba(0, 0, 0, 0.65)"
          mask="url(#tour-spotlight-mask)"
        />
      </svg>

      {/* Backdrop blur layer (matches targetRect rectangle cleanly) */}
      <div
        className="absolute inset-0 backdrop-blur-sm pointer-events-none"
        style={blurClipPath ? { clipPath: blurClipPath, WebkitClipPath: blurClipPath } : undefined}
      />

      {/* Click outside to close */}
      <div
        className="absolute inset-0 z-10 cursor-pointer"
        onClick={() => {
          soundFx.playClick();
          onClose();
        }}
      />

      {/* 2. Sharp Target Highlight Frame (Stealth HUD Specular Border) */}
      {targetRect && (
        <div
          className={`absolute pointer-events-none z-20 rounded-xl transition-[top,left,width,height,opacity] duration-300 ease-out ${
            isVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            border: '1.5px solid rgba(255, 255, 255, 0.6)',
            boxShadow: '0 0 22px rgba(255, 255, 255, 0.2), inset 0 0 12px rgba(255, 255, 255, 0.06)',
          }}
        >
          <div
            className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)] animate-ping opacity-75"
          />
          <div
            className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]"
          />
        </div>
      )}

      {/* 3. Silver-White Connecting Pointer Line */}
      {showPointerLine && (
        <svg
          className={`absolute inset-0 w-full h-full pointer-events-none z-30 transition-opacity duration-300 ease-out ${
            isVisible ? 'opacity-100' : 'opacity-0'
          }`}
          xmlns="http://www.w3.org/2000/svg"
        >
          <line
            x1={lineStart.x}
            y1={lineStart.y}
            x2={lineEnd.x}
            y2={lineEnd.y}
            stroke="rgba(255, 255, 255, 0.25)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1={lineStart.x}
            y1={lineStart.y}
            x2={lineEnd.x}
            y2={lineEnd.y}
            stroke="rgba(255, 255, 255, 0.85)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          <circle cx={lineStart.x} cy={lineStart.y} r="3" fill="#ffffff" />
        </svg>
      )}

      {/* 4. Floating Glassmorphic Tooltip Card (Stealth HUD Aesthetic) */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className={`absolute z-40 w-[340px] sm:w-[380px] max-w-[92vw] rounded-2xl border border-white/15 bg-zinc-950/94 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] p-4 flex flex-col gap-2.5 text-zinc-100 transition-[top,left,opacity,transform] duration-300 ease-out ${
          isVisible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-[0.96] translate-y-1.5 pointer-events-none'
        }`}
        style={{
          top: cardPosition.top,
          left: cardPosition.left,
        }}
      >
        {/* Top 1px Specular Border Sheen */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent pointer-events-none" />

        {/* Card Header: Step Pill & Close Button */}
        <div className="flex items-center justify-between pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-zinc-300 border border-white/10">
              {isRu ? `ШАГ ${currentStepIndex + 1} ИЗ ${steps.length}` : `STEP ${currentStepIndex + 1} OF ${steps.length}`}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]" />
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={isRu ? 'Закрыть обучение (Esc)' : 'Close tour (Esc)'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title & Description */}
        <div className="flex flex-col gap-1.5">
          <h3 className="font-mono font-bold text-sm text-white tracking-wide flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
            <span>{isRu ? currentStep.titleRu : currentStep.titleEn}</span>
          </h3>
          <p className="font-sans text-xs text-zinc-300 leading-relaxed">
            {isRu ? currentStep.descRu : currentStep.descEn}
          </p>
          {currentStep.tipRu && (
            <div className="p-2.5 rounded-xl bg-white/[0.05] border border-white/15 flex items-start gap-2 text-zinc-300 text-[11px] leading-relaxed mt-0.5">
              <Lightbulb className="w-3.5 h-3.5 text-white shrink-0 mt-0.5" />
              <div>
                <span className="font-mono font-semibold text-white">{isRu ? 'Совет: ' : 'Tip: '}</span>
                <span>{isRu ? currentStep.tipRu : currentStep.tipEn}</span>
              </div>
            </div>
          )}
        </div>

        {/* Card Footer: Back / Next Navigation */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10 mt-0.5">
          <button
            type="button"
            disabled={currentStepIndex === 0}
            onClick={() => {
              soundFx.playClick();
              setCurrentStepIndex((prev) => Math.max(0, prev - 1));
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-zinc-400 hover:text-white disabled:opacity-20 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>{isRu ? 'Назад' : 'Back'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              if (isLastStep) {
                onClose();
              } else {
                setCurrentStepIndex((prev) => prev + 1);
              }
            }}
            className="h-8 px-4 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 font-mono font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-all shadow-[0_0_12px_rgba(255,255,255,0.2)]"
          >
            <span>{isLastStep ? (isRu ? 'Понятно' : 'Got it') : isRu ? 'Далее' : 'Next'}</span>
            {isLastStep ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
