import { auth } from '@/lib/firebase';
import type { GeneratedSite, LayoutType } from '@/lib/site-engine';

export interface BackendConfigStatus {
  yandexConfigured: boolean;
  hasApiKey: boolean;
  hasFolderId: boolean;
  configIssue?: string;
}

export async function fetchConfigStatus(): Promise<BackendConfigStatus> {
  try {
    const res = await fetch('/api/config-status');
    if (!res.ok) {
      return { yandexConfigured: false, hasApiKey: false, hasFolderId: false };
    }
    return (await res.json()) as BackendConfigStatus;
  } catch {
    return { yandexConfigured: false, hasApiKey: false, hasFolderId: false };
  }
}

export async function generateWithYandexGpt(params: {
  prompt: string;
  layout: LayoutType;
  refinement?: string;
  currentHtml?: string;
}): Promise<GeneratedSite> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Войдите в аккаунт, чтобы использовать YandexGPT.');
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
    html?: string;
    title?: string;
    slug?: string;
    screensCount?: number;
    modelUsed?: string;
  };

  if (!res.ok || !data.html) {
    const err = new Error(
      data.error || 'Не удалось сгенерировать сайт через YandexGPT.',
    ) as Error & { code?: string };
    err.code = data.code;
    throw err;
  }

  return {
    title: data.title || 'Новый проект',
    slug: data.slug || 'project.site',
    html: data.html,
    screensCount: data.screensCount || 4,
    engine: 'yandexgpt',
    layout: params.layout,
    modelUsed: data.modelUsed,
  };
}
