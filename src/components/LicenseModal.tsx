import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, KeyRound, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { LicenseInfo } from '../types';
import { soundFx } from '../utils/audio';
import { getPywebviewApi, isBridgeReady } from '../utils/pywebviewBridge';

interface LicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'ru' | 'en';
  licenseInfo: LicenseInfo | null;
  onLicenseUpdated: (info: LicenseInfo) => void;
}

export const LicenseModal: React.FC<LicenseModalProps> = ({
  isOpen,
  onClose,
  language,
  licenseInfo,
  onLicenseUpdated,
}) => {
  const isRu = language === 'ru';
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultStatus, setResultStatus] = useState<{ ok: boolean; why: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setResultStatus(null);
      setSubmitting(false);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      // Focus input on open
      setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
    } else {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setCodeInput('');
      setResultStatus(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  // Close on Escape (unless actively submitting)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        soundFx.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !codeInput.trim()) return;

    soundFx.playClick();
    setSubmitting(true);
    setResultStatus(null);

    try {
      const api = await getPywebviewApi();
      let res: (LicenseInfo & { ok: boolean; why: string }) | null = null;

      if (api?.activate_license) {
        res = await api.activate_license(codeInput);
      } else if (!isBridgeReady() && !window.pywebview) {
        // Preview fallback when backend bridge is unavailable
        await new Promise((r) => setTimeout(r, 400));
        res = {
          enforced: false,
          ok: false,
          why: isRu
            ? 'Бэкенд недоступен (режим предпросмотра)'
            : 'Backend unavailable (preview mode)',
          daysLeft: null,
          paidUntil: null,
          code: '',
        };
      } else {
        res = {
          enforced: true,
          ok: false,
          why: isRu
            ? 'Метод активации недоступен в текущей версии бэкенда'
            : 'Activation method is unavailable in the current backend version',
          daysLeft: licenseInfo?.daysLeft ?? null,
          paidUntil: licenseInfo?.paidUntil ?? null,
          code: licenseInfo?.code ?? '',
        };
      }

      if (!isMountedRef.current) return;

      if (res) {
        const whyText =
          res.why ||
          (res.ok
            ? isRu
              ? 'Код активирован'
              : 'Code activated'
            : isRu
            ? 'Не удалось активировать код'
            : 'Failed to activate code');

        setResultStatus({ ok: Boolean(res.ok), why: whyText });

        if (res.ok) {
          onLicenseUpdated({
            enforced: res.enforced ?? licenseInfo?.enforced ?? true,
            ok: true,
            why: whyText,
            daysLeft: res.daysLeft ?? null,
            paidUntil: res.paidUntil ?? null,
            code: res.code ?? '',
          });
          closeTimerRef.current = setTimeout(() => {
            if (isMountedRef.current) {
              onClose();
            }
          }, 1500);
        }
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setResultStatus({
        ok: false,
        why:
          err?.message ||
          (isRu ? 'Ошибка связи с сервером активации' : 'Activation server connection error'),
      });
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:py-6 sm:pr-6 sm:pl-[14%] md:pl-[16%] bg-black/45 backdrop-blur-md select-none animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          soundFx.playClick();
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md flex flex-col rounded-2xl bg-black/60 backdrop-blur-2xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden font-mono text-zinc-200">
        {/* Specular top glow line */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0 bg-transparent">
          <div className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-transparent border border-white/10 text-zinc-300">
              <KeyRound className="w-4 h-4 text-zinc-300" strokeWidth={1.5} />
            </div>
            <h2 className="text-sm font-semibold text-white">
              {isRu ? 'Код доступа' : 'Access code'}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              soundFx.playClick();
              onClose();
            }}
            className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={isRu ? 'Закрыть (Esc)' : 'Close (Esc)'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4 bg-transparent">
          {licenseInfo && licenseInfo.enforced && (licenseInfo.code || licenseInfo.why) && (
            <div className="text-[11px] text-zinc-400 leading-relaxed border-b border-white/[0.08] pb-3 select-text">
              {licenseInfo.code && (
                <div className="text-zinc-300 mb-0.5">
                  {isRu ? 'Текущий код: ' : 'Current code: '}
                  <span className="text-white font-semibold">{licenseInfo.code}</span>
                  {licenseInfo.daysLeft !== null && (
                    <span className="text-zinc-400">
                      {isRu
                        ? ` · осталось ${licenseInfo.daysLeft} дн`
                        : ` · ${licenseInfo.daysLeft} d left`}
                    </span>
                  )}
                </div>
              )}
              {licenseInfo.why && (
                <div className={licenseInfo.ok ? 'text-zinc-400' : 'text-rose-400/90'}>
                  {licenseInfo.why}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label
              htmlFor="license-code-input"
              className="text-[11px] text-zinc-400 uppercase tracking-wider"
            >
              {isRu ? 'Введите код активации' : 'Enter activation code'}
            </label>
            <input
              ref={inputRef}
              id="license-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              disabled={submitting}
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              className="w-full px-3.5 py-2.5 rounded-xl bg-transparent border border-white/15 focus:border-white/40 text-sm text-white placeholder-zinc-600 focus:outline-none font-mono tracking-wider transition-colors select-text disabled:opacity-50"
            />
          </div>

          {resultStatus && (
            <div
              className={`flex items-start gap-2 text-xs leading-relaxed select-text ${
                resultStatus.ok ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {resultStatus.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{resultStatus.why}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                soundFx.playClick();
                onClose();
              }}
              className="h-9 px-3.5 rounded-lg border border-white/10 hover:border-white/20 bg-transparent text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isRu ? 'Отмена' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={submitting || !codeInput.trim()}
              className="h-9 px-4 rounded-lg border border-white/25 bg-white/[0.1] hover:bg-white/[0.16] text-xs font-semibold text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />}
              <span>{isRu ? 'Активировать' : 'Activate'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
