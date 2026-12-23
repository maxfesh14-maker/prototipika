export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback for Android WebView / iframes
    }
  }

  if (typeof document === 'undefined') return false;

  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    if (textarea && textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}

export function formatCloudError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let detail = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      detail = parsed.error;
    }
  } catch {
    // Not a wrapped JSON Firestore error
  }

  if (/offline|network|failed to get document because the client is offline/i.test(detail)) {
    return 'Нет подключения к интернету — изменения оставлены локально.';
  }
  if (/permission-denied|missing or insufficient permissions/i.test(detail)) {
    return 'Недостаточно прав для сохранения. Проверьте вход в аккаунт Google.';
  }
  if (/resource-exhausted|quota/i.test(detail)) {
    return 'Временно превышен лимит запросов к облаку. Попробуйте позже.';
  }
  if (/unauthenticated|token/i.test(detail)) {
    return 'Сессия истекла. Войдите в аккаунт Google снова.';
  }
  if (/invalid-argument|exceeds the maximum allowed size|maximum size/i.test(detail)) {
    return 'Проект слишком большой для облачной записи. Скачайте его как HTML.';
  }
  return detail || 'Не удалось сохранить изменения в облаке.';
}
