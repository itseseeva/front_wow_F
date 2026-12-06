import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageSquare, AlertTriangle, Loader2 } from 'lucide-react';
import { ChatHistoryEntry, ChatHistoryResponse } from '../types';
import { soundFx } from '../utils/audio';
import { getPywebviewApi, isBridgeReady } from '../utils/pywebviewBridge';

interface ChatHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'ru' | 'en';
  date: string;
}

interface ChatConversation {
  id: string;
  peer: string;
  channel: 'whisper' | 'say';
  hasGm: boolean;
  hasTest: boolean;
  firstAtMs: number;
  lastAtMs: number;
  entries: ChatHistoryEntry[];
}

const CONVERSATION_GAP_MS = 5 * 60 * 1000;

const RU_MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const EN_MONTHS_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatDateTitle(dateStr: string, isRu: boolean): string {
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  const day = parseInt(parts[2], 10);
  const month = parseInt(parts[1], 10);
  if (isRu) {
    return `${day} ${RU_MONTHS_GEN[month - 1] || ''}`;
  }
  return `${EN_MONTHS_NAMES[month - 1] || ''} ${day}`;
}

function formatLocalTime(ms: number): string {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function buildMockChatHistory(date: string): ChatHistoryResponse {
  const parts = date.split('-').map((p) => parseInt(p, 10));
  const baseDate =
    parts.length === 3 && !parts.some((n) => isNaN(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 14, 12, 5)
      : new Date();

  const t1 = baseDate.getTime();
  const t2 = t1 + 42 * 60 * 1000; // 42 minutes later

  return {
    ok: true,
    date,
    entries: [
      {
        at_ms: t1,
        session_id: 'mock-session-1',
        peer: 'Арториас-Гордунни',
        channel: 'whisper',
        gm: false,
        kind: 'in',
        text: 'привет, ты тут?',
        test: false,
      },
      {
        at_ms: t1 + 6_000,
        session_id: 'mock-session-1',
        peer: 'Арториас-Гордунни',
        channel: 'whisper',
        gm: false,
        kind: 'out',
        text: 'ага, травку собираю',
        test: false,
      },
      {
        at_ms: t1 + 24_000,
        session_id: 'mock-session-1',
        peer: 'Арториас-Гордунни',
        channel: 'whisper',
        gm: false,
        kind: 'in',
        text: 'ты бот?',
        test: false,
      },
      {
        at_ms: t1 + 25_000,
        session_id: 'mock-session-1',
        peer: 'Арториас-Гордунни',
        channel: 'whisper',
        gm: false,
        kind: 'skip',
        text: 'уже попрощались и ответили после — молчу',
        test: false,
      },
      {
        at_ms: t2,
        session_id: 'mock-session-1',
        peer: 'Гейммастер',
        channel: 'say',
        gm: true,
        kind: 'in',
        text: 'Добрый день! Подскажите, вы сейчас за компьютером?',
        test: false,
      },
      {
        at_ms: t2 + 8_000,
        session_id: 'mock-session-1',
        peer: 'Гейммастер',
        channel: 'say',
        gm: true,
        kind: 'out',
        text: 'да, тут, просто руду копаю потихоньку',
        test: false,
      },
    ],
  };
}

export const ChatHistoryModal: React.FC<ChatHistoryModalProps> = ({
  isOpen,
  onClose,
  language,
  date,
}) => {
  const isRu = language === 'ru';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<ChatHistoryEntry[]>([]);

  const fetchChatHistory = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const api = await getPywebviewApi();
        let res: ChatHistoryResponse | null = null;

        if (api?.get_chat_history) {
          res = await api.get_chat_history(date);
        } else if (!isBridgeReady() && !window.pywebview) {
          res = buildMockChatHistory(date);
        } else {
          res = {
            ok: true,
            date,
            entries: [],
          };
        }

        if (res) {
          if (res.ok) {
            setEntries(Array.isArray(res.entries) ? res.entries : []);
            setError(null);
          } else {
            setEntries(Array.isArray(res.entries) ? res.entries : []);
            setError(
              res.error ||
                (isRu ? 'Ошибка получения истории чата' : 'Failed to fetch chat history')
            );
          }
        }
      } catch (err: any) {
        console.warn('get_chat_history error:', err);
        if (!silent) {
          setEntries([]);
          setError(
            err?.message ||
              (isRu ? 'Ошибка получения истории чата' : 'Failed to fetch chat history')
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [date, isRu]
  );

  useEffect(() => {
    if (isOpen) {
      fetchChatHistory(false);
    } else {
      setError(null);
    }
  }, [isOpen, fetchChatHistory]);

  // Auto-refresh when backend emits wowbot:history-updated for this date
  useEffect(() => {
    if (!isOpen) return;
    const handleHistoryUpdated = (e: Event) => {
      const custom = e as CustomEvent<{ date?: string }>;
      if (!custom.detail?.date || custom.detail.date === date) {
        fetchChatHistory(true);
      }
    };
    window.addEventListener('wowbot:history-updated', handleHistoryUpdated);
    return () => {
      window.removeEventListener('wowbot:history-updated', handleHistoryUpdated);
    };
  }, [isOpen, date, fetchChatHistory]);

  // Close on Escape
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

  const { conversations, counts } = useMemo(() => {
    const sorted = [...entries].sort((a, b) => a.at_ms - b.at_ms);
    const groups: ChatConversation[] = [];
    const lastByKey = new Map<string, ChatConversation>();

    let incoming = 0;
    let replies = 0;
    let skipped = 0;

    for (const entry of sorted) {
      if (entry.kind === 'in') incoming += 1;
      else if (entry.kind === 'out') replies += 1;
      else if (entry.kind === 'skip') skipped += 1;

      const key = `${entry.peer}\0${entry.channel}`;
      const existing = lastByKey.get(key);

      if (existing && entry.at_ms - existing.lastAtMs <= CONVERSATION_GAP_MS) {
        existing.entries.push(entry);
        existing.lastAtMs = entry.at_ms;
        if (entry.gm) existing.hasGm = true;
        if (entry.test) existing.hasTest = true;
      } else {
        const group: ChatConversation = {
          id: `${key}-${entry.at_ms}-${groups.length}`,
          peer: entry.peer,
          channel: entry.channel,
          hasGm: Boolean(entry.gm),
          hasTest: Boolean(entry.test),
          firstAtMs: entry.at_ms,
          lastAtMs: entry.at_ms,
          entries: [entry],
        };
        groups.push(group);
        lastByKey.set(key, group);
      }
    }

    return {
      conversations: groups,
      counts: {
        conversations: groups.length,
        incoming,
        replies,
        skipped,
      },
    };
  }, [entries]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:py-6 sm:pr-6 sm:pl-[14%] md:pl-[16%] bg-black/45 backdrop-blur-md select-none animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          soundFx.playClick();
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl bg-black/55 backdrop-blur-2xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden font-mono text-zinc-200">
        {/* Specular top glow line */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

        {/* Header (frameless glass) */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0 bg-transparent">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-transparent border border-white/10 text-zinc-300">
              <MessageSquare className="w-4 h-4 text-zinc-300" strokeWidth={1.5} />
            </div>
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-semibold text-white">
                {isRu ? 'История чата' : 'Chat history'}
              </h2>
              <span className="text-xs text-zinc-500">
                · {formatDateTitle(date, isRu)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title={isRu ? 'Закрыть (Esc)' : 'Close (Esc)'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary bar (transparent) */}
        {!loading && entries.length > 0 && (
          <div className="px-5 py-2.5 border-b border-white/[0.08] bg-transparent shrink-0 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-zinc-500">
            <div className="flex items-center gap-1.5">
              <span>{isRu ? 'разговоров:' : 'conversations:'}</span>
              <strong className="text-white font-semibold tabular-nums">{counts.conversations}</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <span>{isRu ? 'сообщений нам:' : 'incoming:'}</span>
              <strong className="text-zinc-200 font-semibold tabular-nums">{counts.incoming}</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <span>{isRu ? 'ответов:' : 'replies:'}</span>
              <strong className="text-white font-semibold tabular-nums">{counts.replies}</strong>
            </div>
            <div className="flex items-center gap-1.5">
              <span>{isRu ? 'промолчал:' : 'skipped:'}</span>
              <strong className="text-zinc-400 font-semibold tabular-nums">{counts.skipped}</strong>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-hidden p-5 flex flex-col min-h-[240px] bg-transparent">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-400 py-16">
              <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
              <span className="text-xs text-zinc-500">
                {isRu ? 'Загрузка истории чата...' : 'Loading chat history...'}
              </span>
            </div>
          ) : error && entries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-zinc-300 py-16 text-center">
              <AlertTriangle className="w-6 h-6 text-rose-400" />
              <span className="text-xs">{error}</span>
            </div>
          ) : entries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 px-4 text-center gap-2">
              <MessageSquare className="w-8 h-8 text-zinc-700 mb-1" strokeWidth={1.5} />
              <p className="text-xs text-zinc-400 max-w-md leading-relaxed">
                {isRu ? 'В этот день с ботом никто не говорил' : 'No conversations on this day'}
              </p>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-3 flex items-center gap-1.5 text-[11px] text-zinc-400 shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div
                className="flex-1 overflow-y-auto overscroll-y-contain pr-1.5 space-y-4 max-h-[58vh] [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent]"
                onWheel={(e) => {
                  const el = e.currentTarget;
                  if (el.scrollHeight > el.clientHeight) {
                    e.stopPropagation();
                  }
                }}
              >
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="rounded-xl border border-white/10 bg-transparent overflow-hidden"
                  >
                    {/* Conversation header (transparent) */}
                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/[0.08] bg-transparent">
                      <div className="flex items-center flex-wrap gap-2 min-w-0">
                        <span className="text-xs font-semibold text-white truncate select-text">
                          {conv.peer}
                        </span>

                        <span className="px-1.5 py-0.5 rounded text-[10px] font-normal bg-transparent border border-white/15 text-zinc-300">
                          {conv.channel === 'whisper'
                            ? isRu
                              ? 'Личка'
                              : 'Whisper'
                            : isRu
                            ? 'Рядом'
                            : 'Say'}
                        </span>

                        {conv.hasGm && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider bg-rose-500/15 border border-rose-500/45 text-rose-400">
                            GM
                          </span>
                        )}

                        {conv.hasTest && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-normal bg-transparent border border-dashed border-white/25 text-zinc-400">
                            {isRu ? 'проба' : 'test'}
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] text-zinc-500 shrink-0 tabular-nums">
                        {formatLocalTime(conv.firstAtMs)}
                      </span>
                    </div>

                    {/* Messages (transparent) */}
                    <div className="px-4 py-3.5 flex flex-col gap-2.5 bg-transparent">
                      {conv.entries.map((entry, idx) => {
                        const timeLabel = formatLocalTime(entry.at_ms);

                        if (entry.kind === 'skip') {
                          return (
                            <div
                              key={`${entry.at_ms}-${idx}`}
                              className="flex items-center justify-center gap-2 py-0.5 text-center"
                            >
                              <span className="text-[11px] italic text-zinc-500 select-text break-words max-w-[85%]">
                                {isRu ? 'не ответил: ' : 'did not reply: '}
                                {entry.text}
                              </span>
                              <span className="text-[10px] text-zinc-600 shrink-0 tabular-nums">
                                {timeLabel}
                              </span>
                            </div>
                          );
                        }

                        if (entry.kind === 'out') {
                          return (
                            <div
                              key={`${entry.at_ms}-${idx}`}
                              className="flex justify-end items-end gap-2"
                            >
                              <span className="text-[10px] text-zinc-600 shrink-0 tabular-nums pb-0.5">
                                {timeLabel}
                              </span>
                              <div className="max-w-[78%] rounded-xl rounded-br-sm px-3 py-2 bg-white/[0.08] border border-white/25 text-xs text-white leading-relaxed whitespace-pre-wrap break-words select-text">
                                {entry.text}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={`${entry.at_ms}-${idx}`}
                            className="flex justify-start items-end gap-2"
                          >
                            <div className="max-w-[78%] rounded-xl rounded-bl-sm px-3 py-2 bg-transparent border border-white/12 text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words select-text">
                              {entry.text}
                            </div>
                            <span className="text-[10px] text-zinc-600 shrink-0 tabular-nums pb-0.5">
                              {timeLabel}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
