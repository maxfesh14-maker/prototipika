export interface GemmaBundleStatus {
  installed: boolean;
  modelId: string;
  variant: 'fp16' | 'q4f16' | null;
  sizeBytes: number;
  localBaseUrl: string | null;
  filesCount: number;
  source?: string;
}

export interface GemmaBundleProgress {
  stage: 'downloading' | 'extracting' | 'ready' | 'error';
  file?: string;
  percent: number;
  loadedMB?: number;
  totalMB?: number;
  message: string;
}

interface NativeGemmaBundlePlugin {
  getStatus(opts: { modelId: string }): Promise<GemmaBundleStatus>;
  downloadAndExtract(opts: {
    modelId: string;
    variant: 'fp16' | 'q4f16';
    archiveUrl: string;
    baseUrl: string;
    files: string[];
  }): Promise<{
    installed: boolean;
    source: string;
    sizeBytes: number;
    localBaseUrl: string;
  }>;
  deleteBundle(opts: { modelId: string }): Promise<{ deleted: boolean }>;
  cancel(): Promise<void>;
  addListener(
    eventName: 'gemmaBundleProgress',
    cb: (data: {
      stage?: string;
      file?: string;
      percent?: number;
      loadedBytes?: number;
      totalBytes?: number;
      message?: string;
    }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
}

interface CapacitorWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      GemmaBundle?: NativeGemmaBundlePlugin;
    };
  };
}

const CUSTOM_ARCHIVE_KEY = 'prototypika.gemma.archiveUrl.v1';
const DOWNLOAD_MODE_KEY = 'prototypika.gemma.downloadMode.v1';

export type GemmaDownloadMode = 'direct' | 'fast-apk';

export const GEMMA_270M_REPO_BASE =
  'https://huggingface.co/onnx-community/gemma-3-270m-it-ONNX/resolve/main/';

const GEMMA_270M_SHARED_FILES = [
  'added_tokens.json',
  'chat_template.jinja',
  'config.json',
  'generation_config.json',
  'special_tokens_map.json',
  'tokenizer.json',
  'tokenizer.model',
  'tokenizer_config.json',
];

export function getBundleFilesForVariant(variant: 'fp16' | 'q4f16'): string[] {
  return [
    ...GEMMA_270M_SHARED_FILES,
    variant === 'q4f16' ? 'onnx/model_q4f16.onnx' : 'onnx/model_fp16.onnx',
    variant === 'q4f16' ? 'onnx/model_q4f16.onnx_data' : 'onnx/model_fp16.onnx_data',
  ];
}

function getNativePlugin(): NativeGemmaBundlePlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as CapacitorWindow).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.GemmaBundle ?? null;
}

export function isNativeGemmaBundleAvailable(): boolean {
  return Boolean(getNativePlugin());
}

export function getDefaultBundleBaseUrl(): string {
  const fromEnv = import.meta.env?.VITE_GEMMA_BUNDLE_BASE_URL;
  return typeof fromEnv === 'string' ? fromEnv.trim().replace(/\/+$/, '') : '';
}

export function getDefaultArchiveUrl(
  modelId: string,
  variant: 'fp16' | 'q4f16',
): string {
  const custom = getCustomArchiveUrl();
  if (custom) return custom;
  const base = getDefaultBundleBaseUrl();
  if (!base) return '';
  return `${base}/${modelId}-${variant}.zip`;
}

export function getCustomArchiveUrl(): string {
  try {
    const raw = window.localStorage.getItem(CUSTOM_ARCHIVE_KEY) || '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function setCustomArchiveUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      window.localStorage.removeItem(CUSTOM_ARCHIVE_KEY);
      return;
    }
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      window.localStorage.setItem(CUSTOM_ARCHIVE_KEY, parsed.toString());
    }
  } catch {
    // Ignore invalid URLs
  }
}

export function getGemmaDownloadMode(): GemmaDownloadMode {
  if (!isNativeGemmaBundleAvailable()) return 'direct';
  try {
    const raw = window.localStorage.getItem(DOWNLOAD_MODE_KEY);
    if (raw === 'fast-apk' || raw === 'direct') return raw;
  } catch {
    // Ignore storage issues
  }
  return 'fast-apk';
}

export function setGemmaDownloadMode(mode: GemmaDownloadMode): void {
  try {
    window.localStorage.setItem(DOWNLOAD_MODE_KEY, mode);
  } catch {
    // Ignore storage issues
  }
}

export async function getInstalledGemmaBundle(
  modelId: string,
): Promise<GemmaBundleStatus | null> {
  const plugin = getNativePlugin();
  if (!plugin) return null;
  try {
    return await plugin.getStatus({ modelId });
  } catch {
    return null;
  }
}

export async function downloadAndExtractGemmaBundle(
  modelId: string,
  variant: 'fp16' | 'q4f16',
  onProgress?: (p: GemmaBundleProgress) => void,
): Promise<GemmaBundleStatus> {
  const plugin = getNativePlugin();
  if (!plugin) {
    throw new Error(
      'Быстрое скачивание архива доступно только в Android APK, собранном через GitHub Actions.',
    );
  }

  let listener: { remove: () => Promise<void> } | null = null;
  try {
    listener = await plugin.addListener('gemmaBundleProgress', (evt) => {
      const stage =
        evt.stage === 'extracting'
          ? 'extracting'
          : evt.stage === 'ready'
            ? 'ready'
            : evt.stage === 'error'
              ? 'error'
              : 'downloading';
      onProgress?.({
        stage,
        file: evt.file,
        percent: Math.max(0, Math.min(100, Math.round(evt.percent ?? 0))),
        loadedMB:
          typeof evt.loadedBytes === 'number'
            ? Math.round(evt.loadedBytes / (1024 * 1024))
            : undefined,
        totalMB:
          typeof evt.totalBytes === 'number' && evt.totalBytes > 0
            ? Math.round(evt.totalBytes / (1024 * 1024))
            : undefined,
        message:
          evt.message ||
          (stage === 'extracting'
            ? 'Распаковка архива в файлы приложения…'
            : 'Скачивание архива модели…'),
      });
    });

    const archiveUrl = getDefaultArchiveUrl(modelId, variant);
    const result = await plugin.downloadAndExtract({
      modelId,
      variant,
      archiveUrl,
      baseUrl: GEMMA_270M_REPO_BASE,
      files: getBundleFilesForVariant(variant),
    });

    onProgress?.({
      stage: 'ready',
      percent: 100,
      message:
        result.source === 'archive'
          ? 'Архив распакован в файлы приложения!'
          : 'Файлы модели сохранены в память приложения!',
    });

    return {
      installed: result.installed,
      modelId,
      variant,
      sizeBytes: result.sizeBytes,
      localBaseUrl: result.localBaseUrl,
      filesCount: getBundleFilesForVariant(variant).length,
      source: result.source,
    };
  } finally {
    if (listener) {
      try {
        await listener.remove();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}

export async function deleteGemmaBundle(modelId: string): Promise<void> {
  const plugin = getNativePlugin();
  if (!plugin) return;
  await plugin.deleteBundle({ modelId });
}

export async function cancelGemmaBundle(): Promise<void> {
  const plugin = getNativePlugin();
  if (!plugin) return;
  try {
    await plugin.cancel();
  } catch {
    // Ignore
  }
}
