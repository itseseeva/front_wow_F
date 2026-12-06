import React, { useEffect, useRef, useState } from 'react';
import { Terminal, ArrowDown } from 'lucide-react';
import { BotLogEntry, BotLogLevel } from '../types';
import { soundFx } from '../utils/audio';

interface BotTerminalLogProps {
  logs: BotLogEntry[];
  isBotRunning: boolean;
  isBotPaused?: boolean;
  language: 'ru' | 'en';
  onClear?: () => void;
}

function formatLogTime(entry: BotLogEntry): string {
  if (entry.time && entry.time.trim()) return entry.time.trim();
  const d = entry.ts ? new Date(entry.ts) : new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function getLevelStyles(level?: BotLogLevel): { tag: string; message: string; chevron: string } {
  switch (level) {
    case 'loot':
      return {
        tag: 'text-amber-600/90 dark:text-amber-300/80',
        message: 'text-amber-700 dark:text-amber-200/95',
        chevron: 'text-amber-500/70 dark:text-amber-400/60',
      };
    case 'combat':
      return {
        tag: 'text-zinc-700 dark:text-zinc-300',
        message: 'text-zinc-950 dark:text-zinc-100',
        chevron: 'text-zinc-500 dark:text-zinc-400',
      };
    case 'action':
      return {
        tag: 'text-zinc-600 dark:text-zinc-400',
        message: 'text-zinc-800 dark:text-zinc-200',
        chevron: 'text-zinc-500 dark:text-zinc-500',
      };
    case 'warn':
      return {
        tag: 'text-amber-600 dark:text-amber-400',
        message: 'text-amber-600 dark:text-amber-300',
        chevron: 'text-amber-500 dark:text-amber-400',
      };
    case 'error':
      return {
        tag: 'text-red-600 dark:text-red-400',
        message: 'text-red-600 dark:text-red-300',
        chevron: 'text-red-500 dark:text-red-400',
      };
    case 'info':
    default:
      return {
        tag: 'text-zinc-500 dark:text-zinc-500',
        message: 'text-zinc-600 dark:text-zinc-400',
        chevron: 'text-zinc-400 dark:text-zinc-600',
      };
  }
}

export const BotTerminalLog: React.FC<BotTerminalLogProps> = ({
  logs,
  isBotRunning,
  isBotPaused = false,
  language,
  onClear,
}) => {
  const isRu = language === 'ru';
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [autoFollow, setAutoFollow] = useState(true);

  // Keep pinned to latest line when autoFollow is active
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !autoFollow) return;
    el.scrollTop = el.scrollHeight;
  }, [logs, autoFollow]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoFollow(distanceToBottom < 20);
  };

  const scrollToLatest = () => {
    const el = scrollRef.current;
    if (!el) return;
    soundFx.playClick();
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setAutoFollow(true);
  };

  return (
    <div className="flex flex-col gap-2.5 pt-4 border-t border-black/5 dark:border-white/5 font-mono bg-transparent">
      {/* Minimal frameless header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" strokeWidth={1.75} />
          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {isRu ? 'Лог работы' : 'Live Log'}
          </span>
          {isBotRunning && (
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isBotPaused ? 'bg-amber-400' : 'bg-zinc-950 dark:bg-white animate-pulse'
              }`}
            />
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[10px]">
          {!autoFollow && logs.length > 0 && (
            <button
              type="button"
              onClick={scrollToLatest}
              className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowDown className="w-3 h-3" />
              <span>{isRu ? 'вниз' : 'latest'}</span>
            </button>
          )}
          {logs.length > 0 && (
            <span className="text-zinc-500 tabular-nums">
              {logs.length} {isRu ? 'стр.' : 'lines'}
            </span>
          )}
          {logs.length > 0 && onClear && (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                onClear();
              }}
              className="text-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              {isRu ? 'очистить' : 'clear'}
            </button>
          )}
        </div>
      </div>

      {/* Transparent borderless terminal stream with invisible scrollbar */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onWheel={(e) => {
          const el = e.currentTarget;
          if (el.scrollHeight > el.clientHeight) {
            e.stopPropagation();
          }
        }}
        className="max-h-[210px] overflow-y-auto overscroll-y-contain no-scrollbar bg-transparent flex flex-col gap-0.5 pr-1 select-text"
      >
        {logs.length === 0 ? (
          <div className="flex items-center gap-2 py-1 text-[11px] text-zinc-500 dark:text-zinc-500">
            <span className="text-zinc-400 dark:text-zinc-600 select-none">›</span>
            <span>
              {isBotPaused
                ? isRu
                  ? 'Сессия на паузе…'
                  : 'Session paused…'
                : isRu
                ? 'Ожидание событий бота…'
                : 'Waiting for bot events…'}
            </span>
            {isBotRunning && !isBotPaused && (
              <span className="inline-block w-1.5 h-3 bg-zinc-400 dark:bg-zinc-500 animate-pulse" />
            )}
          </div>
        ) : (
          <>
            {logs.map((entry, idx) => {
              const styles = getLevelStyles(entry.level);
              const timeStr = formatLogTime(entry);
              return (
                <div
                  key={entry.id || `${entry.ts || idx}-${idx}`}
                  className="flex items-baseline gap-2 py-[1.5px] text-[11px] leading-[1.45] tracking-[-0.01em]"
                >
                  <span className="text-[10px] text-zinc-400 dark:text-zinc-600 tabular-nums shrink-0 select-none">
                    {timeStr}
                  </span>
                  <span className={`${styles.chevron} shrink-0 select-none`}>›</span>
                  {entry.tag && (
                    <span
                      className={`text-[10px] uppercase tracking-wider shrink-0 ${styles.tag}`}
                    >
                      [{entry.tag}]
                    </span>
                  )}
                  <span className={`${styles.message} break-words min-w-0`}>
                    {entry.message}
                  </span>
                </div>
              );
            })}
            {isBotRunning && !isBotPaused && (
              <div className="flex items-center gap-2 pt-0.5 text-[11px] text-zinc-500 select-none">
                <span className="text-[10px] text-transparent tabular-nums shrink-0">00:00:00</span>
                <span className="text-zinc-400 dark:text-zinc-600 shrink-0">›</span>
                <span className="inline-block w-1.5 h-3 bg-zinc-400/80 dark:bg-zinc-500/80 animate-pulse" />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
