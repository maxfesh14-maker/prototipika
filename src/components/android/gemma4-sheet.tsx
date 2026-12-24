import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/android-settings';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  checkGemma4Compatibility,
  downloadGemma4Onnx,
  FIREBASE_AI_LOGIC_CONSOLE_URL,
  formatFirebaseGemmaError,
  getGemma4Source,
  isGemma4OnnxLoaded,
  setGemma4Source,
  unloadGemma4,
  type Gemma4CompatReport,
  type Gemma4Progress,
  type Gemma4Source,
} from '@/lib/firebase-gemma';
import { BottomSheet } from './bottom-sheet';

function StatusIcon({ ok, warn }: { ok: boolean; warn?: boolean }) {
  if (ok) return <CheckCircle2 className="h-4 w-4 shrink-0 text-acid" />;
  if (warn) return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />;
  return <XCircle className="h-4 w-4 shrink-0 text-destructive" />;
}

export function Gemma4Sheet({
  open,
  onClose,
  hapticsEnabled = true,
  onReady,
}: {
  open: boolean;
  onClose: () => void;
  hapticsEnabled?: boolean;
  onReady?: () => void;
}) {
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<Gemma4CompatReport | null>(null);
  const [source, setSource] = useState<Gemma4Source>(() => getGemma4Source());
  const [onnxLoaded, setOnnxLoaded] = useState(() => isGemma4OnnxLoaded());
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<Gemma4Progress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const runCheck = async () => {
    setChecking(true);
    setErrorMsg(null);
    setErrorDetail(null);
    try {
      const next = await checkGemma4Compatibility();
      setReport(next);
      if (!next.firebaseOnDeviceReady && getGemma4Source() === 'firebase-on-device') {
        setSource('firebase-hybrid');
        setGemma4Source('firebase-hybrid');
      }
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (open) {
      setSource(getGemma4Source());
      setOnnxLoaded(isGemma4OnnxLoaded());
      if (!report && !checking) {
        void runCheck();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSelectSource = (next: Gemma4Source) => {
    triggerHaptic(8, hapticsEnabled);
    setSource(next);
    setGemma4Source(next);
    setErrorMsg(null);
    setErrorDetail(null);
  };

  const handleActivate = async () => {
    triggerHaptic(12, hapticsEnabled);
    setErrorMsg(null);
    setErrorDetail(null);

    if (source === 'onnx-direct') {
      if (onnxLoaded) {
        onReady?.();
        return;
      }
      if (!report) return;
      setDownloading(true);
      setProgress({ percent: 1, message: 'Подготовка скачивания Gemma 4 E2B…' });
      try {
        await downloadGemma4Onnx(report, (p) => setProgress(p));
        setOnnxLoaded(true);
        toast.success('Gemma 4 E2B загружена в память');
        onReady?.();
      } catch (err) {
        const formatted = formatFirebaseGemmaError(err);
        setErrorMsg(formatted.message);
        setErrorDetail(formatted.detail !== formatted.message ? formatted.detail : null);
        setProgress(null);
        toast.error('Ошибка загрузки Gemma 4 E2B');
      } finally {
        setDownloading(false);
      }
      return;
    }

    setGemma4Source(source);
    toast.success(
      source === 'firebase-on-device'
        ? 'Выбран Firebase AI Logic (локально)'
        : 'Выбран Firebase AI Logic (гибрид)',
    );
    onReady?.();
  };

  const handleUnload = async () => {
    triggerHaptic(10, hapticsEnabled);
    await unloadGemma4();
    setOnnxLoaded(false);
    setProgress(null);
    toast.success('Gemma 4 E2B выгружена из памяти');
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Gemma 4 · Firebase"
      description="5-й режим: Firebase AI Logic (локальный / гибридный) или прямая Gemma 4 E2B"
    >
      <div className="space-y-4">
        {checking ? (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-4 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-acid" />
            <span>Проверяю Firebase AI Logic, Prompt API, WebGPU и ОЗУ…</span>
          </div>
        ) : report ? (
          <div className="space-y-3">
            <div
              className={cn(
                'rounded-2xl border p-3.5 text-xs leading-relaxed',
                report.firebaseOnDeviceReady || report.onnxRecommended
                  ? 'border-acid/40 bg-acid/10 text-foreground'
                  : 'border-amber-400/35 bg-amber-400/[0.08] text-amber-100',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <StatusIcon
                    ok={report.firebaseOnDeviceReady || report.onnxRecommended}
                    warn
                  />
                  <p className="text-foreground/90">{report.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void runCheck()}
                  disabled={checking || downloading}
                  aria-label="Перепроверить"
                  className="m3-press flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/25 text-foreground/80 hover:text-acid"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/50 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-muted-foreground">Системный Prompt API</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-foreground">
                  {report.promptApiStatus === 'available'
                    ? 'Готов'
                    : report.promptApiStatus === 'downloadable'
                      ? 'Доступен'
                      : 'Не найден'}
                  <StatusIcon
                    ok={report.firebaseOnDeviceReady}
                    warn={!report.firebaseOnDeviceReady}
                  />
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-muted-foreground">WebGPU / shader-f16</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-foreground">
                  {report.hasWebGPU
                    ? report.hasShaderF16
                      ? 'WebGPU f16'
                      : 'WebGPU'
                    : 'Нет'}
                  <StatusIcon ok={report.hasWebGPU} warn={!report.hasWebGPU} />
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-muted-foreground">ОЗУ устройства</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-foreground">
                  {report.deviceMemoryGB ? `${report.deviceMemoryGB} ГБ` : 'Неизвестно'}
                  <StatusIcon
                    ok={Boolean(report.deviceMemoryGB && report.deviceMemoryGB >= 8)}
                    warn
                  />
                </span>
              </div>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-xs font-semibold text-muted-foreground">
            Выберите вариант запуска
          </div>

          <button
            type="button"
            disabled={downloading || Boolean(report && !report.firebaseOnDeviceReady)}
            onClick={() => handleSelectSource('firebase-on-device')}
            className={cn(
              'm3-press flex w-full flex-col gap-1 rounded-2xl border p-3.5 text-left disabled:cursor-not-allowed disabled:opacity-55',
              source === 'firebase-on-device'
                ? 'border-acid bg-acid/10'
                : 'border-border bg-background/50 hover:border-white/25',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Flame className="h-4 w-4 text-acid" />
                Firebase · только локально
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {report && !report.firebaseOnDeviceReady
                  ? 'Недоступно в WebView'
                  : 'ONLY_ON_DEVICE'}
              </span>
            </div>
            <p className="text-xs leading-snug text-muted-foreground">
              {report && !report.firebaseOnDeviceReady
                ? 'В этом браузере/WebView нет встроенного Prompt API (AICore). Выберите «Гибрид» ниже.'
                : 'Использует встроенную системную модель через Firebase AI Logic (без скачивания файлов вручную).'}
            </p>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => handleSelectSource('firebase-hybrid')}
            className={cn(
              'm3-press flex w-full flex-col gap-1 rounded-2xl border p-3.5 text-left',
              source === 'firebase-hybrid'
                ? 'border-acid bg-acid/10'
                : 'border-border bg-background/50 hover:border-white/25',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Cloud className="h-4 w-4 text-acid" />
                Firebase · гибрид (авто-откат)
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {report && !report.firebaseOnDeviceReady
                  ? 'ONLY_IN_CLOUD'
                  : 'PREFER_ON_DEVICE'}
              </span>
            </div>
            <p className="text-xs leading-snug text-muted-foreground">
              {report && !report.firebaseOnDeviceReady
                ? 'На этом устройстве нет AICore — запросы пойдут напрямую в облако Firebase AI Logic (нужно включить AI Logic в Firebase Console).'
                : 'Сначала локально; если в Android WebView нет AICore — обращается к облаку Firebase AI Logic.'}
            </p>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => handleSelectSource('onnx-direct')}
            className={cn(
              'm3-press flex w-full flex-col gap-1 rounded-2xl border p-3.5 text-left',
              source === 'onnx-direct'
                ? 'border-acid bg-acid/10'
                : 'border-border bg-background/50 hover:border-white/25',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Cpu className="h-4 w-4 text-acid" />
                Gemma 4 E2B напрямую (ONNX)
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {onnxLoaded ? 'активна' : '~3.2–3.7 ГБ'}
              </span>
            </div>
            <p className="text-xs leading-snug text-muted-foreground">
              Прямое скачивание в память без кэша. Нужно 8+ ГБ ОЗУ и WebGPU (на слабых телефонах лучше Gemma 3 270M).
            </p>
          </button>
          {source === 'firebase-hybrid' && (
            <div className="space-y-2 rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-3 text-xs leading-relaxed text-amber-100/90">
              <p className="text-foreground/90">
                Для облачного ответа нужно включить <strong>AI Logic</strong> в консоли Firebase проекта{' '}
                <span className="font-mono text-[11px] text-amber-200">ultimate-raceway-gc43l</span>{' '}
                (если консоль недоступна или регион ограничен — API вернёт{' '}
                <span className="font-mono text-[11px]">403 ACCESS_DENIED</span>, и лучше использовать{' '}
                <strong>Gemma 3 270M</strong>).
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={FIREBASE_AI_LOGIC_CONSOLE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/35 bg-black/25 px-3 text-[11px] font-medium text-foreground hover:border-acid/60"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-amber-300" />
                  Открыть AI Logic
                </a>
                <button
                  type="button"
                  onClick={async () => {
                    triggerHaptic(8, hapticsEnabled);
                    const ok = await copyTextToClipboard(FIREBASE_AI_LOGIC_CONSOLE_URL);
                    if (ok) toast.success('Ссылка скопирована');
                    else toast.error('Не удалось скопировать ссылку');
                  }}
                  className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 text-[11px] font-medium text-foreground/90 hover:text-acid"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Скопировать ссылку
                </button>
              </div>
            </div>
          )}
        </div>

        {downloading && progress && (
          <div className="space-y-2 rounded-2xl border border-acid/30 bg-acid/[0.06] p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-foreground">
              <span className="inline-flex min-w-0 items-center gap-2 truncate">
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-acid" />
                {progress.message}
              </span>
              <span className="shrink-0 font-mono text-acid">{progress.percent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full rounded-full bg-acid transition-[width] duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            {progress.totalMB ? (
              <div className="font-mono text-[11px] text-muted-foreground">
                {progress.loadedMB ?? 0} МБ / {progress.totalMB} МБ
              </div>
            ) : null}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs leading-relaxed">
            <p className="font-semibold text-foreground">Ошибка запуска Gemma 4</p>
            <p className="mt-1 break-words text-foreground/85">{errorMsg}</p>
            {errorDetail && (
              <details className="mt-2 text-[11px] text-foreground/75">
                <summary className="cursor-pointer select-none text-destructive/90 hover:underline">
                  Показать техническую причину
                </summary>
                <p className="mt-1 break-words rounded-lg bg-black/30 p-2 font-mono text-[10px]">
                  {errorDetail}
                </p>
              </details>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={downloading || checking}
            onClick={() => void handleActivate()}
            className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-45"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : source === 'onnx-direct' && !onnxLoaded ? (
              <Download className="h-4 w-4" />
            ) : (
              <Flame className="h-4 w-4" />
            )}
            {source === 'onnx-direct'
              ? onnxLoaded
                ? 'Использовать Gemma 4 E2B'
                : 'Скачать Gemma 4 E2B (~3.2 ГБ)'
              : 'Включить режим Gemma 4'}
          </button>

          {onnxLoaded && !downloading && (
            <button
              type="button"
              onClick={() => void handleUnload()}
              className="m3-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-surface-high px-4 text-xs font-medium text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Выгрузить Gemma 4 E2B из памяти
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
