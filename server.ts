import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Code-level maintenance switch for external AI providers.
// Flip to `false` once keys/permissions are configured and verified.
const PROVIDER_MAINTENANCE: Record<'ai' | 'yandexgpt', boolean> = {
  ai: true,
  yandexgpt: true,
};

// Load Firebase public config only to verify Firebase Auth ID tokens via Identity Toolkit.
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
      apiKey?: string;
    };
    firebaseApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    firebaseApiKey = '';
  }
}

const generateSchema = z.object({
  provider: z.enum(['ai', 'yandexgpt']).default('ai'),
  prompt: z.string().trim().min(1, 'Напишите сообщение или описание сайта').max(2000),
  layout: z.enum(['landing', 'dashboard', 'app', 'shop']).default('landing'),
  refinement: z.string().trim().max(1500).optional(),
  currentHtml: z.string().max(150000).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      }),
    )
    .max(20)
    .optional(),
});

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(req: Request): Promise<VerifiedUser | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192 || !firebaseApiKey) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.emailVerified) return null;
    return {
      uid: user.localId,
      email: user.email ?? '',
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function extractHtmlDocument(raw: string): string {
  let cleaned = raw.trim();
  // Strip wrapping markdown code fences if the model included them
  const fenceMatch = cleaned.match(/^```(?:html)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  } else {
    const innerMatch = cleaned.match(/```html\s*([\s\S]*?)\s*```/i);
    if (innerMatch) {
      cleaned = innerMatch[1].trim();
    }
  }

  const doctypeIdx = cleaned.search(/<!doctype\s+html/i);
  if (doctypeIdx > 0) {
    cleaned = cleaned.slice(doctypeIdx);
  }
  const htmlEndIdx = cleaned.search(/<\/html>/i);
  if (htmlEndIdx !== -1) {
    cleaned = cleaned.slice(0, htmlEndIdx + 7);
  }

  if (!/<html[\s>]/i.test(cleaned)) {
    cleaned = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Сгенерированный сайт</title>
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #09090b; color: #f4f4f5; padding: 32px; line-height: 1.6; }
  </style>
</head>
<body>
${cleaned}
</body>
</html>`;
  }

  // Enforce Firestore payload boundary
  return cleaned.slice(0, 190000);
}

function parseConversationalResponse(raw: string): {
  reply: string;
  html?: string;
} {
  const trimmed = raw.trim();
  const replyMarker = '<<<REPLY>>>';
  const htmlMarker = '<<<HTML>>>';

  if (trimmed.includes(replyMarker)) {
    const afterReply = trimmed.slice(trimmed.indexOf(replyMarker) + replyMarker.length);
    const htmlIdx = afterReply.indexOf(htmlMarker);
    if (htmlIdx !== -1) {
      const reply = afterReply.slice(0, htmlIdx).trim().slice(0, 3500);
      const htmlRaw = afterReply.slice(htmlIdx + htmlMarker.length).trim();
      const hasDoc = /<!doctype\s+html|<html[\s>]/i.test(htmlRaw);
      return {
        reply: reply || 'Готово! Обновил прототип в предпросмотре.',
        html: hasDoc ? extractHtmlDocument(htmlRaw) : undefined,
      };
    }
    return {
      reply: afterReply.trim().slice(0, 3500) || 'Готово! Чем ещё помочь с проектом?',
      html: undefined,
    };
  }

  if (trimmed.includes(htmlMarker)) {
    const [before, after] = trimmed.split(htmlMarker);
    const reply = before.trim().slice(0, 3500);
    const hasDoc = /<!doctype\s+html|<html[\s>]/i.test(after || '');
    return {
      reply: reply || 'Готово! Собрал обновлённый вариант сайта.',
      html: hasDoc ? extractHtmlDocument(after) : undefined,
    };
  }

  // Fallback: model returned pure HTML directly
  if (/<!doctype\s+html|<html[\s>]/i.test(trimmed)) {
    return {
      reply: 'Готово! Обновил сайт в окне предпросмотра справа. Можем доработать цвета, тексты или добавить новые блоки.',
      html: extractHtmlDocument(trimmed),
    };
  }

  // Fallback: model returned a purely conversational reply
  return {
    reply: trimmed.slice(0, 3500),
    html: undefined,
  };
}

function extractTitle(html: string, fallbackPrompt: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match?.[1]?.replace(/\s+/g, ' ').trim();
  if (title && title.length >= 2 && title.length <= 100) {
    return title;
  }
  const firstSentence = fallbackPrompt.split(/[.!?\n]/)[0]?.trim() || 'Новый проект';
  return firstSentence.length > 60 ? `${firstSentence.slice(0, 57)}…` : firstSentence;
}

function makeSlug(title: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh',
    з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
    п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
    ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  const translit = title
    .toLowerCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${translit || 'project'}.site`;
}

function countSections(html: string): number {
  const matches = html.match(/<(section|header|footer|main|article)\b/gi);
  return Math.max(1, Math.min(24, matches ? matches.length : 4));
}

const LAYOUT_HINTS: Record<string, string> = {
  landing:
    'Собери современный продающий лендинг: шапка с навигацией и CTA, выразительный hero-блок, преимущества, каталог/примеры, тарифы или цены, отзывы, FAQ с интерактивным аккордеоном, форма заявки и футер.',
  dashboard:
    'Собери интерфейс SaaS-дашборда: боковое меню (адаптивное на мобильных), верхняя панель с поиском, 4 KPI-карточки, SVG-график или полосы прогресса, интерактивная таблица с фильтром, модальное окно создания записи.',
  app:
    'Собери прототип веб-приложения: навигация по вкладкам/экранам (переключение через JS без перезагрузки), главный рабочий экран, карточки элементов, рабочая форма/корзина или список задач, уведомления.',
  shop:
    'Собери интернет-магазин / каталог: шапка с корзиной, hero-баннер акции, фильтр категорий, сетка товаров с ценами и кнопкой «В корзину», выдвижная корзина с подсчётом суммы и оформлением заказа.',
};

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  let out = value.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  while (
    out.length >= 2 &&
    ((out.startsWith('"') && out.endsWith('"')) ||
      (out.startsWith("'") && out.endsWith("'")))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

const DEFAULT_YANDEX_FOLDER_ID = 'b1gvr3lfar3q9ojgnqjb';
const FOLDER_ID_RE = /^[a-z0-9]{10,40}$/i;
const MODEL_URI_RE =
  /^gpt:\/\/([a-z0-9]{10,40})\/([a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)?)$/i;
const MODEL_PATH_RE = /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)?$/;

function resolveYandexConfig() {
  const apiKey = cleanEnvValue(process.env.YANDEX_API_KEY);
  const rawFolderId = cleanEnvValue(process.env.YANDEX_FOLDER_ID);
  const rawModelUri = cleanEnvValue(process.env.YANDEX_MODEL_URI);

  const folderId = FOLDER_ID_RE.test(rawFolderId)
    ? rawFolderId
    : DEFAULT_YANDEX_FOLDER_ID;
  let modelUri = `gpt://${folderId}/yandexgpt-5.1`;
  let configIssue: string | undefined;

  if (rawModelUri) {
    const uriMatch = rawModelUri.match(MODEL_URI_RE);
    if (uriMatch) {
      modelUri = `gpt://${folderId}/${uriMatch[2]}`;
    } else if (
      MODEL_PATH_RE.test(rawModelUri) &&
      !/^(my_|your_)/i.test(rawModelUri)
    ) {
      modelUri = `gpt://${folderId}/${rawModelUri}`;
    }
  }

  const finalHasValidFolder = FOLDER_ID_RE.test(folderId);
  const finalHasValidModelUri = MODEL_URI_RE.test(modelUri);

  if (!apiKey) {
    configIssue = 'Не задана переменная YANDEX_API_KEY в Secrets.';
  }

  const candidateModelUris = finalHasValidModelUri
    ? Array.from(
        new Set([
          modelUri,
          `gpt://${folderId}/yandexgpt-5.1`,
          `gpt://${folderId}/yandexgpt-5-pro`,
          `gpt://${folderId}/aliceai-llm`,
          `gpt://${folderId}/yandexgpt-5.1/latest`,
          `gpt://${folderId}/yandexgpt/latest`,
          `gpt://${folderId}/yandexgpt-lite/latest`,
        ]),
      )
    : [];

  return {
    apiKey,
    folderId: finalHasValidFolder ? folderId : '',
    modelUri: finalHasValidModelUri ? modelUri : '',
    yandexConfigured: Boolean(apiKey && finalHasValidModelUri),
    hasApiKey: Boolean(apiKey),
    hasFolderId: finalHasValidFolder,
    configIssue,
    candidateModelUris,
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const key = cleanEnvValue(process.env.GEMINI_API_KEY);
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function resolveYandexEndpoints(): string[] {
  const defaults = [
    'https://ai.api.cloud.yandex.net/foundationModels/v1/completion',
    'https://llm.api.cloud.yandex.net/foundationModels/v1/completion',
  ];
  const raw = cleanEnvValue(process.env.YANDEX_API_URL);
  if (!raw) return defaults;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return defaults;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return defaults;
    }
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = '/foundationModels/v1/completion';
    }
    return [parsed.toString()];
  } catch {
    return defaults;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/config-status', (_req: Request, res: Response) => {
    const cfg = resolveYandexConfig();
    const aiConfigured =
      !PROVIDER_MAINTENANCE.ai && Boolean(cleanEnvValue(process.env.GEMINI_API_KEY));
    const yandexConfigured =
      !PROVIDER_MAINTENANCE.yandexgpt && cfg.yandexConfigured;
    res.json({
      aiConfigured,
      yandexConfigured,
      hasApiKey: cfg.hasApiKey,
      hasFolderId: cfg.hasFolderId,
      configIssue: cfg.configIssue,
      maintenance: PROVIDER_MAINTENANCE,
    });
  });

  app.post('/api/generate', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({
        error: 'Войдите в аккаунт с подтверждённым email, чтобы генерировать сайты с помощью ИИ.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    const parsed = generateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Некорректные параметры запроса.',
        code: 'BAD_REQUEST',
      });
      return;
    }

    const { provider, prompt, layout, refinement, currentHtml, messages } = parsed.data;

    if (PROVIDER_MAINTENANCE[provider]) {
      res.status(503).json({
        error:
          'Этот режим временно на технических работах. Используйте встроенный «Движок» — он работает сразу и общается в чате.',
        code: 'MAINTENANCE',
        maintenance: true,
      });
      return;
    }
    const latestMessage = (refinement?.trim() || prompt).trim();
    const historyBlock =
      messages && messages.length > 0
        ? `\n\nНедавний контекст переписки:\n${messages
            .slice(-10)
            .map((m) => `${m.role === 'user' ? 'Пользователь' : 'Ассистент'}: ${m.content.slice(0, 500)}`)
            .join('\n')}`
        : '';

    const systemText = [
      'Ты дружелюбный русскоязычный веб-дизайнер и разработчик в конструкторе сайтов «Прототипика».',
      'Ты общаешься с пользователем в чате и параллельно собираешь/дорабатываешь готовый HTML5-сайт.',
      'Строгий формат ответа:',
      '<<<REPLY>>>',
      'Живой, понятный и лаконичный ответ пользователю на русском (2–4 предложения: что ты сделал, какие блоки/цвета обновил или задай уточняющий вопрос, если пользователь просто общается).',
      '<<<HTML>>>',
      '<!doctype html>...</html> (ОДИН полностью валидный HTML5-документ, без markdown-обёрток ```).',
      'Правила:',
      '1. Если пользователь просто здоровается, советуется или задаёт вопрос без просьбы создать/изменить сайт — верни ТОЛЬКО блок <<<REPLY>>> без <<<HTML>>>.',
      '2. Если пользователь просит создать сайт, поменять дизайн, цвета, тексты, разделы или исправить что-то — верни И <<<REPLY>>>, И полный обновлённый <<<HTML>>>.',
      '3. Внутри HTML используй встроенные <style> с современным адаптивным дизайном (CSS Grid, Flexbox, мобильная адаптация @media, SVG/градиенты вместо внешних битых картинок).',
      '4. Подключи минимальный чистый <script> для интерактива (вкладки, фильтры, FAQ, формы с красивым уведомлением вместо alert). НЕ используй localStorage, window.open, alert, confirm, внешние fetch.',
      '5. Пиши естественные русские тексты без Lorem ipsum.',
      LAYOUT_HINTS[layout] || LAYOUT_HINTS.landing,
    ].join('\n');

    const userText = currentHtml
      ? `Текущее описание проекта: ${prompt}${historyBlock}\n\nНовое сообщение пользователя: ${latestMessage}\n\nТекущий HTML (сокращён при необходимости):\n${currentHtml.slice(0, 14000)}\n\nОтветь по формату <<<REPLY>>> (и при необходимости обнови <<<HTML>>>).`
      : `Первое описание проекта: ${prompt}${historyBlock}\n\nСообщение пользователя: ${latestMessage}\n\nОтветь по формату <<<REPLY>>> (и если пора собирать сайт, добавь <<<HTML>>> с полным HTML-документом).`;

    // Primary AI provider that works reliably for all clients without Yandex Cloud IAM setup
    if (provider === 'ai') {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Ключ GEMINI_API_KEY не найден на сервере. Проверьте Settings → Secrets или используйте «Встроенный движок».',
          code: 'MISSING_CONFIG',
        });
        return;
      }

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: userText,
          system_instruction: systemText,
          store: false,
        });

        const rawText = interaction.output_text;
        if (!rawText || !rawText.trim()) {
          res.status(502).json({
            error: 'ИИ вернул пустой ответ. Уточните описание и попробуйте снова.',
            code: 'EMPTY_RESPONSE',
          });
          return;
        }

        const parsedReply = parseConversationalResponse(rawText);
        if (parsedReply.html) {
          const title = extractTitle(parsedReply.html, prompt);
          const slug = makeSlug(title);
          const screensCount = countSections(parsedReply.html);
          res.json({
            reply: parsedReply.reply,
            didUpdateSite: true,
            html: parsedReply.html,
            title,
            slug,
            screensCount,
            engine: 'ai',
            modelUsed: 'gemini-helium',
          });
        } else {
          res.json({
            reply: parsedReply.reply,
            didUpdateSite: false,
            engine: 'ai',
            modelUsed: 'gemini-helium',
          });
        }
        return;
      } catch (error) {
        const sdkErr = error as {
          status?: number;
          statusCode?: number;
          body?: string;
          message?: string;
        };
        const status =
          typeof sdkErr?.status === 'number'
            ? sdkErr.status
            : typeof sdkErr?.statusCode === 'number'
              ? sdkErr.statusCode
              : undefined;
        const bodyText = typeof sdkErr?.body === 'string' ? sdkErr.body : '';
        const message = error instanceof Error ? error.message : String(error);
        const combined = `${status ?? ''} ${message} ${bodyText}`;

        const isPermissionDenied =
          status === 403 || /PERMISSION_DENIED|ACCESS_DENIED/i.test(combined);
        const isInvalidKey =
          status === 400 && /API_KEY_INVALID|invalid api key/i.test(combined);
        const isQuota =
          status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(combined);
        const isNotFound = status === 404 || /NOT_FOUND/i.test(combined);

        let detail = message;
        if (bodyText) {
          try {
            const parsedBody = JSON.parse(bodyText) as
              | Array<{ error?: { status?: string; message?: string } }>
              | { error?: { status?: string; message?: string } };
            const errObj = Array.isArray(parsedBody)
              ? parsedBody[0]?.error
              : parsedBody?.error;
            if (errObj?.message || errObj?.status) {
              detail = `${errObj.status ?? ''} ${errObj.message ?? ''}`.trim();
            }
          } catch {
            detail = bodyText.slice(0, 200);
          }
        }

        console.warn('[AI Generate] upstream status:', status ?? 'unknown', detail.slice(0, 240));

        if (isPermissionDenied) {
          res.status(403).json({
            error:
              'Gemini API отклонил запрос с ошибкой доступа (403 PERMISSION_DENIED). Проверьте ключ GEMINI_API_KEY в Settings → Secrets (выберите действующий ключ с доступом к Gemini API) или временно используйте «Встроенный движок».',
            code: 'FORBIDDEN',
          });
          return;
        }
        if (isInvalidKey) {
          res.status(400).json({
            error:
              'Некорректный ключ GEMINI_API_KEY. Проверьте или обновите его в панели Settings → Secrets.',
            code: 'INVALID_API_KEY',
          });
          return;
        }
        if (isQuota) {
          res.status(429).json({
            error:
              'Превышен лимит запросов ИИ. Подождите немного, проверьте тариф ключа в Settings → Secrets или переключитесь на «Встроенный движок».',
            code: 'QUOTA_EXCEEDED',
          });
          return;
        }
        if (isNotFound) {
          res.status(404).json({
            error:
              'Выбранная модель ИИ недоступна. Попробуйте позже или переключитесь на «Встроенный движок».',
            code: 'MODEL_NOT_FOUND',
          });
          return;
        }

        res.status(502).json({
          error:
            'Не удалось получить ответ от ИИ. Попробуйте ещё раз или переключитесь на «Встроенный движок».',
          code: 'UPSTREAM_ERROR',
        });
        return;
      }
    }

    const cfg = resolveYandexConfig();

    if (!cfg.hasApiKey) {
      res.status(503).json({
        error:
          'Переменная YANDEX_API_KEY не задана в Secrets. Используйте «ИИ-генерацию» или «Встроенный движок».',
        code: 'MISSING_CONFIG',
      });
      return;
    }

    if (!cfg.yandexConfigured || cfg.candidateModelUris.length === 0) {
      res.status(400).json({
        error:
          cfg.configIssue ||
          'Не задан корректный YANDEX_FOLDER_ID (или YANDEX_MODEL_URI) в Secrets. Укажите ID каталога Yandex Cloud без кавычек или переключитесь на «ИИ-генерацию».',
        code: 'MISSING_FOLDER_ID',
      });
      return;
    }

    try {
      const authHeader = /^t1\./.test(cfg.apiKey)
        ? `Bearer ${cfg.apiKey}`
        : `Api-Key ${cfg.apiKey}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      };
      const yandexEndpoints = resolveYandexEndpoints();

      let upstream: globalThis.Response | null = null;
      let usedModelUri = cfg.candidateModelUris[0];
      let usedEndpoint = yandexEndpoints[0];
      let lastErrText = '';
      const triedModels = new Set<string>();

      outer: for (const endpoint of yandexEndpoints) {
        usedEndpoint = endpoint;
        for (const candidate of cfg.candidateModelUris) {
          usedModelUri = candidate;
          triedModels.add(candidate.split('/').slice(3).join('/'));
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              modelUri: candidate,
              completionOptions: {
                stream: false,
                temperature: 0.35,
                maxTokens: '4000',
              },
              messages: [
                { role: 'system', text: systemText },
                { role: 'user', text: userText },
              ],
            }),
            signal: AbortSignal.timeout(55000),
          });

          if (resp.ok) {
            upstream = resp;
            break outer;
          }

          upstream = resp;
          lastErrText = await resp.text().catch(() => '');

          const isNotFound = resp.status === 404;
          const isModelUriError =
            resp.status === 400 && /model_uri|model uri|model not found|not found/i.test(lastErrText);

          if (isNotFound || isModelUriError) {
            // Only jump immediately to the next endpoint if this looks like a non-JSON HTML/nginx route 404
            const looksLikeHtml404 =
              isNotFound && /^\s*</.test(lastErrText) && !/\{/.test(lastErrText);
            if (looksLikeHtml404) {
              continue outer;
            }
            continue;
          }
          break outer;
        }
      }

      if (!upstream || !upstream.ok) {
        const status = upstream?.status ?? 400;
        const modelPath = usedModelUri.split('/').slice(3).join('/') || 'unknown';
        const isPermissionOrAuth = status === 401 || status === 403;
        const logFn = isPermissionOrAuth || status === 404 ? console.warn : console.error;
        let endpointHost = 'yandex';
        try {
          endpointHost = new URL(usedEndpoint).host;
        } catch {
          endpointHost = 'yandex';
        }
        let upstreamDetail = '';
        if (lastErrText) {
          try {
            const errJson = JSON.parse(lastErrText) as {
              error?: { message?: string } | string;
              message?: string;
            };
            const msg =
              typeof errJson.error === 'object' && errJson.error?.message
                ? errJson.error.message
                : typeof errJson.error === 'string'
                  ? errJson.error
                  : errJson.message || '';
            upstreamDetail = msg.replace(/\s+/g, ' ').trim().slice(0, 180);
          } catch {
            upstreamDetail = lastErrText
              .replace(/<[^>]+>/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 120);
          }
        }
        logFn(
          '[YandexGPT] upstream status:',
          status,
          'endpoint:',
          usedEndpoint,
          'modelPath:',
          modelPath,
          lastErrText.slice(0, 300),
        );

        const isInvalidModelUri =
          status === 400 && /model_uri|model uri/i.test(lastErrText);
        const isNotFound = status === 404;
        const responseStatus = isInvalidModelUri
          ? 400
          : isPermissionOrAuth || isNotFound
            ? status
            : 502;
        const detailSuffix = upstreamDetail ? ` Ответ API: «${upstreamDetail}».` : '';
        const triedList = Array.from(triedModels).join(', ');
        res.status(responseStatus).json({
          error: isInvalidModelUri
            ? `Yandex Cloud не принял modelUri (${triedList}). Проверьте YANDEX_FOLDER_ID и оставьте YANDEX_MODEL_URI пустым.${detailSuffix}`
            : isNotFound
              ? `Yandex Cloud вернул 404 от ${endpointHost} (проверены модели: ${triedList}; каталог: ${cfg.folderId}).${detailSuffix} Проверьте YANDEX_FOLDER_ID, YANDEX_API_URL и оставьте YANDEX_MODEL_URI пустым.`
              : status === 403
                ? `Yandex Cloud отказал в доступе (403) к каталогу ${cfg.folderId}. В консоли Yandex Cloud выдайте сервисному аккаунту, которому принадлежит ключ, роль ai.languageModels.user на каталог ${cfg.folderId} (и проверьте scope yc.ai.languageModels.execute у ключа). Пока можно использовать «Встроенный движок».`
                : status === 401
                  ? 'Yandex Cloud отклонил YANDEX_API_KEY (401). Проверьте, что ключ активен и скопирован в Secrets без лишних пробелов.'
                  : `Ошибка YandexGPT (${status}).${detailSuffix} Попробуйте ещё раз или выберите «Встроенный движок».`,
          code: isInvalidModelUri
            ? 'INVALID_MODEL_URI'
            : isNotFound
              ? 'MODEL_NOT_FOUND'
              : status === 403
                ? 'FORBIDDEN'
                : status === 401
                  ? 'UNAUTHORIZED_KEY'
                  : 'UPSTREAM_ERROR',
        });
        return;
      }

      const payload = (await upstream.json()) as {
        result?: {
          alternatives?: Array<{ message?: { text?: string } }>;
        };
      };

      const rawText = payload.result?.alternatives?.[0]?.message?.text;
      if (!rawText || !rawText.trim()) {
        res.status(502).json({
          error: 'YandexGPT вернул пустой ответ. Уточните описание или попробуйте «Встроенный движок».',
          code: 'EMPTY_RESPONSE',
        });
        return;
      }

      const parsedReply = parseConversationalResponse(rawText);
      if (parsedReply.html) {
        const title = extractTitle(parsedReply.html, prompt);
        const slug = makeSlug(title);
        const screensCount = countSections(parsedReply.html);
        res.json({
          reply: parsedReply.reply,
          didUpdateSite: true,
          html: parsedReply.html,
          title,
          slug,
          screensCount,
          engine: 'yandexgpt',
          modelUsed: usedModelUri,
        });
      } else {
        res.json({
          reply: parsedReply.reply,
          didUpdateSite: false,
          engine: 'yandexgpt',
          modelUsed: usedModelUri,
        });
      }
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      console.error('[YandexGPT] request failed:', isTimeout ? 'timeout' : error);
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'YandexGPT не успел ответить за 55 секунд. Попробуйте упростить запрос или используйте «Встроенный движок».'
          : 'Не удалось соединиться с Yandex Cloud API. Проверьте сеть или используйте «Встроенный движок».',
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      });
    }
  });

  const testSchema = z.object({
    provider: z.enum(['ai', 'yandexgpt']).default('yandexgpt'),
  });

  function extractYandexErrDetail(rawText: string): string {
    if (!rawText) return '';
    try {
      const errJson = JSON.parse(rawText) as {
        error?: { message?: string } | string;
        message?: string;
      };
      const msg =
        typeof errJson.error === 'object' && errJson.error?.message
          ? errJson.error.message
          : typeof errJson.error === 'string'
            ? errJson.error
            : errJson.message || '';
      return msg.replace(/\s+/g, ' ').trim().slice(0, 200);
    } catch {
      return rawText
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);
    }
  }

  app.post('/api/test', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({
        ok: false,
        provider: 'ai',
        status: 401,
        latencyMs: 0,
        error: 'Войдите в аккаунт с подтверждённым email, чтобы запустить проверку.',
      });
      return;
    }

    const parsed = testSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        provider: 'ai',
        status: 400,
        latencyMs: 0,
        error: 'Некорректный параметр провайдера.',
      });
      return;
    }

    const { provider } = parsed.data;
    const startedAt = Date.now();

    if (PROVIDER_MAINTENANCE[provider]) {
      res.json({
        ok: false,
        provider,
        status: 503,
        latencyMs: 0,
        endpoint: 'maintenance',
        maintenance: true,
        error:
          'Этот режим временно находится на технических работах. Используйте «Движок».',
      });
      return;
    }

    if (provider === 'ai') {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(200).json({
          ok: false,
          provider: 'ai',
          status: 503,
          latencyMs: Date.now() - startedAt,
          error: 'Ключ GEMINI_API_KEY не найден на сервере.',
        });
        return;
      }

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          input: 'Ответь одним словом: ОК',
          store: false,
        });
        const reply = (interaction.output_text ?? '').trim().slice(0, 120);
        res.json({
          ok: Boolean(reply),
          provider: 'ai',
          status: 200,
          latencyMs: Date.now() - startedAt,
          endpoint: 'generativelanguage.googleapis.com',
          model: 'gemini-helium',
          reply: reply || '(пустой ответ)',
        });
        return;
      } catch (error) {
        const sdkErr = error as {
          status?: number;
          statusCode?: number;
          body?: string;
          message?: string;
        };
        const status =
          typeof sdkErr?.status === 'number'
            ? sdkErr.status
            : typeof sdkErr?.statusCode === 'number'
              ? sdkErr.statusCode
              : 502;
        const detail =
          extractYandexErrDetail(typeof sdkErr?.body === 'string' ? sdkErr.body : '') ||
          (error instanceof Error ? error.message : String(error)).slice(0, 200);
        res.json({
          ok: false,
          provider: 'ai',
          status,
          latencyMs: Date.now() - startedAt,
          endpoint: 'generativelanguage.googleapis.com',
          model: 'gemini-helium',
          error:
            status === 403
              ? 'Доступ запрещён (403 PERMISSION_DENIED). Проверьте GEMINI_API_KEY в Settings → Secrets.'
              : `Ошибка Gemini API (${status}).`,
          detail,
        });
        return;
      }
    }

    const cfg = resolveYandexConfig();
    if (!cfg.hasApiKey) {
      res.json({
        ok: false,
        provider: 'yandexgpt',
        status: 503,
        latencyMs: Date.now() - startedAt,
        folderId: cfg.folderId,
        error: 'Переменная YANDEX_API_KEY не задана в Secrets.',
      });
      return;
    }

    const authHeader = /^t1\./.test(cfg.apiKey)
      ? `Bearer ${cfg.apiKey}`
      : `Api-Key ${cfg.apiKey}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    };
    const yandexEndpoints = resolveYandexEndpoints();
    const attempts: Array<{
      endpoint: string;
      model: string;
      status: number;
      detail: string;
    }> = [];

    for (const endpoint of yandexEndpoints) {
      let host = endpoint;
      try {
        host = new URL(endpoint).host + new URL(endpoint).pathname;
      } catch {
        host = endpoint;
      }
      for (const candidate of cfg.candidateModelUris) {
        const modelPath = candidate.split('/').slice(3).join('/') || candidate;
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              modelUri: candidate,
              completionOptions: {
                stream: false,
                temperature: 0.1,
                maxTokens: '32',
              },
              messages: [{ role: 'user', text: 'Ответь одним словом: ОК' }],
            }),
            signal: AbortSignal.timeout(12000),
          });

          if (resp.ok) {
            const payload = (await resp.json()) as {
              result?: { alternatives?: Array<{ message?: { text?: string } }> };
            };
            const reply = (payload.result?.alternatives?.[0]?.message?.text ?? '')
              .trim()
              .slice(0, 120);
            res.json({
              ok: true,
              provider: 'yandexgpt',
              status: resp.status,
              latencyMs: Date.now() - startedAt,
              endpoint: host,
              folderId: cfg.folderId,
              model: modelPath,
              reply: reply || '(пустой ответ)',
              attempts,
            });
            return;
          }

          const rawErr = await resp.text().catch(() => '');
          attempts.push({
            endpoint: host,
            model: modelPath,
            status: resp.status,
            detail: extractYandexErrDetail(rawErr) || `HTTP ${resp.status}`,
          });

          if (resp.status === 401 || resp.status === 403) {
            res.json({
              ok: false,
              provider: 'yandexgpt',
              status: resp.status,
              latencyMs: Date.now() - startedAt,
              endpoint: host,
              folderId: cfg.folderId,
              model: modelPath,
              error:
                resp.status === 403
                  ? `Нет доступа (403) к каталогу ${cfg.folderId}.`
                  : 'Ключ YANDEX_API_KEY отклонён (401).',
              detail: extractYandexErrDetail(rawErr),
              attempts,
            });
            return;
          }
          if (resp.status !== 404 && resp.status !== 400) {
            break;
          }
        } catch (err) {
          attempts.push({
            endpoint: host,
            model: modelPath,
            status: 0,
            detail: err instanceof Error ? err.message.slice(0, 120) : 'Ошибка сети',
          });
        }
      }
    }

    // Attempt to discover available models via Yandex AI Studio OpenAI-compatible models list
    let availableModels: string[] = [];
    try {
      const modelsResp = await fetch('https://ai.api.cloud.yandex.net/v1/models', {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          'OpenAI-Project': cfg.folderId,
        },
        signal: AbortSignal.timeout(8000),
      });
      if (modelsResp.ok) {
        const modelsPayload = (await modelsResp.json()) as {
          data?: Array<{ id?: string }>;
        };
        availableModels = (modelsPayload.data ?? [])
          .map((item) => item.id)
          .filter((id): id is string => typeof id === 'string')
          .slice(0, 12);
      }
    } catch {
      availableModels = [];
    }

    const lastAttempt = attempts[attempts.length - 1];
    res.json({
      ok: false,
      provider: 'yandexgpt',
      status: lastAttempt?.status ?? 502,
      latencyMs: Date.now() - startedAt,
      endpoint: lastAttempt?.endpoint ?? yandexEndpoints[0],
      folderId: cfg.folderId,
      model: lastAttempt?.model ?? '',
      error:
        lastAttempt?.status === 404
          ? 'Yandex Cloud вернул 404 на все проверенные модели.'
          : `Проверка YandexGPT не прошла (${lastAttempt?.status ?? 'ошибка сети'}).`,
      detail: lastAttempt?.detail ?? '',
      attempts,
      availableModels: availableModels.length > 0 ? availableModels : undefined,
    });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server] unhandled error:', err.message);
    res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
