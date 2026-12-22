import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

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
  prompt: z.string().trim().min(3, 'Опишите сайт хотя бы в нескольких словах').max(2000),
  layout: z.enum(['landing', 'dashboard', 'app', 'shop']).default('landing'),
  refinement: z.string().trim().max(1000).optional(),
  currentHtml: z.string().max(150000).optional(),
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
  const rawModelUri = cleanEnvValue(process.env.YANDEX_MODEL_URI);

  // Use the folder ID explicitly configured for this project.
  const folderId = DEFAULT_YANDEX_FOLDER_ID;
  let modelUri = `gpt://${folderId}/yandexgpt/latest`;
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
          `gpt://${folderId}/yandexgpt/latest`,
          `gpt://${folderId}/yandexgpt-5.1/latest`,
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/config-status', (_req: Request, res: Response) => {
    const cfg = resolveYandexConfig();
    res.json({
      yandexConfigured: cfg.yandexConfigured,
      hasApiKey: cfg.hasApiKey,
      hasFolderId: cfg.hasFolderId,
      configIssue: cfg.configIssue,
    });
  });

  app.post('/api/generate', async (req: Request, res: Response) => {
    const user = await verifyFirebaseIdToken(req);
    if (!user) {
      res.status(401).json({
        error: 'Войдите в аккаунт с подтверждённым email, чтобы генерировать сайты через YandexGPT.',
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

    const cfg = resolveYandexConfig();

    if (!cfg.hasApiKey) {
      res.status(503).json({
        error:
          'Переменная YANDEX_API_KEY не задана в Secrets. Добавьте ключ в настройках AI Studio или переключитесь на «Встроенный движок».',
        code: 'MISSING_CONFIG',
      });
      return;
    }

    if (!cfg.yandexConfigured || cfg.candidateModelUris.length === 0) {
      res.status(400).json({
        error:
          cfg.configIssue ||
          'Не задан корректный YANDEX_FOLDER_ID (или YANDEX_MODEL_URI) в Secrets. Укажите ID каталога Yandex Cloud без кавычек или переключитесь на «Встроенный движок».',
        code: 'MISSING_FOLDER_ID',
      });
      return;
    }

    const { prompt, layout, refinement, currentHtml } = parsed.data;

    const systemText = [
      'Ты опытный веб-дизайнер и фронтенд-разработчик. Твоя задача — сгенерировать ОДИН готовый к открытию HTML5-файл на русском языке.',
      'Жёсткие требования:',
      '1. Верни ТОЛЬКО валидный HTML-документ, начинающийся с <!doctype html> и заканчивающийся </html>. Никаких пояснений до или после кода, без markdown-обёрток ```.',
      '2. Используй встроенные <style> с современным адаптивным дизайном (CSS Grid, Flexbox, аккуратная типографика, мобильная адаптация @media, выразительная палитра, контрастные кнопки, без внешних битых картинок — используй SVG, градиенты и CSS-графику).',
      '3. Подключи минимальный чистый <script> для интерактива (мобильное меню, переключение вкладок/фильтров/FAQ, обработка форм с показом красивого сообщения вместо alert).',
      '4. НЕ используй localStorage, window.open, alert, confirm, внешние fetch-запросы.',
      '5. Пиши естественные, живые русские тексты без заглушек Lorem ipsum.',
      LAYOUT_HINTS[layout] || LAYOUT_HINTS.landing,
    ].join('\n');

    const userText = refinement && currentHtml
      ? `Исходное описание проекта: ${prompt}\n\nВнеси правки в существующий HTML согласно пожеланию: ${refinement}\n\nТекущий HTML (для контекста структуры, сокращён при необходимости):\n${currentHtml.slice(0, 12000)}\n\nВерни обновлённый полный HTML-документ.`
      : `Создай сайт по описанию: ${prompt}`;

    try {
      const authHeader = /^t1\./.test(cfg.apiKey)
        ? `Bearer ${cfg.apiKey}`
        : `Api-Key ${cfg.apiKey}`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      };

      let upstream: globalThis.Response | null = null;
      let usedModelUri = cfg.candidateModelUris[0];
      let lastErrText = '';

      for (const candidate of cfg.candidateModelUris) {
        usedModelUri = candidate;
        const resp = await fetch(
          'https://llm.api.cloud.yandex.net/foundationModels/v1/completion',
          {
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
          },
        );

        if (resp.ok) {
          upstream = resp;
          break;
        }

        lastErrText = await resp.text().catch(() => '');
        const isModelUriError =
          resp.status === 400 && /model_uri|model uri|model not found/i.test(lastErrText);

        if (!isModelUriError) {
          upstream = resp;
          break;
        }
        // Try next supported model alias for the same folder
      }

      if (!upstream || !upstream.ok) {
        const status = upstream?.status ?? 400;
        const modelPath = usedModelUri.split('/').slice(3).join('/') || 'unknown';
        const isPermissionOrAuth = status === 401 || status === 403;
        const logFn = isPermissionOrAuth ? console.warn : console.error;
        logFn(
          '[YandexGPT] upstream status:',
          status,
          'modelPath:',
          modelPath,
          lastErrText.slice(0, 300),
        );

        const isInvalidModelUri =
          status === 400 && /model_uri|model uri/i.test(lastErrText);
        const responseStatus = isInvalidModelUri
          ? 400
          : isPermissionOrAuth
            ? status
            : 502;
        res.status(responseStatus).json({
          error: isInvalidModelUri
            ? 'Yandex Cloud не принял modelUri. Проверьте YANDEX_FOLDER_ID (только ID каталога вида b1g..., без кавычек) и оставьте YANDEX_MODEL_URI пустым — либо укажите gpt://<folder_id>/yandexgpt/latest. Пока можно использовать «Встроенный движок».'
            : status === 403
              ? `Yandex Cloud отказал в доступе (403) к каталогу ${cfg.folderId}. В консоли Yandex Cloud выдайте сервисному аккаунту, которому принадлежит ключ, роль ai.languageModels.user на каталог ${cfg.folderId} (и проверьте scope yc.ai.languageModels.execute у ключа). Пока можно использовать «Встроенный движок».`
              : status === 401
                ? 'Yandex Cloud отклонил YANDEX_API_KEY (401). Проверьте, что ключ активен и скопирован в Secrets без лишних пробелов.'
                : `Ошибка YandexGPT (${status}). Попробуйте ещё раз или выберите «Встроенный движок».`,
          code: isInvalidModelUri
            ? 'INVALID_MODEL_URI'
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

      const html = extractHtmlDocument(rawText);
      const title = extractTitle(html, prompt);
      const slug = makeSlug(title);
      const screensCount = countSections(html);

      res.json({
        html,
        title,
        slug,
        screensCount,
        modelUsed: usedModelUri,
      });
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
