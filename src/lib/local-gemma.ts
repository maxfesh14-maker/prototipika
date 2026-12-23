import { converseWithBuiltinEngine, type LayoutType } from './site-engine';

export type GemmaModelKey = 'gemma-3-270m' | 'gemma-3-1b';

export interface GemmaModelSpec {
  id: GemmaModelKey;
  repoId: string;
  label: string;
  shortLabel: string;
  description: string;
  sizeLabelWebGPU: string;
  sizeLabelFallback: string;
  requiredStorageMB: number;
  recommendedRamGB: number;
  maxNewTokens: number;
}

export const GEMMA_MODELS: GemmaModelSpec[] = [
  {
    id: 'gemma-3-270m',
    repoId: 'onnx-community/gemma-3-270m-it-ONNX',
    label: 'Gemma 3 270M',
    shortLabel: '270M',
    description: 'Компактная модель для телефонов Android и быстрых ответов.',
    sizeLabelWebGPU: '~273 МБ',
    sizeLabelFallback: '~323 МБ',
    requiredStorageMB: 450,
    recommendedRamGB: 3,
    maxNewTokens: 520,
  },
  {
    id: 'gemma-3-1b',
    repoId: 'onnx-community/gemma-3-1b-it-ONNX',
    label: 'Gemma 3 1B',
    shortLabel: '1B',
    description: 'Умнее и лучше пишет по-русски и HTML. Нужен WebGPU и 6+ ГБ ОЗУ.',
    sizeLabelWebGPU: '~763 МБ',
    sizeLabelFallback: '~763 МБ',
    requiredStorageMB: 1100,
    recommendedRamGB: 6,
    maxNewTokens: 820,
  },
];

export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface DeviceCheckItem {
  id: string;
  label: string;
  value: string;
  status: CheckStatus;
  hint: string;
}

export type DeviceVerdict = 'ready' | 'limited' | 'unsupported';

export interface GemmaDeviceReport {
  checkedAt: string;
  hasWebGPU: boolean;
  hasShaderF16: boolean;
  gpuName: string | null;
  maxBufferMB: number | null;
  deviceMemoryGB: number | null;
  cpuCores: number | null;
  freeStorageGB: number | null;
  totalStorageGB: number | null;
  hasWasm: boolean;
  isOnline: boolean;
  recommendedBackend: 'webgpu' | 'wasm';
  recommendedModel: GemmaModelKey;
  verdict: DeviceVerdict;
  summary: string;
  checks: DeviceCheckItem[];
}

export interface GemmaDownloadProgress {
  status: 'initiating' | 'downloading' | 'loading' | 'ready' | 'error';
  file?: string;
  percent: number;
  loadedMB?: number;
  totalMB?: number;
  message: string;
}

interface LoadedGemmaRuntime {
  modelKey: GemmaModelKey;
  backend: 'webgpu' | 'wasm';
  dtype: 'q4f16' | 'q4' | 'q8';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  generator: any;
}

export type GemmaBackendPreference = 'auto' | 'webgpu' | 'wasm';

let activeRuntime: LoadedGemmaRuntime | null = null;
let isGemmaBusy = false;
let loadGeneration = 0;

const CACHED_MODEL_STORAGE_KEY = 'prototypika.gemma.cached.v1';
const BACKEND_PREF_KEY = 'prototypika.gemma.backend.v1';
const GPU_LOST_FLAG_KEY = 'prototypika.gemma.gpuLost.v1';
const TRANSFORMERS_CACHE_NAME = 'transformers-cache';

export function getGemmaBackendPreference(): GemmaBackendPreference {
  try {
    const raw = window.localStorage.getItem(BACKEND_PREF_KEY);
    if (raw === 'webgpu' || raw === 'wasm' || raw === 'auto') return raw;
  } catch {
    // Ignore storage issues
  }
  return 'auto';
}

export function setGemmaBackendPreference(pref: GemmaBackendPreference): void {
  try {
    window.localStorage.setItem(BACKEND_PREF_KEY, pref);
    if (pref === 'webgpu') {
      window.localStorage.removeItem(GPU_LOST_FLAG_KEY);
    }
  } catch {
    // Ignore
  }
}

export function didWebGpuLoseDevicePreviously(): boolean {
  try {
    return window.localStorage.getItem(GPU_LOST_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function markWebGpuLost(): void {
  try {
    window.localStorage.setItem(GPU_LOST_FLAG_KEY, '1');
  } catch {
    // Ignore
  }
}

function clearWebGpuLost(): void {
  try {
    window.localStorage.removeItem(GPU_LOST_FLAG_KEY);
  } catch {
    // Ignore
  }
}

function getRawErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name || 'Unknown error';
  }
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error ?? 'Unknown error');
  }
}

function isWebGpuDeviceLostError(error: unknown): boolean {
  const msg = getRawErrorMessage(error);
  return /device is lost|mapasync|gpubuffer|mapasyncstatus|shader-f16|out of memory|webgpu|adapter|requestdevice|ortrun|wgpu/i.test(
    msg,
  );
}

function isWasmQuantOpError(error: unknown): boolean {
  const msg = getRawErrorMessage(error);
  return /gatherblockquantized|matmulnbits|ortrun|not implemented|unsupported|invalid protobuf|failed to load|aborted|kernel/i.test(
    msg,
  );
}

function isMemoryOrAbortError(error: unknown): boolean {
  const msg = getRawErrorMessage(error);
  return /out of memory|oom|aborted|rangeerror|allocation failed|cannot allocate|array buffer|memory access out of bounds/i.test(
    msg,
  );
}

function isNetworkOrOfflineError(error: unknown): boolean {
  const msg = getRawErrorMessage(error);
  return /failed to fetch|networkerror|err_internet_disconnected|load failed|fetch failed|timeout|timed out|offline/i.test(
    msg,
  );
}

export interface FormattedGemmaError {
  message: string;
  detail: string;
}

export function formatGemmaError(error: unknown): FormattedGemmaError {
  const raw = getRawErrorMessage(error);
  if (error instanceof Error && (error as Error & { isFriendly?: boolean }).isFriendly) {
    return {
      message: raw,
      detail: (error as Error & { detail?: string }).detail || raw,
    };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine && isNetworkOrOfflineError(error)) {
    return {
      message:
        'Нет подключения к интернету. Для первой загрузки модели нужна сеть (после скачивания она работает офлайн).',
      detail: raw,
    };
  }
  if (isNetworkOrOfflineError(error)) {
    return {
      message:
        'Не удалось скачать файлы модели с Hugging Face. Проверьте интернет, VPN или попробуйте ещё раз.',
      detail: raw,
    };
  }
  if (/quotaexceeded|storage quota|disk full|insufficient storage/i.test(raw)) {
    return {
      message:
        'Недостаточно места в хранилище браузера. Удалите кэш моделей или освободите 0.5–1 ГБ на устройстве.',
      detail: raw,
    };
  }
  if (/securityerror|caches|access is denied/i.test(raw)) {
    return {
      message:
        'Браузер ограничил доступ к кэшу (режим инкогнито или WebView). Модель может не сохраниться после перезагрузки.',
      detail: raw,
    };
  }
  if (/sharedarraybuffer|cross-origin|crossoriginisolated/i.test(raw)) {
    return {
      message:
        'Многопоточный WASM недоступен в этом окне — переключите режим на CPU (однопоточный) или повторите попытку.',
      detail: raw,
    };
  }
  if (/device is lost|mapasync|gpubuffer|mapasyncstatus|wgpu/i.test(raw)) {
    return {
      message:
        'Видеочип (WebGPU) сбросил сессию или не хватило видеопамяти. Переключите режим запуска на CPU (WASM) и выберите Gemma 3 270M.',
      detail: raw,
    };
  }
  if (isMemoryOrAbortError(error)) {
    return {
      message:
        'Недостаточно оперативной памяти для запуска модели. Закройте лишние вкладки или выберите компактную Gemma 3 270M.',
      detail: raw,
    };
  }
  if (/\b(401|403)\b/.test(raw)) {
    return {
      message:
        'Сервер загрузки файлов отклонил запрос (401/403). Попробуйте позже или выберите встроенный «Движок».',
      detail: raw,
    };
  }
  if (/\b404\b/.test(raw)) {
    return {
      message:
        'Нужный файл модели не найден на сервере (404). Попробуйте сбросить кэш и повторить загрузку.',
      detail: raw,
    };
  }
  if (/\b(500|502|503|504)\b/.test(raw)) {
    return {
      message:
        'Сервер Hugging Face временно недоступен. Повторите попытку через пару минут.',
      detail: raw,
    };
  }
  if (isWasmQuantOpError(error)) {
    return {
      message:
        'Ошибка выполнения операции нейросети на этом устройстве. Попробуйте сбросить кэш или выбрать встроенный «Движок».',
      detail: raw,
    };
  }
  return {
    message:
      'Не удалось запустить локальную Gemma. Попробуйте сбросить кэш, выбрать CPU (WASM) или встроенный «Движок».',
    detail: raw,
  };
}

function makeFriendlyError(message: string, detail: string): Error & {
  isFriendly: boolean;
  detail: string;
} {
  const err = new Error(message) as Error & { isFriendly: boolean; detail: string };
  err.isFriendly = true;
  err.detail = detail;
  return err;
}

function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
}

export function getLoadedGemmaModel(): GemmaModelKey | null {
  return activeRuntime?.modelKey ?? null;
}

export function getLoadedGemmaBackend(): 'webgpu' | 'wasm' | null {
  return activeRuntime?.backend ?? null;
}

export function getCachedGemmaModels(): GemmaModelKey[] {
  try {
    const raw = window.localStorage.getItem(CACHED_MODEL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is GemmaModelKey => x === 'gemma-3-270m' || x === 'gemma-3-1b',
    );
  } catch {
    return [];
  }
}

function writeCachedModels(models: GemmaModelKey[]): void {
  try {
    if (models.length === 0) {
      window.localStorage.removeItem(CACHED_MODEL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CACHED_MODEL_STORAGE_KEY, JSON.stringify(models));
    }
  } catch {
    // Ignore storage issues
  }
}

function markModelCached(modelKey: GemmaModelKey) {
  const prev = getCachedGemmaModels();
  if (!prev.includes(modelKey)) {
    writeCachedModels([...prev, modelKey]);
  }
}

async function probeBrowserCache(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(TRANSFORMERS_CACHE_NAME);
    return Boolean(cache);
  } catch {
    return false;
  }
}

/**
 * Inspects actual Cache Storage entries and reconciles localStorage flags
 * so clearing site data in Android/Chrome never leaves stale "В кэше" badges.
 */
export async function syncCachedGemmaModels(): Promise<GemmaModelKey[]> {
  if (typeof caches === 'undefined') {
    return getCachedGemmaModels();
  }
  try {
    const cache = await caches.open(TRANSFORMERS_CACHE_NAME);
    const keys = await cache.keys();
    const urls = keys.map((req) => req.url.toLowerCase());
    const verified: GemmaModelKey[] = [];
    for (const spec of GEMMA_MODELS) {
      const repoNeedle = spec.repoId.toLowerCase();
      const hasWeights = urls.some(
        (u) => u.includes(repoNeedle) && (u.includes('.onnx') || u.includes('model_')),
      );
      if (hasWeights) {
        verified.push(spec.id);
      }
    }
    writeCachedModels(verified);
    return verified;
  } catch {
    return getCachedGemmaModels();
  }
}

async function disposeActiveRuntime(): Promise<void> {
  const rt = activeRuntime;
  activeRuntime = null;
  if (rt?.generator && typeof rt.generator.dispose === 'function') {
    try {
      await rt.generator.dispose();
    } catch {
      // Ignore disposal errors from lost WebGPU devices
    }
  }
}

export function cancelPendingGemmaLoad(): void {
  loadGeneration += 1;
}

export async function clearGemmaCache(): Promise<void> {
  loadGeneration += 1;
  await disposeActiveRuntime();
  writeCachedModels([]);
  clearWebGpuLost();

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(TRANSFORMERS_CACHE_NAME);
      const keys = await cache.keys();
      await Promise.all(
        keys
          .filter((req) => req.url.toLowerCase().includes('gemma'))
          .map((req) => cache.delete(req)),
      );
    } catch {
      // Cache API unavailable
    }
  }
}

export async function checkGemmaDeviceCompatibility(): Promise<GemmaDeviceReport> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  let hasWebGPU = false;
  let hasShaderF16 = false;
  let gpuName: string | null = null;
  let maxBufferMB: number | null = null;

  const gpu =
    nav && 'gpu' in nav
      ? (
          nav as unknown as {
            gpu?: {
              requestAdapter?: () => Promise<{
                features?: Set<string>;
                limits?: { maxBufferSize?: number };
                info?: {
                  vendor?: string;
                  architecture?: string;
                  description?: string;
                  device?: string;
                };
              } | null>;
            };
          }
        ).gpu
      : undefined;

  if (gpu && typeof gpu.requestAdapter === 'function') {
    try {
      const adapter = await gpu.requestAdapter();
      if (adapter) {
        hasWebGPU = true;
        hasShaderF16 = Boolean(adapter.features?.has?.('shader-f16'));
        if (adapter.limits?.maxBufferSize) {
          maxBufferMB = Math.round(adapter.limits.maxBufferSize / (1024 * 1024));
        }
        const info = adapter.info;
        const parts = [
          info?.vendor,
          info?.description || info?.architecture || info?.device,
        ].filter(Boolean);
        gpuName = parts.length > 0 ? parts.join(' ') : 'WebGPU адаптер';
      }
    } catch {
      hasWebGPU = false;
    }
  }

  const memRaw =
    nav && 'deviceMemory' in nav
      ? (nav as unknown as { deviceMemory?: number }).deviceMemory
      : undefined;
  const deviceMemoryGB = typeof memRaw === 'number' && memRaw > 0 ? memRaw : null;

  const coresRaw = nav?.hardwareConcurrency;
  const cpuCores = typeof coresRaw === 'number' && coresRaw > 0 ? coresRaw : null;

  let freeStorageGB: number | null = null;
  let totalStorageGB: number | null = null;
  if (nav?.storage && typeof nav.storage.estimate === 'function') {
    try {
      const est = await nav.storage.estimate();
      if (typeof est.quota === 'number' && est.quota > 0) {
        totalStorageGB = +(est.quota / 1024 ** 3).toFixed(1);
        const used = typeof est.usage === 'number' ? est.usage : 0;
        freeStorageGB = +Math.max(0, (est.quota - used) / 1024 ** 3).toFixed(2);
      }
    } catch {
      // Ignore storage estimate failure
    }
  }

  const hasWasm =
    typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
  const isOnline = nav ? nav.onLine : true;

  const checks: DeviceCheckItem[] = [
    {
      id: 'webgpu',
      label: 'WebGPU (ускорение GPU)',
      value: hasWebGPU ? gpuName || 'Доступен' : 'Нет поддержки',
      status: hasWebGPU ? 'pass' : hasWasm ? 'warn' : 'fail',
      hint: hasWebGPU
        ? hasShaderF16
          ? 'Поддерживается shader-f16 — оптимальный быстрый режим q4f16.'
          : 'WebGPU есть, будет использована квантизация q4.'
        : hasWasm
          ? 'Запустится через CPU/WASM (медленнее, лучше 270M).'
          : 'Нет ни WebGPU, ни WebAssembly.',
    },
    {
      id: 'ram',
      label: 'Оперативная память (ОЗУ)',
      value: deviceMemoryGB !== null ? `${deviceMemoryGB} ГБ` : 'Неизвестно',
      status:
        deviceMemoryGB === null
          ? 'warn'
          : deviceMemoryGB >= 6
            ? 'pass'
            : deviceMemoryGB >= 3
              ? 'warn'
              : 'fail',
      hint:
        deviceMemoryGB === null
          ? 'Браузер скрывает объём ОЗУ — рекомендуем начать с лёгкой Gemma 3 270M.'
          : deviceMemoryGB >= 6
            ? 'Достаточно для Gemma 3 270M и 1B.'
            : deviceMemoryGB >= 3
              ? 'Подойдёт лёгкая модель Gemma 3 270M.'
              : 'Мало ОЗУ — браузер может закрыть вкладку при запуске модели.',
    },
    {
      id: 'storage',
      label: 'Свободное место в кэше',
      value:
        freeStorageGB !== null
          ? `${freeStorageGB} ГБ${totalStorageGB ? ` из ${totalStorageGB}` : ''}`
          : 'Неизвестно',
      status:
        freeStorageGB === null
          ? 'warn'
          : freeStorageGB >= 1.2
            ? 'pass'
            : freeStorageGB >= 0.5
              ? 'warn'
              : 'fail',
      hint:
        freeStorageGB === null
          ? 'Не удалось измерить квоту кэша. Нужно ~0.4 ГБ для 270M.'
          : freeStorageGB >= 1.2
            ? 'Хватит и для 270M (~273 МБ), и для 1B (~763 МБ).'
            : freeStorageGB >= 0.5
              ? 'Хватит только для компактной Gemma 3 270M.'
              : 'Недостаточно свободного места для скачивания модели.',
    },
    {
      id: 'cpu',
      label: 'Процессор / потоки',
      value: cpuCores !== null ? `${cpuCores} ядра` : 'Неизвестно',
      status: cpuCores === null ? 'warn' : cpuCores >= 6 ? 'pass' : 'warn',
      hint:
        typeof globalThis !== 'undefined' && !globalThis.crossOriginIsolated
          ? 'Без COOP/COEP браузер использует 1 поток WASM для стабильности.'
          : cpuCores !== null && cpuCores >= 6
            ? 'Хорошая многопоточность для подготовки запросов.'
            : 'Для комфортной скорости лучше включить WebGPU (Chrome / Edge на Android).',
    },
  ];

  const storageBlocked = freeStorageGB !== null && freeStorageGB < 0.4;
  const ramBlocked = deviceMemoryGB !== null && deviceMemoryGB < 2;
  const runtimeBlocked = !hasWebGPU && !hasWasm;

  let verdict: DeviceVerdict = 'ready';
  let summary = '';

  if (runtimeBlocked || storageBlocked || ramBlocked) {
    verdict = 'unsupported';
    summary = runtimeBlocked
      ? 'Браузер не поддерживает ни WebGPU, ни WebAssembly. Используйте встроенный «Движок».'
      : storageBlocked
        ? 'Слишком мало свободного места в хранилище браузера для кэша модели.'
        : 'Слишком мало оперативной памяти (< 2 ГБ) для запуска Gemma в браузере.';
  } else if (hasWebGPU && (deviceMemoryGB === null || deviceMemoryGB >= 4)) {
    verdict = 'ready';
    summary =
      deviceMemoryGB !== null &&
      deviceMemoryGB >= 6 &&
      (freeStorageGB === null || freeStorageGB >= 1.2)
        ? 'Устройство отлично подходит для Gemma 3 270M и Gemma 3 1B с ускорением WebGPU.'
        : 'Устройство подходит для локальной Gemma 3 270M с ускорением WebGPU.';
  } else {
    verdict = 'limited';
    summary = hasWebGPU
      ? 'Подойдёт только компактная Gemma 3 270M — вкладка может работать медленнее под нагрузкой.'
      : 'WebGPU недоступен: модель можно запустить на CPU/WASM (только 270M), но ответы будут медленнее.';
  }

  const recommendedModel: GemmaModelKey =
    hasWebGPU &&
    hasShaderF16 &&
    !isMobileBrowser() &&
    deviceMemoryGB !== null &&
    deviceMemoryGB >= 6 &&
    (freeStorageGB === null || freeStorageGB >= 1.2)
      ? 'gemma-3-1b'
      : 'gemma-3-270m';

  return {
    checkedAt: new Date().toISOString(),
    hasWebGPU,
    hasShaderF16,
    gpuName,
    maxBufferMB,
    deviceMemoryGB,
    cpuCores,
    freeStorageGB,
    totalStorageGB,
    hasWasm,
    isOnline,
    recommendedBackend: hasWebGPU && !isMobileBrowser() ? 'webgpu' : 'wasm',
    recommendedModel,
    verdict,
    summary,
    checks,
  };
}

async function configureTransformersEnv(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transformers: any,
): Promise<boolean> {
  const env = transformers.env;
  env.allowLocalModels = false;
  const cacheOk = await probeBrowserCache();
  env.useBrowserCache = cacheOk;

  // Prevent SharedArrayBuffer errors & worker deadlocks when crossOriginIsolated is false
  const wasmCfg = env.backends?.onnx?.wasm as
    | { proxy?: boolean; numThreads?: number }
    | undefined;
  if (wasmCfg) {
    wasmCfg.proxy = false;
    const isolated =
      typeof globalThis !== 'undefined' && Boolean(globalThis.crossOriginIsolated);
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : 1;
    wasmCfg.numThreads = isolated ? Math.min(4, Math.max(1, cores)) : 1;
  }

  return cacheOk;
}

async function loadGemmaPipeline(
  spec: GemmaModelSpec,
  backend: 'webgpu' | 'wasm',
  dtype: 'q4f16' | 'q4' | 'q8',
  gen: number,
  onProgress?: (p: GemmaDownloadProgress) => void,
): Promise<LoadedGemmaRuntime> {
  await disposeActiveRuntime();

  onProgress?.({
    status: 'initiating',
    percent: 2,
    message: `Подготовка ${spec.label} (${backend.toUpperCase()}, ${dtype})…`,
  });

  const transformers = await import('@huggingface/transformers');
  const cacheAvailable = await configureTransformersEnv(transformers);

  if (gen !== loadGeneration) {
    throw makeFriendlyError('Загрузка отменена.', 'Cancelled by newer request');
  }

  const fileTotals = new Map<string, { loaded: number; total: number }>();

  const generator = await transformers.pipeline('text-generation', spec.repoId, {
    device: backend,
    dtype,
    progress_callback: (info: {
      status?: string;
      file?: string;
      progress?: number;
      loaded?: number;
      total?: number;
    }) => {
      if (gen !== loadGeneration) return;
      const fileName = info.file || 'model';
      const shortName = fileName.split('/').pop() || 'model';
      if (
        typeof info.loaded === 'number' &&
        typeof info.total === 'number' &&
        info.total > 0
      ) {
        fileTotals.set(fileName, { loaded: info.loaded, total: info.total });
        let loadedSum = 0;
        let totalSum = 0;
        fileTotals.forEach((v) => {
          loadedSum += v.loaded;
          totalSum += v.total;
        });
        const percent =
          totalSum > 0 ? Math.min(99, Math.round((loadedSum / totalSum) * 100)) : 5;
        onProgress?.({
          status: 'downloading',
          file: shortName,
          percent,
          loadedMB: Math.round(loadedSum / (1024 * 1024)),
          totalMB: Math.round(totalSum / (1024 * 1024)),
          message: `Загрузка ${shortName}…`,
        });
      } else if (info.status === 'ready') {
        onProgress?.({
          status: 'loading',
          percent: 99,
          message: 'Инициализация модели в памяти…',
        });
      }
    },
  });

  if (gen !== loadGeneration) {
    if (generator && typeof generator.dispose === 'function') {
      try {
        await generator.dispose();
      } catch {
        // Ignore
      }
    }
    throw makeFriendlyError('Загрузка отменена.', 'Cancelled after load completed');
  }

  if (cacheAvailable) {
    markModelCached(spec.id);
  }
  activeRuntime = { modelKey: spec.id, backend, dtype, generator };

  onProgress?.({
    status: 'ready',
    percent: 100,
    message: `${spec.label} готова (${backend.toUpperCase()}, ${dtype})`,
  });

  return activeRuntime;
}

interface LoadAttempt {
  spec: GemmaModelSpec;
  backend: 'webgpu' | 'wasm';
  dtype: 'q4f16' | 'q4' | 'q8';
  reason?: string;
}

export async function downloadAndLoadGemma(
  modelKey: GemmaModelKey,
  report: GemmaDeviceReport,
  onProgress?: (p: GemmaDownloadProgress) => void,
  backendPreference: GemmaBackendPreference = getGemmaBackendPreference(),
): Promise<LoadedGemmaRuntime> {
  if (isGemmaBusy) {
    throw makeFriendlyError(
      'Gemma сейчас отвечает на сообщение. Дождитесь завершения и повторите.',
      'Concurrent load while inference active',
    );
  }

  const desiredBackend: 'webgpu' | 'wasm' =
    backendPreference === 'wasm'
      ? 'wasm'
      : backendPreference === 'webgpu'
        ? report.hasWebGPU
          ? 'webgpu'
          : 'wasm'
        : report.hasWebGPU && !didWebGpuLoseDevicePreviously() && !isMobileBrowser()
          ? 'webgpu'
          : 'wasm';

  if (
    activeRuntime &&
    activeRuntime.modelKey === modelKey &&
    activeRuntime.backend === desiredBackend
  ) {
    onProgress?.({
      status: 'ready',
      percent: 100,
      message: 'Модель уже загружена в память.',
    });
    return activeRuntime;
  }

  const verifiedCache = await syncCachedGemmaModels();
  const isCached = verifiedCache.includes(modelKey);
  if (!isCached && typeof navigator !== 'undefined' && !navigator.onLine) {
    throw makeFriendlyError(
      'Нет интернета для первой загрузки Gemma. Подключитесь к сети или используйте встроенный «Движок».',
      'navigator.onLine is false and model is not cached',
    );
  }

  const spec = GEMMA_MODELS.find((m) => m.id === modelKey) ?? GEMMA_MODELS[0];
  const smallSpec = GEMMA_MODELS[0];

  const attempts: LoadAttempt[] = [];
  if (desiredBackend === 'webgpu') {
    if (report.hasShaderF16) {
      attempts.push({ spec, backend: 'webgpu', dtype: 'q4f16' });
      attempts.push({
        spec,
        backend: 'webgpu',
        dtype: 'q4',
        reason: 'shader-f16 не запустился — пробую WebGPU q4…',
      });
    } else {
      attempts.push({ spec, backend: 'webgpu', dtype: 'q4' });
    }
    attempts.push({
      spec: smallSpec,
      backend: 'wasm',
      dtype: 'q4',
      reason: 'WebGPU недоступен или перегружен — переключаю на CPU (WASM q4)…',
    });
    attempts.push({
      spec: smallSpec,
      backend: 'wasm',
      dtype: 'q8',
      reason: 'WASM q4 не поддерживается — пробую совместимый CPU (q8)…',
    });
  } else {
    attempts.push({ spec, backend: 'wasm', dtype: 'q4' });
    if (spec.id === 'gemma-3-1b') {
      attempts.push({
        spec: smallSpec,
        backend: 'wasm',
        dtype: 'q4',
        reason: 'Не хватило ресурсов для 1B на CPU — пробую компактную Gemma 3 270M…',
      });
    }
    attempts.push({
      spec: smallSpec,
      backend: 'wasm',
      dtype: 'q8',
      reason: 'WASM q4 не поддерживается — пробую совместимый CPU (q8)…',
    });
  }

  const gen = ++loadGeneration;
  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (i > 0 && attempt.reason) {
      onProgress?.({
        status: 'initiating',
        percent: 5,
        message: attempt.reason,
      });
    }
    try {
      return await loadGemmaPipeline(
        attempt.spec,
        attempt.backend,
        attempt.dtype,
        gen,
        onProgress,
      );
    } catch (error) {
      lastError = error;
      if (gen !== loadGeneration) {
        throw error;
      }
      // Do not loop on offline/network errors (wait for user to reconnect)
      if (isNetworkOrOfflineError(error) && !navigator.onLine) {
        break;
      }
      if (attempt.backend === 'webgpu' && isWebGpuDeviceLostError(error)) {
        markWebGpuLost();
      }
    }
  }

  const formatted = formatGemmaError(lastError);
  throw makeFriendlyError(formatted.message, formatted.detail);
}

function cleanSpecialTokens(raw: string): string {
  return raw
    .replace(/<start_of_turn>\s*(model|assistant|user)?\s*/gi, '')
    .replace(/<end_of_turn>/gi, '')
    .replace(/<(bos|eos|pad|image_soft_token|start_of_image|end_of_image)>/gi, '')
    .replace(/^\s*(model|assistant)\s*[:\n]+\s*/i, '')
    .trim();
}

function isUsableReply(text: string): boolean {
  if (!text || text.length < 2) return false;
  // Reject outputs consisting solely of replacement characters or punctuation
  const meaningful = text.replace(/[\uFFFD\s\p{P}\p{S}]/gu, '');
  return meaningful.length >= 2;
}

function extractReplyAndHtml(raw: string): { reply: string; html?: string } {
  const cleaned = cleanSpecialTokens(raw);
  const htmlMatch = cleaned.match(/```html\s*([\s\S]*?)```/i);
  if (htmlMatch && /<!doctype|<html/i.test(htmlMatch[1])) {
    const html = htmlMatch[1].trim();
    const reply =
      cleanSpecialTokens(cleaned.replace(htmlMatch[0], '')) ||
      'Собрал макет локально через Gemma.';
    return { reply, html };
  }
  const replyMarker = cleaned.match(/<<<REPLY>>>([\s\S]*?)(?:<<<HTML>>>([\s\S]*))?$/i);
  if (replyMarker) {
    const reply = cleanSpecialTokens(replyMarker[1] || '') || 'Готово!';
    const htmlCandidate = (replyMarker[2] || '').trim();
    if (htmlCandidate && /<!doctype|<html/i.test(htmlCandidate)) {
      return { reply, html: htmlCandidate };
    }
    return { reply };
  }
  return { reply: cleaned };
}

export async function generateWithLocalGemma({
  message,
  currentPrompt,
  currentLayout,
  currentTitle,
  currentSlug,
  currentHtml,
  history,
}: {
  message: string;
  currentPrompt: string;
  currentLayout: LayoutType;
  currentTitle: string;
  currentSlug: string;
  currentHtml: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  reply: string;
  suggestions: string[];
  layout: LayoutType;
  updatedSite?: {
    title: string;
    slug: string;
    html: string;
    screensCount: number;
    engine: 'gemma';
    layout: LayoutType;
  };
}> {
  if (!activeRuntime) {
    throw makeFriendlyError(
      'Локальная модель Gemma не загружена. Откройте настройки и нажмите «Скачать».',
      'activeRuntime is null',
    );
  }
  if (isGemmaBusy) {
    throw makeFriendlyError(
      'Gemma ещё обрабатывает предыдущий запрос. Подождите пару секунд.',
      'Concurrent OrtRun blocked',
    );
  }

  isGemmaBusy = true;
  try {
    const siteAttempt = converseWithBuiltinEngine({
      message,
      currentPrompt,
      currentLayout,
      currentTitle,
      currentSlug,
      currentHtml,
    });

    const wantsSiteChange = Boolean(siteAttempt.updatedSite);

    const systemPrompt = wantsSiteChange
      ? `Ты дружелюбный русскоязычный ассистент-конструктор сайтов в приложении «Прототипика». Пользователь только что попросил изменить или создать сайт (формат: ${siteAttempt.layout}). Кратко (2–3 предложения) ответь по-русски, что именно ты сделал и предложи 1 идею для улучшения. Не пиши длинный HTML-код.`
      : `Ты дружелюбный русскоязычный ассистент в приложении «Прототипика» (мобильный конструктор сайтов). Отвечай кратко, по делу и на русском языке (2–4 предложения).`;

    // Gemma 3 Jinja chat_template strictly requires alternating user/assistant/user/assistant/...
    // and must start with 'user' and end with 'user'.
    const normalized: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    for (const item of history.slice(-6)) {
      const content = item.content.trim().slice(0, 400);
      if (!content) continue;
      if (normalized.length === 0 && item.role !== 'user') continue;
      const prev = normalized[normalized.length - 1];
      if (prev && prev.role === item.role) {
        prev.content = `${prev.content}\n${content}`.slice(0, 600);
      } else {
        normalized.push({ role: item.role, content });
      }
    }

    const currentUserText = message.trim().slice(0, 600);
    const last = normalized[normalized.length - 1];
    if (last && last.role === 'user') {
      last.content = currentUserText;
    } else {
      normalized.push({ role: 'user', content: currentUserText });
    }

    // Embed system prompt into the first user message (universally supported across Gemma 3 ONNX)
    if (normalized.length > 0 && normalized[0].role === 'user') {
      normalized[0] = {
        role: 'user',
        content: `${systemPrompt}\n\n${normalized[0].content}`,
      };
    }

    const runInference = async (runtime: LoadedGemmaRuntime): Promise<string> => {
      const spec =
        GEMMA_MODELS.find((m) => m.id === runtime.modelKey) ?? GEMMA_MODELS[0];
      const tokenBudget =
        runtime.backend === 'wasm'
          ? wantsSiteChange
            ? 110
            : 150
          : isMobileBrowser()
            ? wantsSiteChange
              ? 140
              : 200
            : wantsSiteChange
              ? Math.min(200, spec.maxNewTokens)
              : Math.min(340, spec.maxNewTokens);

      const output = await runtime.generator(normalized, {
        max_new_tokens: tokenBudget,
        do_sample: true,
        temperature: 0.7,
        top_p: 0.9,
      });

      const generated = Array.isArray(output)
        ? output[0]?.generated_text
        : output?.generated_text;
      if (Array.isArray(generated)) {
        const lastMsg = generated[generated.length - 1];
        return typeof lastMsg?.content === 'string' ? lastMsg.content : '';
      }
      return typeof generated === 'string' ? generated : '';
    };

    let rawText = '';
    let fallbackNote = '';
    const gen = ++loadGeneration;

    try {
      rawText = await runInference(activeRuntime);
    } catch (firstError) {
      const current = activeRuntime;
      if (
        current &&
        current.backend === 'webgpu' &&
        (isWebGpuDeviceLostError(firstError) || isMemoryOrAbortError(firstError))
      ) {
        markWebGpuLost();
        try {
          const wasmRuntime = await loadGemmaPipeline(GEMMA_MODELS[0], 'wasm', 'q4', gen);
          rawText = await runInference(wasmRuntime);
          fallbackNote =
            '\n\n(WebGPU потерял видеопамять — автоматически переключил Gemma на стабильный CPU/WASM.)';
        } catch (secondError) {
          if (isWasmQuantOpError(secondError) || isMemoryOrAbortError(secondError)) {
            const q8Runtime = await loadGemmaPipeline(GEMMA_MODELS[0], 'wasm', 'q8', gen);
            rawText = await runInference(q8Runtime);
            fallbackNote =
              '\n\n(Автоматически переключил Gemma на совместимый режим CPU q8.)';
          } else {
            throw secondError;
          }
        }
      } else if (
        current &&
        current.backend === 'wasm' &&
        (current.dtype === 'q4' || current.modelKey === 'gemma-3-1b') &&
        (isWasmQuantOpError(firstError) || isMemoryOrAbortError(firstError))
      ) {
        const q8Runtime = await loadGemmaPipeline(GEMMA_MODELS[0], 'wasm', 'q8', gen);
        rawText = await runInference(q8Runtime);
        fallbackNote =
          '\n\n(Автоматически переключил Gemma на совместимый режим CPU q8.)';
      } else {
        throw firstError;
      }
    }

    const parsed = extractReplyAndHtml(rawText);
    const baseReply = isUsableReply(parsed.reply) ? parsed.reply : siteAttempt.reply;
    const finalReply = `${baseReply}${fallbackNote}`;

    if (parsed.html) {
      return {
        reply: finalReply,
        suggestions: ['Сделай светлее', 'Добавь отзывы', 'Добавь контакты'],
        layout: siteAttempt.layout,
        updatedSite: {
          title: siteAttempt.updatedSite?.title || currentTitle || 'Проект Gemma',
          slug: siteAttempt.updatedSite?.slug || currentSlug || 'gemma.site',
          html: parsed.html,
          screensCount: siteAttempt.updatedSite?.screensCount || 5,
          engine: 'gemma',
          layout: siteAttempt.layout,
        },
      };
    }

    if (siteAttempt.updatedSite) {
      return {
        reply: finalReply,
        suggestions: siteAttempt.suggestions,
        layout: siteAttempt.layout,
        updatedSite: {
          ...siteAttempt.updatedSite,
          engine: 'gemma',
        },
      };
    }

    return {
      reply: finalReply,
      suggestions: siteAttempt.suggestions,
      layout: siteAttempt.layout,
    };
  } catch (error) {
    const formatted = formatGemmaError(error);
    throw makeFriendlyError(formatted.message, formatted.detail);
  } finally {
    isGemmaBusy = false;
  }
}
