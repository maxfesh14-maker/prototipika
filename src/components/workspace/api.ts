import { auth } from '@/lib/firebase';
import type { GeneratedSite, LayoutType } from '@/lib/site-engine';

export interface BackendConfigStatus {
  aiConfigured: boolean;
  yandexConfigured: boolean;
  hasApiKey: boolean;
  hasFolderId: boolean;
  configIssue?: string;
  maintenance: {
    ai: boolean;
    yandexgpt: boolean;
  };
}

export async function fetchConfigStatus(): Promise<BackendConfigStatus> {
  try {
    const res = await fetch('/api/config-status');
    if (!res.ok) {
      return {
        aiConfigured: false,
        yandexConfigured: false,
        hasApiKey: false,
        hasFolderId: false,
        maintenance: { ai: true, yandexgpt: true },
      };
    }
    const data = (await res.json()) as Partial<BackendConfigStatus>;
    return {
      aiConfigured: Boolean(data.aiConfigured),
      yandexConfigured: Boolean(data.yandexConfigured),
      hasApiKey: Boolean(data.hasApiKey),
      hasFolderId: Boolean(data.hasFolderId),
      configIssue: data.configIssue,
      maintenance: {
        ai: data.maintenance?.ai ?? true,
        yandexgpt: data.maintenance?.yandexgpt ?? true,
      },
    };
  } catch {
    return {
      aiConfigured: false,
      yandexConfigured: false,
      hasApiKey: false,
      hasFolderId: false,
      maintenance: { ai: true, yandexgpt: true },
    };
  }
}

export interface ProviderChatResponse {
  reply: string;
  didUpdateSite: boolean;
  site?: GeneratedSite;
  modelUsed?: string;
}

export async function generateWithAiProvider(params: {
  provider: 'ai' | 'yandexgpt';
  prompt: string;
  layout: LayoutType;
  refinement?: string;
  currentHtml?: string;
  messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<ProviderChatResponse> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Войдите в аккаунт, чтобы создавать сайты с помощью ИИ.');
  }

  const idToken = await currentUser.getIdToken();
  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    reply?: string;
    didUpdateSite?: boolean;
    html?: string;
    title?: string;
    slug?: string;
    screensCount?: number;
    modelUsed?: string;
  };

  if (!res.ok) {
    const err = new Error(
      data.error || 'Не удалось получить ответ от ИИ. Попробуйте ещё раз.',
    ) as Error & { code?: string; status?: number };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }

  const hasHtml = Boolean(data.html && data.html.trim());
  const reply =
    (data.reply && data.reply.trim()) ||
    (hasHtml
      ? 'Готово! Собрал обновлённую версию сайта в предпросмотре справа.'
      : 'Готово! Чем ещё помочь с проектом?');

  if (!hasHtml) {
    return {
      reply,
      didUpdateSite: false,
      modelUsed: data.modelUsed,
    };
  }

  return {
    reply,
    didUpdateSite: true,
    modelUsed: data.modelUsed,
    site: {
      title: data.title || 'Новый проект',
      slug: data.slug || 'project.site',
      html: data.html!,
      screensCount: data.screensCount || 4,
      engine: params.provider,
      layout: params.layout,
      modelUsed: data.modelUsed,
    },
  };
}

export interface ProviderTestAttempt {
  endpoint: string;
  model: string;
  status: number;
  detail: string;
}

export interface ProviderTestResult {
  ok: boolean;
  provider: 'ai' | 'yandexgpt' | 'engine';
  status: number;
  latencyMs: number;
  endpoint?: string;
  folderId?: string;
  model?: string;
  reply?: string;
  error?: string;
  detail?: string;
  attempts?: ProviderTestAttempt[];
  availableModels?: string[];
  maintenance?: boolean;
}

export async function testAiProvider(
  provider: 'ai' | 'yandexgpt',
): Promise<ProviderTestResult> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      provider,
      status: 401,
      latencyMs: 0,
      error: 'Войдите в аккаунт, чтобы отправить проверку на сервер.',
    };
  }

  const startedAt = Date.now();
  try {
    const idToken = await currentUser.getIdToken();
    const res = await fetch('/api/test', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ provider }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<ProviderTestResult>;
    return {
      ok: Boolean(data.ok),
      provider,
      status: typeof data.status === 'number' ? data.status : res.status,
      latencyMs:
        typeof data.latencyMs === 'number' ? data.latencyMs : Date.now() - startedAt,
      endpoint: data.endpoint,
      folderId: data.folderId,
      model: data.model,
      reply: data.reply,
      error: data.error,
      detail: data.detail,
      attempts: data.attempts,
      availableModels: data.availableModels,
    };
  } catch (err) {
    return {
      ok: false,
      provider,
      status: 0,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : 'Не удалось связаться с сервером.',
    };
  }
}
