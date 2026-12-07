import React, { useState, useRef, useEffect } from 'react';
import { KeyRound, Loader2, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { LicenseInfo } from '../types';
import { soundFx } from '../utils/audio';
import { getPywebviewApi, isBridgeReady } from '../utils/pywebviewBridge';
import { SpecularButton } from './ui/Specular';

interface LicenseViewProps {
  licenseInfo: LicenseInfo | null;
  onLicenseUpdated: (info: LicenseInfo) => void;
  onRefreshLicense: () => Promise<void> | void;
  language: 'ru' | 'en';
}

function formatPaidUntil(paidUntilSec: number | null, isRu: boolean): string | null {
  if (paidUntilSec == null || !Number.isFinite(paidUntilSec)) return null;
  const d = new Date(paidUntilSec * 1000);
  if (isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
  const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return isRu ? `${datePart} ${timePart}` : `${datePart} ${timePart}`;
}

export const LicenseView: React.FC<LicenseViewProps> = ({
  licenseInfo,
  onLicenseUpdated,
  onRefreshLicense,
  language,
}) => {
  const isRu = language === 'ru';
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resultStatus, setResultStatus] = useState<{ ok: boolean; why: string } | null>(null);
  const [showChangeForm, setShowChangeForm] = useState(false);
  const isMountedRef = useRef(true);

  const isActivated = Boolean(
    licenseInfo?.ok && (licenseInfo.enforced || Boolean(licenseInfo.code))
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleRefresh = async () => {
    if (refreshing) return;
    soundFx.playClick();
    setRefreshing(true);
    try {
      await onRefreshLicense();
    } finally {
      if (isMountedRef.current) {
        setRefreshing(false);
      }
    }
  };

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

        if (res.ok) {
          onLicenseUpdated({
            enforced: res.enforced ?? licenseInfo?.enforced ?? true,
            ok: true,
            why: whyText,
            daysLeft: res.daysLeft ?? null,
            paidUntil: res.paidUntil ?? null,
            code: res.code ?? '',
          });
          setCodeInput('');
          setResultStatus(null);
          setShowChangeForm(false);
        } else {
          setResultStatus({ ok: false, why: whyText });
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

  const paidUntilStr = formatPaidUntil(licenseInfo?.paidUntil ?? null, isRu);
  const shouldShowActivationForm = !isActivated || showChangeForm;

  return (
    <div className="w-full max-w-3xl 2xl:max-w-4xl mx-auto flex flex-col gap-7 font-mono select-none">
      {/* Header (frameless monochrome) */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/[0.08]">
        <div>
          <h1 className="text-sm 2xl:text-base font-semibold tracking-wide text-zinc-950 dark:text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-zinc-700 dark:text-zinc-300" strokeWidth={1.5} />
            <span>{isRu ? 'Код доступа' : 'Access code'}</span>
          </h1>
          <p className="text-[11px] 2xl:text-xs text-zinc-500 mt-0.5">
            {isRu
              ? 'Статус подписки и активация ключа'
              : 'Subscription status and key activation'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {isActivated && (
            <SpecularButton
              onClick={() => {
                soundFx.playClick();
                setResultStatus(null);
                setShowChangeForm((prev) => !prev);
              }}
              className="h-7 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer border border-transparent hover:border-black/10 dark:hover:border-white/10 bg-transparent text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-all"
            >
              <span>
                {showChangeForm
                  ? isRu
                    ? 'Скрыть'
                    : 'Hide'
                  : isRu
                  ? 'Сменить код'
                  : 'Change code'}
              </span>
            </SpecularButton>
          )}

          <SpecularButton
            onClick={handleRefresh}
            disabled={refreshing}
            className="h-7 px-2.5 rounded-lg flex items-center gap-1.5 cursor-pointer border border-transparent hover:border-black/10 dark:hover:border-white/10 bg-transparent text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-all disabled:opacity-50"
            title={isRu ? 'Проверить статус кода' : 'Check access code status'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>{isRu ? 'Обновить' : 'Refresh'}</span>
          </SpecularButton>
        </div>
      </div>

      {/* Current Status Section (frameless, no container box) */}
      <div className="flex flex-col gap-3 bg-transparent pb-5 border-b border-black/[0.06] dark:border-white/[0.06]">
        <div className="text-[10px] uppercase tracking-wider text-zinc-500">
          {isRu ? 'Текущий статус' : 'Current status'}
        </div>

        {!licenseInfo ? (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{isRu ? 'Проверка статуса...' : 'Checking status...'}</span>
          </div>
        ) : !licenseInfo.enforced ? (
          <div className="text-xs text-zinc-500">
            {isRu
              ? 'Проверка кода выключена (запуск из исходников)'
              : 'Access code check disabled (running from source)'}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                {!licenseInfo.ok ? (
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ff1e1e] opacity-85" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#ff1a1a] shadow-[0_0_10px_rgba(255,26,26,0.95)]" />
                  </span>
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      licenseInfo.daysLeft !== null && licenseInfo.daysLeft <= 3
                        ? 'bg-amber-400'
                        : 'bg-zinc-950 dark:bg-white'
                    }`}
                  />
                )}
                <span className="text-zinc-500">{isRu ? 'Код:' : 'Code:'}</span>
                <strong className="text-zinc-950 dark:text-white font-semibold select-text">
                  {licenseInfo.code || (isRu ? 'не задан' : 'not set')}
                </strong>
              </div>

              {licenseInfo.daysLeft !== null && (
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-500">{isRu ? 'Осталось:' : 'Left:'}</span>
                  <strong
                    className={`font-semibold tabular-nums ${
                      licenseInfo.daysLeft <= 3
                        ? 'text-amber-500 dark:text-amber-400'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {isRu ? `${licenseInfo.daysLeft} дн` : `${licenseInfo.daysLeft} d`}
                  </strong>
                </div>
              )}

              {paidUntilStr && (
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-500">{isRu ? 'Действует до:' : 'Valid until:'}</span>
                  <strong className="text-zinc-800 dark:text-zinc-200 font-normal tabular-nums">
                    {paidUntilStr}
                  </strong>
                </div>
              )}
            </div>

            {licenseInfo.why && (
              <div
                className={`text-xs leading-relaxed select-text ${
                  !licenseInfo.ok
                    ? 'text-red-500'
                    : licenseInfo.daysLeft !== null && licenseInfo.daysLeft <= 3
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {licenseInfo.why}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Activation Form (frameless, no container box; hidden after successful activation) */}
      {shouldShowActivationForm && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 bg-transparent"
        >
          <div className="flex flex-col gap-0.5">
            <label
              htmlFor="license-view-input"
              className="text-xs font-semibold text-zinc-950 dark:text-white"
            >
              {isRu ? 'Активация нового кода' : 'Activate a new code'}
            </label>
            <span className="text-[11px] text-zinc-500">
              {isRu
                ? 'Регистр, пробелы и тире могут быть любыми'
                : 'Any letter case, spaces, or dashes are accepted'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <input
              id="license-view-input"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              disabled={submitting}
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
              className="flex-1 px-0 py-2 bg-transparent border-0 border-b border-black/15 dark:border-white/15 focus:border-black/60 dark:focus:border-white/60 text-sm text-zinc-950 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none tracking-wider transition-colors select-text disabled:opacity-50"
            />

            <SpecularButton
              type="submit"
              disabled={submitting || !codeInput.trim()}
              className="h-9 px-4 rounded-lg border border-black/15 dark:border-white/15 hover:border-black/35 dark:hover:border-white/35 bg-transparent text-xs font-semibold text-zinc-950 dark:text-white transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-2 shrink-0"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isRu ? 'Активировать' : 'Activate'}</span>
            </SpecularButton>
          </div>

          {resultStatus && (
            <div
              className={`flex items-start gap-2 text-xs leading-relaxed select-text ${
                resultStatus.ok
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-500'
              }`}
            >
              {resultStatus.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              )}
              <span>{resultStatus.why}</span>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
