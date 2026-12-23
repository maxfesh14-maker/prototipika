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
  dtype: 'q4f16' | 'q4';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  generator: any;
}

let activeRuntime: LoadedGemmaRuntime | null = null;
const CACHED_MODEL_STORAGE_KEY = 'prototypika.gemma.cached.v1';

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

function markModelCached(modelKey: GemmaModelKey) {
  try {
    const prev = getCachedGemmaModels();
    if (!prev.includes(modelKey)) {
      window.localStorage.setItem(
        CACHED_MODEL_STORAGE_KEY,
        JSON.stringify([...prev, modelKey]),
      );
    }
  } catch {
    // Ignore storage issues
  }
}

export async function clearGemmaCache(): Promise<void> {
  if (activeRuntime?.generator && typeof activeRuntime.generator.dispose === 'function') {
    try {
      await activeRuntime.generator.dispose();
    } catch {
      // Ignore disposal error
    }
  }
  activeRuntime = null;

  try {
    window.localStorage.removeItem(CACHED_MODEL_STORAGE_KEY);
  } catch {
    // Ignore
  }

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open('transformers-cache');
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

  const gpu = nav && 'gpu' in nav ? (nav as unknown as { gpu?: { requestAdapter?: () => Promise<{ features?: Set<string>; limits?: { maxBufferSize?: number }; info?: { vendor?: string; architecture?: string; description?: string; device?: string } } | null> } }).gpu : undefined;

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
        const parts = [info?.vendor, info?.description || info?.architecture || info?.device].filter(Boolean);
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
        totalStorageGB = +(est.quota / (1024 ** 3)).toFixed(1);
        const used = typeof est.usage === 'number' ? est.usage : 0;
        freeStorageGB = +Math.max(0, (est.quota - used) / (1024 ** 3)).toFixed(2);
      }
    } catch {
      // Ignore storage estimate failure
    }
  }

  const hasWasm = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
  const isOnline = nav ? nav.onLine : true;

  const checks: DeviceCheckItem[] = [
    {
      id: 'webgpu',
      label: 'WebGPU (ускорение GPU)',
      value: hasWebGPU ? (gpuName || 'Доступен') : 'Нет поддержки',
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
      status:
        cpuCores === null
          ? 'warn'
          : cpuCores >= 6
            ? 'pass'
            : cpuCores >= 4
              ? 'warn'
              : 'warn',
      hint:
        cpuCores !== null && cpuCores >= 6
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
      deviceMemoryGB !== null && deviceMemoryGB >= 6 && (freeStorageGB === null || freeStorageGB >= 1.2)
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
    (deviceMemoryGB !== null && deviceMemoryGB >= 6) &&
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
    recommendedBackend: hasWebGPU ? 'webgpu' : 'wasm',
    recommendedModel,
    verdict,
    summary,
    checks,
  };
}

export async function downloadAndLoadGemma(
  modelKey: GemmaModelKey,
  report: GemmaDeviceReport,
  onProgress?: (p: GemmaDownloadProgress) => void,
): Promise<LoadedGemmaRuntime> {
  if (activeRuntime && activeRuntime.modelKey === modelKey) {
    onProgress?.({
      status: 'ready',
      percent: 100,
      message: 'Модель уже загружена в память.',
    });
    return activeRuntime;
  }

  const spec = GEMMA_MODELS.find((m) => m.id === modelKey) ?? GEMMA_MODELS[0];
  const backend: 'webgpu' | 'wasm' = report.hasWebGPU ? 'webgpu' : 'wasm';
  const dtype: 'q4f16' | 'q4' =
    backend === 'webgpu' && report.hasShaderF16
      ? 'q4f16'
      : modelKey === 'gemma-3-1b' && backend === 'webgpu'
        ? 'q4f16'
        : 'q4';

  onProgress?.({
    status: 'initiating',
    percent: 2,
    message: `Подготовка ${spec.label} (${backend.toUpperCase()}, ${dtype})…`,
  });

  if (activeRuntime?.generator && typeof activeRuntime.generator.dispose === 'function') {
    try {
      await activeRuntime.generator.dispose();
    } catch {
      // Ignore
    }
    activeRuntime = null;
  }

  const transformers = await import('@huggingface/transformers');
  transformers.env.allowLocalModels = false;
  transformers.env.useBrowserCache = true;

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
      const fileName = info.file || 'model';
      if (typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
        fileTotals.set(fileName, { loaded: info.loaded, total: info.total });
        let loadedSum = 0;
        let totalSum = 0;
        fileTotals.forEach((v) => {
          loadedSum += v.loaded;
          totalSum += v.total;
        });
        const percent = totalSum > 0 ? Math.min(99, Math.round((loadedSum / totalSum) * 100)) : 5;
        onProgress?.({
          status: 'downloading',
          file: fileName.split('/').pop(),
          percent,
          loadedMB: Math.round(loadedSum / (1024 * 1024)),
          totalMB: Math.round(totalSum / (1024 * 1024)),
          message: `Загрузка ${fileName.split('/').pop()}…`,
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

  markModelCached(modelKey);
  activeRuntime = { modelKey, backend, dtype, generator };

  onProgress?.({
    status: 'ready',
    percent: 100,
    message: `${spec.label} готова (${backend.toUpperCase()})`,
  });

  return activeRuntime;
}

function extractReplyAndHtml(raw: string): { reply: string; html?: string } {
  const htmlMatch = raw.match(/```html\s*([\s\S]*?)```/i);
  if (htmlMatch && /<!doctype|<html/i.test(htmlMatch[1])) {
    const html = htmlMatch[1].trim();
    const reply = raw.replace(htmlMatch[0], '').trim() || 'Собрал макет локально через Gemma.';
    return { reply, html };
  }
  const replyMarker = raw.match(/<<<REPLY>>>([\s\S]*?)(?:<<<HTML>>>([\s\S]*))?$/i);
  if (replyMarker) {
    const reply = (replyMarker[1] || '').trim() || 'Готово!';
    const htmlCandidate = (replyMarker[2] || '').trim();
    if (htmlCandidate && /<!doctype|<html/i.test(htmlCandidate)) {
      return { reply, html: htmlCandidate };
    }
    return { reply };
  }
  return { reply: raw.trim() };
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
    throw new Error('Локальная модель Gemma не загружена. Откройте настройки и нажмите «Скачать».');
  }

  const spec =
    GEMMA_MODELS.find((m) => m.id === activeRuntime!.modelKey) ?? GEMMA_MODELS[0];

  // Build smart local preview via deterministic engine when user asks to create/change a site,
  // and let Gemma respond naturally in Russian in parallel / as the conversational brain!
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
    // Avoid duplicating the current prompt if caller already included it in history
    last.content = currentUserText;
  } else {
    normalized.push({ role: 'user', content: currentUserText });
  }

  // Embed system prompt into the first user message (supported universally across Gemma 3 ONNX templates)
  if (normalized.length > 0 && normalized[0].role === 'user') {
    normalized[0] = {
      role: 'user',
      content: `${systemPrompt}\n\n${normalized[0].content}`,
    };
  }

  const output = await activeRuntime.generator(normalized, {
    max_new_tokens: wantsSiteChange ? Math.min(220, spec.maxNewTokens) : spec.maxNewTokens,
    do_sample: true,
    temperature: 0.7,
    top_p: 0.9,
  });

  let rawText = '';
  const generated = Array.isArray(output) ? output[0]?.generated_text : output?.generated_text;
  if (Array.isArray(generated)) {
    const last = generated[generated.length - 1];
    rawText = typeof last?.content === 'string' ? last.content : '';
  } else if (typeof generated === 'string') {
    rawText = generated;
  }

  const parsed = extractReplyAndHtml(rawText);
  const finalReply = parsed.reply || siteAttempt.reply;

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
}
