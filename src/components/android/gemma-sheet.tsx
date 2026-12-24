import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Cpu,
  Download,
  Loader2,
  Lock,
  MemoryStick,
  RefreshCw,
  Trash2,
  Wifi,
  XCircle,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { BottomSheet } from './bottom-sheet';
import {
  cancelPendingGemmaLoad,
  checkGemmaDeviceCompatibility,
  didWebGpuLoseDevicePreviously,
  downloadAndLoadGemma,
  formatGemmaError,
  GEMMA_MODELS,
  getGemmaBackendPreference,
  getLoadedGemmaBackend,
  getLoadedGemmaModel,
  loadGemmaFromLocalBundle,
  setGemmaBackendPreference,
  unloadGemma,
  type GemmaBackendPreference,
  type GemmaDeviceReport,
  type GemmaDownloadProgress,
  type GemmaModelKey,
} from '@/lib/local-gemma';
import {
  cancelGemmaBundle,
  deleteGemmaBundle,
  downloadAndExtractGemmaBundle,
  getCustomArchiveUrl,
  getGemmaDownloadMode,
  getInstalledGemmaBundle,
  isNativeGemmaBundleAvailable,
  setCustomArchiveUrl,
  setGemmaDownloadMode,
  type GemmaBundleStatus,
  type GemmaDownloadMode,
} from '@/lib/gemma-bundle';
import { triggerHaptic } from '@/lib/android-settings';

function StatusIcon({ status }: { status: 'pass' | 'warn' | 'fail' }) {
  if (status === 'pass') return <CheckCircle2 className="h-4 w-4 shrink-0 text-acid" />;
  if (status === 'warn') return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />;
  return <XCircle className="h-4 w-4 shrink-0 text-destructive" />;
}

export function GemmaSheet({
  open,
  onClose,
  hapticsEnabled = true,
  onReady,
}: {
  open: boolean;
  onClose: () => void;
  hapticsEnabled?: boolean;
  onReady?: (modelKey: GemmaModelKey) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<GemmaDeviceReport | null>(null);
  const [selectedModel, setSelectedModel] = useState<GemmaModelKey>('gemma-3-270m');
  const [backendPref, setBackendPref] = useState<GemmaBackendPreference>(() =>
    getGemmaBackendPreference(),
  );
  const [gpuLostBefore, setGpuLostBefore] = useState(() =>
    didWebGpuLoseDevicePreviously(),
  );
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<GemmaDownloadProgress | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadErrorDetail, setDownloadErrorDetail] = useState<string | null>(null);
  const [loadedModel, setLoadedModel] = useState<GemmaModelKey | null>(() =>
    getLoadedGemmaModel(),
  );
  const [loadedBackend, setLoadedBackend] = useState<'webgpu' | 'wasm' | null>(() =>
    getLoadedGemmaBackend(),
  );
  const nativeApkAvailable = isNativeGemmaBundleAvailable();
  const [downloadMode, setDownloadMode] = useState<GemmaDownloadMode>(() =>
    getGemmaDownloadMode(),
  );
  const [bundleStatus, setBundleStatus] = useState<GemmaBundleStatus | null>(null);
  const [customZipUrl, setCustomZipUrl] = useState(() => getCustomArchiveUrl());

  const refreshBundleStatus = async () => {
    if (!nativeApkAvailable) return;
    const status = await getInstalledGemmaBundle('gemma-3-270m');
    setBundleStatus(status);
  };

  const runCheck = async () => {
    setChecking(true);
    setDownloadError(null);
    setDownloadErrorDetail(null);
    try {
      const next = await checkGemmaDeviceCompatibility();
      setReport(next);
      setSelectedModel(next.recommendedModel);
      await refreshBundleStatus();
    } catch {
      setDownloadError('Не удалось выполнить проверку характеристик устройства.');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (open && !report && !checking) {
      void runCheck();
    }
    if (open) {
      setLoadedModel(getLoadedGemmaModel());
      setLoadedBackend(getLoadedGemmaBackend());
      setBackendPref(getGemmaBackendPreference());
      setGpuLostBefore(didWebGpuLoseDevicePreviously());
      setDownloadMode(getGemmaDownloadMode());
      setCustomZipUrl(getCustomArchiveUrl());
      void refreshBundleStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleClose = () => {
    if (downloading) {
      cancelPendingGemmaLoad();
      void cancelGemmaBundle();
      setDownloading(false);
      setProgress(null);
    }
    onClose();
  };

  const handleFastBundleDownload = async () => {
    if (!report || downloading) return;
    if (!nativeApkAvailable) {
      toast.info('Быстрое скачивание архива доступно только в APK с GitHub.');
      return;
    }
    triggerHaptic(12, hapticsEnabled);
    setDownloading(true);
    setDownloadError(null);
    setDownloadErrorDetail(null);

    const useWebGpu = backendPref === 'webgpu' && report.hasWebGPU;
    const variant: 'fp16' | 'q4f16' = useWebGpu ? 'q4f16' : 'fp16';
    const targetBackend: 'webgpu' | 'wasm' = useWebGpu ? 'webgpu' : 'wasm';

    try {
      let currentStatus = bundleStatus;
      if (
        !currentStatus?.installed ||
        !currentStatus.localBaseUrl ||
        currentStatus.variant !== variant
      ) {
        setCustomArchiveUrl(customZipUrl);
        setProgress({
          status: 'downloading',
          percent: 2,
          message: 'Подключение к архиву модели…',
        });
        currentStatus = await downloadAndExtractGemmaBundle(
          'gemma-3-270m',
          variant,
          (p) => {
            setProgress({
              status: p.stage === 'extracting' ? 'loading' : 'downloading',
              file: p.file,
              percent: p.percent,
              loadedMB: p.loadedMB,
              totalMB: p.totalMB,
              message: p.message,
            });
          },
        );
        setBundleStatus(currentStatus);
      }

      if (!currentStatus.localBaseUrl) {
        throw new Error('Не найден локальный путь к распакованным файлам APK.');
      }

      const rt = await loadGemmaFromLocalBundle(
        'gemma-3-270m',
        targetBackend,
        variant,
        currentStatus.localBaseUrl,
        (p) => setProgress(p),
      );
      setSelectedModel('gemma-3-270m');
      setLoadedModel(rt.modelKey);
      setLoadedBackend(rt.backend);
      toast.success('Gemma 3 запущена из файлов приложения');
      onReady?.(rt.modelKey);
    } catch (error) {
      const formatted = formatGemmaError(error);
      setDownloadError(formatted.message);
      setDownloadErrorDetail(
        formatted.detail && formatted.detail !== formatted.message ? formatted.detail : null,
      );
      setProgress(null);
      toast.error('Ошибка быстрого скачивания');
    } finally {
      setDownloading(false);
    }
  };

  const handleDeleteBundle = async () => {
    triggerHaptic(10, hapticsEnabled);
    await unloadGemma();
    await deleteGemmaBundle('gemma-3-270m');
    setLoadedModel(null);
    setLoadedBackend(null);
    setBundleStatus(null);
    setProgress(null);
    toast.success('Файлы модели удалены из приложения');
  };

  const handleDownload = async () => {
    if (!report || downloading) return;
    triggerHaptic(12, hapticsEnabled);
    setDownloading(true);
    setDownloadError(null);
    setDownloadErrorDetail(null);
    setProgress({
      status: 'initiating',
      percent: 1,
      message: 'Подготовка скачивания модели…',
    });

    try {
      const rt = await downloadAndLoadGemma(
        selectedModel,
        report,
        (p) => {
          setProgress(p);
        },
        backendPref,
      );
      setLoadedModel(rt.modelKey);
      setLoadedBackend(rt.backend);
      setGpuLostBefore(didWebGpuLoseDevicePreviously());
      toast.success(`Локальная Gemma готова (${rt.backend.toUpperCase()})`);
      onReady?.(rt.modelKey);
    } catch (error) {
      const formatted = formatGemmaError(error);
      setDownloadError(formatted.message);
      setDownloadErrorDetail(
        formatted.detail && formatted.detail !== formatted.message ? formatted.detail : null,
      );
      setProgress(null);
      toast.error('Ошибка запуска Gemma');
    } finally {
      setDownloading(false);
    }
  };

  const handleUnload = async () => {
    triggerHaptic(10, hapticsEnabled);
    await unloadGemma();
    setLoadedModel(null);
    setLoadedBackend(null);
    setProgress(null);
    setDownloadError(null);
    setDownloadErrorDetail(null);
    setGpuLostBefore(false);
    toast.success('Gemma выгружена из памяти');
  };

  const handleRetryCpu = async () => {
    triggerHaptic(12, hapticsEnabled);
    await unloadGemma();
    setLoadedModel(null);
    setLoadedBackend(null);
    setGpuLostBefore(false);
    setBackendPref('wasm');
    setGemmaBackendPreference('wasm');
    setDownloadError(null);
    setDownloadErrorDetail(null);
    if (report) {
      setDownloading(true);
      setProgress({
        status: 'initiating',
        percent: 1,
        message: 'Повторное скачивание в стабильном режиме CPU (WASM)…',
      });
      try {
        const rt = await downloadAndLoadGemma(
          'gemma-3-270m',
          report,
          (p) => setProgress(p),
          'wasm',
        );
        setSelectedModel(rt.modelKey);
        setLoadedModel(rt.modelKey);
        setLoadedBackend(rt.backend);
        toast.success(`Локальная Gemma готова (${rt.backend.toUpperCase()})`);
        onReady?.(rt.modelKey);
      } catch (error) {
        const formatted = formatGemmaError(error);
        setDownloadError(formatted.message);
        setDownloadErrorDetail(
          formatted.detail && formatted.detail !== formatted.message ? formatted.detail : null,
        );
        setProgress(null);
      } finally {
        setDownloading(false);
      }
    }
  };

  const isSelectedLoaded =
    loadedModel === selectedModel &&
    (backendPref === 'auto' || backendPref === loadedBackend);

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title="Локальная ИИ Gemma"
      description={
        downloadMode === 'fast-apk' && nativeApkAvailable
          ? 'Быстрый архив: распаковка прямо в файлы Android APK'
          : 'Скачивается напрямую в память Android при запуске (без кэша)'
      }
    >
      <div className="space-y-4">
        {/* Verdict Banner */}
        {checking ? (
          <div className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-4 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-acid" />
            <span>Проверяю WebGPU, память, CPU и интернет…</span>
          </div>
        ) : report ? (
          <div
            className={cn(
              'rounded-2xl border p-3.5 text-sm',
              report.verdict === 'ready'
                ? 'border-acid/40 bg-acid/10 text-foreground'
                : report.verdict === 'limited'
                  ? 'border-amber-400/35 bg-amber-400/[0.08] text-amber-100'
                  : 'border-destructive/40 bg-destructive/10 text-destructive',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <StatusIcon
                  status={
                    report.verdict === 'ready'
                      ? 'pass'
                      : report.verdict === 'limited'
                        ? 'warn'
                        : 'fail'
                  }
                />
                <div>
                  <p className="font-semibold text-foreground">
                    {report.verdict === 'ready'
                      ? 'Устройство подходит'
                      : report.verdict === 'limited'
                        ? 'Запустится с ограничениями'
                        : 'Не рекомендуется на этом устройстве'}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-foreground/80">
                    {report.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void runCheck()}
                disabled={checking || downloading}
                aria-label="Перепроверить устройство"
                className="m3-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/25 text-foreground/80 hover:text-acid"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Hardware Checks List */}
        {report && (
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/50">
            {report.checks.map((check) => {
              const Icon =
                check.id === 'webgpu'
                  ? Zap
                  : check.id === 'ram'
                    ? MemoryStick
                    : check.id === 'network'
                      ? Wifi
                      : Cpu;
              return (
                <div key={check.id} className="flex items-start gap-3 px-3.5 py-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-foreground">
                        {check.label}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-foreground/85">
                        {check.value}
                        <StatusIcon status={check.status} />
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {check.hint}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Download Mode Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">Режим скачивания</span>
            {!nativeApkAvailable && (
              <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-300/90">
                <Lock className="h-3 w-3" />
                Архив — только в APK с GitHub
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-background/50 p-1">
            <button
              type="button"
              disabled={downloading}
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                setDownloadMode('direct');
                setGemmaDownloadMode('direct');
              }}
              className={cn(
                'm3-press flex h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium',
                downloadMode === 'direct'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Download className="h-3.5 w-3.5" />
              Прямое в ОЗУ
            </button>
            <button
              type="button"
              disabled={downloading || !nativeApkAvailable}
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                setDownloadMode('fast-apk');
                setGemmaDownloadMode('fast-apk');
                setSelectedModel('gemma-3-270m');
              }}
              className={cn(
                'm3-press flex h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50',
                downloadMode === 'fast-apk' && nativeApkAvailable
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Archive className="h-3.5 w-3.5" />
              Быстрое (APK)
            </button>
          </div>
          {downloadMode === 'fast-apk' && nativeApkAvailable && (
            <div className="space-y-2 rounded-2xl border border-acid/25 bg-acid/[0.05] p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  Файлы приложения (Gemma 3 270M)
                </span>
                <span className="font-mono text-[11px] text-acid">
                  {bundleStatus?.installed
                    ? `${Math.round(bundleStatus.sizeBytes / (1024 * 1024))} МБ · ${bundleStatus.variant || 'fp16'}`
                    : 'Не скачана'}
                </span>
              </div>
              <p className="text-[11px] leading-snug text-muted-foreground">
                Скачивает ZIP-архив из GitHub Releases и распаковывает его прямо в память APK (если архив ещё не опубликован, сохранит файлы напрямую в приложение).
              </p>
              <details className="text-[11px] text-muted-foreground">
                <summary className="cursor-pointer select-none hover:text-foreground">
                  Своя ссылка на ZIP-архив (необязательно)
                </summary>
                <input
                  type="url"
                  value={customZipUrl}
                  onChange={(e) => {
                    setCustomZipUrl(e.target.value);
                    setCustomArchiveUrl(e.target.value);
                  }}
                  placeholder="https://github.com/.../gemma-3-270m-fp16.zip"
                  className="mt-1.5 h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:border-acid/60 focus:outline-none"
                />
              </details>
            </div>
          )}
        </div>

        {/* Model Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-muted-foreground">
            Выберите модель для скачивания
          </div>
          <div className="grid gap-2">
            {GEMMA_MODELS.map((spec) => {
              const active = selectedModel === spec.id;
              const isLoaded = loadedModel === spec.id;
              const recommended = report?.recommendedModel === spec.id;
              const sizeLabel =
                backendPref === 'webgpu' && report?.hasWebGPU
                  ? spec.sizeLabelWebGPU
                  : spec.sizeLabelFallback;

              return (
                <button
                  key={spec.id}
                  type="button"
                  disabled={downloading}
                  onClick={() => {
                    triggerHaptic(8, hapticsEnabled);
                    setSelectedModel(spec.id);
                  }}
                  className={cn(
                    'm3-press flex flex-col gap-1 rounded-2xl border p-3.5 text-left',
                    active
                      ? 'border-acid bg-acid/10'
                      : 'border-border bg-background/50 hover:border-white/25',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {spec.label}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {sizeLabel}
                      {isLoaded
                        ? ' · активна'
                        : recommended
                          ? ' · рекомендуем'
                          : ''}
                    </span>
                  </div>
                  <p className="text-xs leading-snug text-muted-foreground">
                    {spec.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Execution Backend Toggle */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">Режим запуска</span>
            {gpuLostBefore && (
              <span className="text-[11px] text-amber-300/90">
                WebGPU сбоил — лучше CPU
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border bg-background/50 p-1">
            {(
              [
                { id: 'auto', label: 'Авто' },
                { id: 'webgpu', label: 'WebGPU' },
                { id: 'wasm', label: 'CPU (WASM)' },
              ] as const
            ).map((opt) => {
              const active = backendPref === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={downloading}
                  onClick={() => {
                    triggerHaptic(8, hapticsEnabled);
                    setBackendPref(opt.id);
                    setGemmaBackendPreference(opt.id);
                    if (opt.id === 'webgpu') setGpuLostBefore(false);
                  }}
                  className={cn(
                    'm3-press h-9 rounded-xl text-xs font-medium',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Download Progress */}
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

        {/* Error Box */}
        {downloadError && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs leading-relaxed text-destructive">
            <p className="font-semibold text-foreground">
              Ай-ой! Не удалось запустить локальную Gemma
            </p>
            <p className="mt-1 break-words text-foreground/85">{downloadError}</p>
            {downloadErrorDetail && (
              <details className="mt-2 text-[11px] text-foreground/75">
                <summary className="cursor-pointer select-none text-destructive/90 hover:underline">
                  Показать техническую причину
                </summary>
                <p className="mt-1 break-words rounded-lg bg-black/30 p-2 font-mono text-[10px] leading-relaxed">
                  {downloadErrorDetail}
                </p>
              </details>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={downloading || !report || report.verdict === 'unsupported'}
                onClick={() => void handleRetryCpu()}
                className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface-high px-3 text-[11px] font-semibold text-foreground disabled:opacity-45"
              >
                <RefreshCw className="h-3.5 w-3.5 text-acid" />
                Повторить загрузку (CPU)
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 pt-1">
          {isSelectedLoaded ? (
            <button
              type="button"
              onClick={() => {
                onReady?.(selectedModel);
                onClose();
              }}
              className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              <CheckCircle2 className="h-4 w-4" />
              Использовать {GEMMA_MODELS.find((m) => m.id === selectedModel)?.label}
              {loadedBackend ? ` (${loadedBackend.toUpperCase()})` : ''}
            </button>
          ) : downloadMode === 'fast-apk' && nativeApkAvailable ? (
            <button
              type="button"
              disabled={downloading || checking || !report || report.verdict === 'unsupported'}
              onClick={() => void handleFastBundleDownload()}
              className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:pointer-events-none disabled:opacity-45"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Archive className="h-4 w-4" />
              )}
              {bundleStatus?.installed
                ? 'Запустить из файлов приложения'
                : 'Быстро скачать и распаковать в APK'}
            </button>
          ) : (
            <button
              type="button"
              disabled={downloading || checking || !report || report.verdict === 'unsupported'}
              onClick={() => void handleDownload()}
              className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:pointer-events-none disabled:opacity-45"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Скачать и запустить
            </button>
          )}

          {loadedModel && !downloading && (
            <button
              type="button"
              onClick={() => void handleUnload()}
              className="m3-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-surface-high px-4 text-xs font-medium text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Выгрузить модель из памяти
            </button>
          )}

          {nativeApkAvailable && bundleStatus?.installed && !downloading && (
            <button
              type="button"
              onClick={() => void handleDeleteBundle()}
              className="m3-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 text-xs font-medium text-destructive hover:bg-destructive/20"
            >
              <Trash2 className="h-4 w-4" />
              Удалить распакованные файлы ({Math.round(bundleStatus.sizeBytes / (1024 * 1024))} МБ)
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
