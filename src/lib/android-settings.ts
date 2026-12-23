export type AndroidSurface = 'obsidian' | 'amoled';
export type AndroidAccent = 'lime' | 'sky' | 'amber' | 'mint';

export interface AndroidPreferences {
  surface: AndroidSurface;
  accent: AndroidAccent;
  haptics: boolean;
}

const STORAGE_KEY = 'prototypika.android.prefs.v1';

const DEFAULT_PREFS: AndroidPreferences = {
  surface: 'obsidian',
  accent: 'lime',
  haptics: true,
};

export const ACCENT_OPTIONS: Array<{
  id: AndroidAccent;
  label: string;
  swatch: string;
}> = [
  { id: 'lime', label: 'Лайм', swatch: '#c8ff00' },
  { id: 'sky', label: 'Небо', swatch: '#42befa' },
  { id: 'amber', label: 'Янтарь', swatch: '#f9a825' },
  { id: 'mint', label: 'Мята', swatch: '#31e39d' },
];

export function loadAndroidPreferences(): AndroidPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AndroidPreferences>;
    return {
      surface: parsed.surface === 'amoled' ? 'amoled' : 'obsidian',
      accent:
        parsed.accent === 'sky' ||
        parsed.accent === 'amber' ||
        parsed.accent === 'mint' ||
        parsed.accent === 'lime'
          ? parsed.accent
          : 'lime',
      haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveAndroidPreferences(prefs: AndroidPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function applyAndroidPreferences(prefs: AndroidPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.surface = prefs.surface;
  root.dataset.accent = prefs.accent;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      prefs.surface === 'amoled' ? '#000000' : '#09090b',
    );
  }
}

export function triggerHaptic(durationMs = 10, enabled = true): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Vibration not permitted or unsupported
  }
}
