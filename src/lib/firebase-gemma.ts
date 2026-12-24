import { app } from './firebase';
import { converseWithBuiltinEngine, type LayoutType } from './site-engine';

export type Gemma4Source = 'firebase-on-device' | 'firebase-hybrid' | 'onnx-direct';

export interface Gemma4CompatReport {
  hasPromptApi: boolean;
  promptApiStatus: 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'missing';
  hasWebGPU: boolean;
  hasShaderF16: boolean;
  deviceMemoryGB: number | null;
  isOnline: boolean;
  isAndroidWebView: boolean;
  onnxRecommended: boolean;
  firebaseOnDeviceReady: boolean;
  recommendedSource: Gemma4Source;
  summary: string;
}

export interface Gemma4Progress {
  percent: number;
  message: string;
  loadedMB?: number;
  totalMB?: number;
}

export const GEMMA4_ONNX_REPO = 'onnx-community/gemma-4-E2B-it-ONNX';
export const FIREBASE_AI_LOGIC_CONSOLE_URL =
  'https://console.firebase.google.com/project/ultimate-raceway-gc43l/ailogic';

interface LoadedOnnxGemma4 {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processor: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any;
  dtype: 'q4f16' | 'q4';
  device: 'webgpu' | 'wasm';
}

let activeOnnxGemma4: LoadedOnnxGemma4 | null = null;
let selectedSource: Gemma4Source = 'firebase-hybrid';
let isBusy = false;
let loadGen = 0;

export function hasSystemPromptApi(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    Boolean(
      (globalThis as unknown as { LanguageModel?: { availability?: unknown } })
        .LanguageModel,
    )
  );
}

export function getGemma4Source(): Gemma4Source {
  try {
    const raw = window.localStorage.getItem('prototypika.gemma4.source.v1');
    if (
      raw === 'firebase-on-device' ||
      raw === 'firebase-hybrid' ||
      raw === 'onnx-direct'
    ) {
      return raw;
    }
  } catch {
    // Ignore storage issues
  }
  return selectedSource;
}

export function setGemma4Source(source: Gemma4Source): void {
  selectedSource = source;
  try {
    window.localStorage.setItem('prototypika.gemma4.source.v1', source);
  } catch {
    // Ignore storage issues
  }
}

export function isGemma4OnnxLoaded(): boolean {
  return Boolean(activeOnnxGemma4);
}

export async function unloadGemma4(): Promise<void> {
  loadGen += 1;
  const current = activeOnnxGemma4;
  activeOnnxGemma4 = null;
  if (current?.model && typeof current.model.dispose === 'function') {
    try {
      await current.model.dispose();
    } catch {
      // Ignore lost WebGPU dispose errors
    }
  }
}

function detectAndroidWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /\bwv\b|; wv\)/i.test(navigator.userAgent);
}

export async function checkGemma4Compatibility(): Promise<Gemma4CompatReport> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const isOnline = nav ? nav.onLine : true;
  const isAndroidWebView = detectAndroidWebView();

  // Check system Prompt API (used under the hood by Firebase AI Logic on-device on Web)
  let hasPromptApi = false;
  let promptApiStatus: Gemma4CompatReport['promptApiStatus'] = 'missing';
  const lm =
    typeof globalThis !== 'undefined'
      ? (
          globalThis as unknown as {
            LanguageModel?: {
              availability?: () => Promise<string>;
            };
          }
        ).LanguageModel
      : undefined;

  if (lm && typeof lm.availability === 'function') {
    hasPromptApi = true;
    try {
      const avail = await lm.availability();
      if (avail === 'available' || avail === 'readily') {
        promptApiStatus = 'available';
      } else if (avail === 'downloadable' || avail === 'after-download') {
        promptApiStatus = 'downloadable';
      } else if (avail === 'downloading') {
        promptApiStatus = 'downloading';
      } else {
        promptApiStatus = 'unavailable';
      }
    } catch {
      promptApiStatus = 'unavailable';
    }
  }

  // Check WebGPU + shader-f16 for direct Gemma 4 E2B ONNX (3.2–3.7 GB)
  let hasWebGPU = false;
  let hasShaderF16 = false;
  const gpu =
    nav && 'gpu' in nav
      ? (
          nav as unknown as {
            gpu?: {
              requestAdapter?: () => Promise<{ features?: Set<string> } | null>;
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

  const firebaseOnDeviceReady =
    promptApiStatus === 'available' || promptApiStatus === 'downloadable';
  const onnxRecommended =
    hasWebGPU && (deviceMemoryGB === null ? false : deviceMemoryGB >= 8);

  let recommendedSource: Gemma4Source = 'firebase-hybrid';
  let summary = '';

  if (firebaseOnDeviceReady) {
    recommendedSource = 'firebase-on-device';
    summary =
      'Firebase AI Logic готов к локальному запуску через системную модель устройства (без скачивания 3.2 ГБ вручную).';
  } else if (onnxRecommended) {
    recommendedSource = 'onnx-direct';
    summary =
      'Найдены WebGPU и 8+ ГБ ОЗУ: можно скачать Gemma 4 E2B напрямую (~3.2 ГБ) либо использовать гибридный Firebase AI Logic.';
  } else if (isAndroidWebView) {
    recommendedSource = 'firebase-hybrid';
    summary =
      'В Android WebView системный Prompt API для Firebase on-device недоступен (нужен нативный AICore-мост или включённый Firebase AI Logic). Прямая Gemma 4 E2B требует 3.2–3.7 ГБ и 8+ ГБ ОЗУ.';
  } else {
    recommendedSource = 'firebase-hybrid';
    summary =
      'Firebase on-device ждёт системный Prompt API браузера; в гибридном режиме потребуется включённый Firebase AI Logic API в консоли проекта.';
  }

  return {
    hasPromptApi,
    promptApiStatus,
    hasWebGPU,
    hasShaderF16,
    deviceMemoryGB,
    isOnline,
    isAndroidWebView,
    onnxRecommended,
    firebaseOnDeviceReady,
    recommendedSource,
    summary,
  };
}

export type FirebaseGemmaErrorCode =
  | 'AI_LOGIC_DENIED'
  | 'PROMPT_API_MISSING'
  | 'ONNX_UNSUPPORTED'
  | 'GENERAL';

export function formatFirebaseGemmaError(error: unknown): {
  message: string;
  detail: string;
  code?: FirebaseGemmaErrorCode;
} {
  const raw =
    error instanceof Error
      ? error.message || error.name
      : typeof error === 'string'
        ? error
        : String(error ?? 'Unknown error');

  if (error instanceof Error && (error as Error & { isFriendly?: boolean }).isFriendly) {
    return {
      message: raw,
      detail: (error as Error & { detail?: string }).detail || raw,
      code: (error as Error & { code?: FirebaseGemmaErrorCode }).code,
    };
  }
  if (/local languagemodel api not available|languagemodel|no on-device|unavailable/i.test(raw)) {
    return {
      message:
        'В этом браузере или Android WebView нет встроенного Prompt API (AICore), поэтому локальный режим Firebase не поддерживается. Используйте «Гибрид (Firebase)», Gemma 3 270M (CPU fp16) или «Движок».',
      detail: raw,
      code: 'PROMPT_API_MISSING',
    };
  }
  if (/gatherblockquantized|matmulnbits/i.test(raw)) {
    return {
      message:
        'Квантизованный ONNX-граф Gemma 4 E2B не поддерживается на CPU (WASM). Используйте Gemma 3 270M (CPU fp16) или «Движок».',
      detail: raw,
      code: 'ONNX_UNSUPPORTED',
    };
  }
  if (/firebaseai|vertexai|api has not been used|not enabled|api-not-enabled|access_denied|403|permission/i.test(raw)) {
    return {
      message:
        'Облачный Firebase AI Logic (firebasevertexai.googleapis.com) вернул 403 ACCESS_DENIED. Возможны 2 причины: 1) API AI Logic не включён в Firebase Console (проект ultimate-raceway-gc43l); 2) Google ограничивает доступ по правам проекта или региону (без VPN). Пока используйте локальную Gemma 3 270M (CPU fp16) или «Движок».',
      detail: raw,
      code: 'AI_LOGIC_DENIED',
    };
  }
  if (/quota|429|resource-exhausted/i.test(raw)) {
    return {
      message: 'Временно исчерпана квота Firebase AI Logic. Попробуйте позже.',
      detail: raw,
      code: 'GENERAL',
    };
  }
  if (/offline|network|failed to fetch/i.test(raw)) {
    return {
      message: 'Нет подключения к интернету. Проверьте сеть и повторите попытку.',
      detail: raw,
      code: 'GENERAL',
    };
  }
  if (/out of memory|oom|aborted|rangeerror|device is lost|mapasync/i.test(raw)) {
    return {
      message:
        'Недостаточно памяти для Gemma 4 E2B (~3.2–3.7 ГБ). Выберите компактную Gemma 3 270M или Firebase AI Logic.',
      detail: raw,
      code: 'ONNX_UNSUPPORTED',
    };
  }
  return {
    message:
      'Не удалось получить ответ от Firebase Gemma 4. Проверьте настройки Firebase AI Logic или переключитесь на Gemma 3 270M / «Движок».',
    detail: raw,
    code: 'GENERAL',
  };
}

function makeFriendlyError(
  message: string,
  detail: string,
  code?: FirebaseGemmaErrorCode,
) {
  const err = new Error(message) as Error & {
    isFriendly: boolean;
    detail: string;
    code?: FirebaseGemmaErrorCode;
  };
  err.isFriendly = true;
  err.detail = detail;
  err.code = code;
  return err;
}

export async function downloadGemma4Onnx(
  report: Gemma4CompatReport,
  onProgress?: (p: Gemma4Progress) => void,
): Promise<void> {
  if (isBusy) {
    throw makeFriendlyError(
      'Gemma 4 сейчас занята. Дождитесь завершения текущего запроса.',
      'Busy lock active',
    );
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw makeFriendlyError(
      'Нет интернета для скачивания Gemma 4 E2B (~3.2–3.7 ГБ).',
      'navigator.onLine is false',
    );
  }
  if (!report.hasWebGPU) {
    throw makeFriendlyError(
      'Прямая Gemma 4 E2B (ONNX q4, ~3.2 ГБ) требует WebGPU — на CPU/WASM её квантизованные операции не поддерживаются. Выберите «Гибрид (Firebase)» или Gemma 3 270M (fp16).',
      'WebGPU adapter unavailable for Gemma 4 E2B ONNX',
    );
  }

  await unloadGemma4();
  const gen = ++loadGen;
  const device: 'webgpu' | 'wasm' = 'webgpu';
  const dtype: 'q4f16' | 'q4' = report.hasShaderF16 ? 'q4f16' : 'q4';

  try {
    onProgress?.({
      percent: 2,
      message: `Подготовка Gemma 4 E2B (${device.toUpperCase()}, ${dtype})…`,
    });

    const transformers = await import('@huggingface/transformers');
    // Direct Android download into memory — never store 3.2+ GB in browser Cache Storage
    transformers.env.allowLocalModels = false;
    transformers.env.useBrowserCache = false;
    transformers.env.useWasmCache = false;
    const wasmCfg = transformers.env.backends?.onnx?.wasm as
      | { proxy?: boolean; numThreads?: number }
      | undefined;
    if (wasmCfg) {
      wasmCfg.proxy = false;
      wasmCfg.numThreads =
        typeof globalThis !== 'undefined' && globalThis.crossOriginIsolated ? 4 : 1;
    }

    const processor = await transformers.AutoProcessor.from_pretrained(GEMMA4_ONNX_REPO);
    if (gen !== loadGen) return;

    const fileTotals = new Map<string, { loaded: number; total: number }>();
    const model = await transformers.Gemma4ForConditionalGeneration.from_pretrained(
      GEMMA4_ONNX_REPO,
      {
        dtype,
        device,
        progress_callback: (info: {
          file?: string;
          loaded?: number;
          total?: number;
          status?: string;
        }) => {
          if (gen !== loadGen) return;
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
              percent,
              loadedMB: Math.round(loadedSum / (1024 * 1024)),
              totalMB: Math.round(totalSum / (1024 * 1024)),
              message: `Скачивание ${shortName}…`,
            });
          } else if (info.status === 'ready') {
            onProgress?.({ percent: 99, message: 'Инициализация Gemma 4 E2B…' });
          }
        },
      },
    );

    if (gen !== loadGen) {
      if (model && typeof model.dispose === 'function') {
        try {
          await model.dispose();
        } catch {
          // Ignore
        }
      }
      return;
    }

    activeOnnxGemma4 = { processor, model, dtype, device };
    setGemma4Source('onnx-direct');
    onProgress?.({ percent: 100, message: `Gemma 4 E2B готова (${device.toUpperCase()})` });
  } catch (error) {
    const formatted = formatFirebaseGemmaError(error);
    throw makeFriendlyError(formatted.message, formatted.detail);
  }
}

export async function generateWithFirebaseGemma4({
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
  sourceLabel: string;
  updatedSite?: {
    title: string;
    slug: string;
    html: string;
    screensCount: number;
    engine: 'firebase-gemma';
    layout: LayoutType;
  };
}> {
  if (isBusy) {
    throw makeFriendlyError(
      'Gemma 4 ещё отвечает на предыдущий запрос. Подождите пару секунд.',
      'Concurrent request blocked',
    );
  }

  isBusy = true;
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
      ? `Ты русскоязычный ассистент конструктора сайтов «Прототипика». Пользователь изменил/создал сайт (формат: ${siteAttempt.layout}). Кратко (2–3 предложения) опиши по-русски результат и предложи 1 улучшение. Не пиши длинный HTML.`
      : `Ты русскоязычный ассистент приложения «Прототипика» (мобильный конструктор сайтов на Android). Отвечай кратко и по делу на русском языке (2–4 предложения).`;

    const source = getGemma4Source();
    let reply = '';
    let sourceLabel = 'Firebase Gemma 4';

    if (source === 'onnx-direct') {
      if (!activeOnnxGemma4) {
        throw makeFriendlyError(
          'Модель Gemma 4 E2B ещё не скачана. Нажмите на кнопку «Gemma 4» и выберите «Скачать E2B».',
          'activeOnnxGemma4 is null',
        );
      }
      const { processor, model } = activeOnnxGemma4;
      const messages = [
        { role: 'user', content: `${systemPrompt}\n\n${message.trim().slice(0, 600)}` },
      ];
      const prompt = processor.apply_chat_template(messages, {
        enable_thinking: false,
        add_generation_prompt: true,
      });
      const inputs = await processor(prompt);
      const output = await model.generate({
        ...inputs,
        max_new_tokens: wantsSiteChange ? 140 : 220,
        do_sample: true,
        temperature: 0.7,
      });
      const decoded = processor.batch_decode(output, { skip_special_tokens: true });
      const rawText = Array.isArray(decoded) ? String(decoded[0] ?? '') : String(decoded ?? '');
      reply = rawText.replace(/^[\s\S]*?(model|assistant)\s*[:\n]+/i, '').trim();
      sourceLabel = `Gemma 4 E2B (${activeOnnxGemma4.device.toUpperCase()})`;
    } else {
      const promptApiPresent = hasSystemPromptApi();
      if (source === 'firebase-on-device' && !promptApiPresent) {
        throw makeFriendlyError(
          'В этом Android WebView или браузере нет встроенного Prompt API (AICore). Переключите режим Gemma 4 на «Гибрид (Firebase)» или используйте Gemma 3 270M / «Движок».',
          'globalThis.LanguageModel is undefined in Android WebView',
          'PROMPT_API_MISSING',
        );
      }

      const { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } = await import(
        'firebase/ai'
      );
      const ai = getAI(app, { backend: new GoogleAIBackend() });

      // Skip on-device probing when Prompt API is absent so Firebase SDK doesn't throw AI/api-not-enabled
      const mode =
        source === 'firebase-on-device'
          ? InferenceMode.ONLY_ON_DEVICE
          : promptApiPresent
            ? InferenceMode.PREFER_ON_DEVICE
            : InferenceMode.ONLY_IN_CLOUD;

      const model =
        mode === InferenceMode.ONLY_IN_CLOUD
          ? getGenerativeModel(ai, {
              mode,
              inCloudParams: {
                model: 'gemini-2.5-flash',
                systemInstruction: systemPrompt,
              },
            })
          : getGenerativeModel(ai, {
              mode,
              inCloudParams: {
                model: 'gemini-2.5-flash',
                systemInstruction: systemPrompt,
              },
              onDeviceParams: {
                createOptions: {
                  initialPrompts: [
                    { role: 'system', content: [{ type: 'text', value: systemPrompt }] },
                  ],
                },
              },
            });

      const contextLines = history
        .slice(-4)
        .map((m) => `${m.role === 'user' ? 'Пользователь' : 'Ассистент'}: ${m.content}`)
        .join('\n');
      const fullPrompt = contextLines
        ? `${contextLines}\nПользователь: ${message.trim().slice(0, 800)}`
        : message.trim().slice(0, 800);

      const res = await model.generateContent(fullPrompt);
      reply = (res.response.text() || '').trim();
      sourceLabel =
        res.response.inferenceSource === 'on_device'
          ? 'Firebase · локально (on-device)'
          : 'Firebase · гибрид (облако)';
    }

    const finalReply = reply || siteAttempt.reply;

    if (siteAttempt.updatedSite) {
      return {
        reply: finalReply,
        suggestions: siteAttempt.suggestions,
        layout: siteAttempt.layout,
        sourceLabel,
        updatedSite: {
          ...siteAttempt.updatedSite,
          engine: 'firebase-gemma',
        },
      };
    }

    return {
      reply: finalReply,
      suggestions: siteAttempt.suggestions,
      layout: siteAttempt.layout,
      sourceLabel,
    };
  } catch (error) {
    const formatted = formatFirebaseGemmaError(error);
    throw makeFriendlyError(formatted.message, formatted.detail, formatted.code);
  } finally {
    isBusy = false;
  }
}
