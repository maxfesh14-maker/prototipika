import { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  Flame,
  LogIn,
  LogOut,
  Moon,
  Package,
  Smartphone,
  Sparkles,
  Vibrate,
  Wrench,
  XCircle,
} from 'lucide-react';
import { GemmaSheet } from './gemma-sheet';
import { Gemma4Sheet } from './gemma4-sheet';
import { getLoadedGemmaModel, syncCachedGemmaModels } from '@/lib/local-gemma';
import { isGemma4OnnxLoaded } from '@/lib/firebase-gemma';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth-dialog';
import { PWAInstallButton } from '@/components/pwa-install';
import {
  ACCENT_OPTIONS,
  triggerHaptic,
  type AndroidPreferences,
} from '@/lib/android-settings';
import {
  downloadAndroidBuildGuide,
  downloadCapacitorConfig,
  downloadTwaManifest,
} from '@/lib/android-export';
import { APP_VERSION_CODE, APP_VERSION_NAME } from '@/lib/app-version';
import { fetchConfigStatus, type BackendConfigStatus } from '@/components/workspace/api';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQS = [
  {
    q: 'Как установить «Прототипику» на телефон Android?',
    a: 'Откройте прямую ссылку сайта в Chrome, Яндекс Браузере или Edge, затем нажмите «Установить» ниже или выберите в меню браузера ⋮ → «Установить приложение».',
  },
  {
    q: 'Как собрать настоящий .apk файл?',
    a: 'В разделе «Сборка Android APK» скачайте twa-manifest.json (для Bubblewrap) или capacitor.config.json (для Android Studio) и следуйте короткой инструкции.',
  },
  {
    q: 'Работает ли приложение без интернета?',
    a: 'Да. Оболочка кэшируется на устройстве, а встроенный «Движок» общается в чате и собирает HTML-прототипы прямо на телефоне.',
  },
  {
    q: 'Почему ИИ и YandexGPT отмечены как техработы?',
    a: 'Эти провайдеры временно отключены на уровне сервера до завершения настройки доступа. Встроенный движок работает без ограничений.',
  },
];

export function ProfileScreen({
  prefs,
  onChangePrefs,
  configStatus,
  onRefreshConfig,
}: {
  prefs: AndroidPreferences;
  onChangePrefs: (next: AndroidPreferences) => void;
  configStatus: BackendConfigStatus;
  onRefreshConfig: (next: BackendConfigStatus) => void;
}) {
  const { user, openAuth, signOutUser } = useAuth();
  const [testing, setTesting] = useState(false);
  const [gemmaOpen, setGemmaOpen] = useState(false);
  const [gemma4Open, setGemma4Open] = useState(false);
  const [, setGemmaTick] = useState(0);
  const gemmaLoaded = Boolean(getLoadedGemmaModel());
  const gemma4Loaded = isGemma4OnnxLoaded();
  const [diag, setDiag] = useState<{
    ok: boolean;
    latencyMs: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    void syncCachedGemmaModels();
  }, []);

  const runServerCheck = async () => {
    triggerHaptic(10, prefs.haptics);
    setTesting(true);
    setDiag(null);
    const start = Date.now();
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setDiag({
          ok: false,
          latencyMs: 0,
          message: 'Нет подключения к интернету. Встроенный движок продолжает работать локально.',
        });
        toast.error('Устройство офлайн');
        return;
      }
      const res = await fetch('/api/config-status');
      if (!res.ok) {
        throw new Error(`Сервер вернул статус ${res.status}`);
      }
      const status = await fetchConfigStatus();
      onRefreshConfig(status);
      setDiag({
        ok: true,
        latencyMs: Date.now() - start,
        message: 'Сервер отвечает. Встроенный движок готов к работе.',
      });
      toast.success('Проверка пройдена');
    } catch (error) {
      setDiag({
        ok: false,
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Нет ответа от сервера',
      });
      toast.error('Ошибка проверки сервера');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="a-fade-up mx-auto max-w-3xl space-y-6">
      {/* Account Card */}
      <section className="overflow-hidden rounded-[24px] border border-border bg-surface-container p-5">
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Профиль'}
                  className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-acid/15 text-lg font-bold text-acid">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-base font-semibold text-foreground">
                  {user.displayName || 'Пользователь'}
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {user.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10, prefs.haptics);
                void signOutUser();
              }}
              className="m3-press inline-flex h-11 items-center gap-2 rounded-2xl bg-surface-high px-4 text-sm font-medium text-foreground hover:bg-destructive/20 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              Выйти
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Аккаунт Google
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Войдите, чтобы сохранять проекты и историю чатов в облаке.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10, prefs.haptics);
                openAuth();
              }}
              className="m3-press inline-flex h-11 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
            >
              <LogIn className="h-4 w-4" />
              Войти
            </button>
          </div>
        )}
      </section>

      {/* Appearance & Android Controls */}
      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-muted-foreground">
          Оформление и отклик
        </h3>
        <div className="divide-y divide-border overflow-hidden rounded-[24px] border border-border bg-surface-container">
          {/* AMOLED Mode */}
          <button
            type="button"
            onClick={() => {
              const nextSurface = prefs.surface === 'amoled' ? 'obsidian' : 'amoled';
              triggerHaptic(10, prefs.haptics);
              onChangePrefs({ ...prefs, surface: nextSurface });
            }}
            className="m3-press flex min-h-[64px] w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-high text-foreground">
                <Moon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  AMOLED чёрный фон
                </div>
                <div className="text-xs text-muted-foreground">
                  Чистый #000000 для OLED-экранов Android
                </div>
              </div>
            </div>
            <span
              aria-hidden="true"
              className={cn(
                'flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors',
                prefs.surface === 'amoled' ? 'bg-primary' : 'bg-white/15',
              )}
            >
              <span
                className={cn(
                  'h-6 w-6 rounded-full bg-background shadow transition-transform',
                  prefs.surface === 'amoled' ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </span>
          </button>

          {/* Haptic Feedback */}
          <button
            type="button"
            onClick={() => {
              const next = !prefs.haptics;
              if (next) triggerHaptic(14, true);
              onChangePrefs({ ...prefs, haptics: next });
            }}
            className="m3-press flex min-h-[64px] w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-high text-foreground">
                <Vibrate className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  Виброотклик
                </div>
                <div className="text-xs text-muted-foreground">
                  Лёгкая вибрация при нажатии вкладок и кнопок
                </div>
              </div>
            </div>
            <span
              aria-hidden="true"
              className={cn(
                'flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors',
                prefs.haptics ? 'bg-primary' : 'bg-white/15',
              )}
            >
              <span
                className={cn(
                  'h-6 w-6 rounded-full bg-background shadow transition-transform',
                  prefs.haptics ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </span>
          </button>

          {/* Dynamic Accent Picker */}
          <div className="px-4 py-4">
            <div className="text-[15px] font-medium text-foreground">
              Акцент темы
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = prefs.accent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8, prefs.haptics);
                      onChangePrefs({ ...prefs, accent: opt.id });
                    }}
                    aria-pressed={active}
                    className={cn(
                      'm3-press flex min-h-[48px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-xs font-medium',
                      active
                        ? 'border-acid bg-acid/12 text-foreground'
                        : 'border-border bg-background/50 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: opt.swatch }}
                      aria-hidden="true"
                    />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Install & APK Export */}
      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-muted-foreground">
          Сборка Android APK
        </h3>
        <div className="divide-y divide-border overflow-hidden rounded-[24px] border border-border bg-surface-container">
          <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-acid/15 text-acid">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  Установить на Android
                </div>
                <div className="text-xs text-muted-foreground">
                  Запуск без адресной строки и офлайн-кэш
                </div>
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(10, prefs.haptics);
              downloadTwaManifest();
              toast.success('Скачан twa-manifest.json');
            }}
            className="m3-press flex min-h-[62px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-high text-foreground">
                <Package className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  Конфиг Bubblewrap (TWA)
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  twa-manifest.json · ru.prototypika.app
                </div>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(10, prefs.haptics);
              downloadCapacitorConfig();
              toast.success('Скачан capacitor.config.json');
            }}
            className="m3-press flex min-h-[62px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-high text-foreground">
                <FileCode2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  Конфиг Capacitor (Android Studio)
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  capacitor.config.json
                </div>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(10, prefs.haptics);
              downloadAndroidBuildGuide();
              toast.success('Скачана инструкция по сборке APK');
            }}
            className="m3-press flex min-h-[62px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.03]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-surface-high text-foreground">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-medium text-foreground">
                  Инструкция по сборке APK
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  ANDROID_BUILD_GUIDE.txt
                </div>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </div>
      </section>

      {/* Local Gemma Model */}
      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-muted-foreground">
          Локальная ИИ Gemma
        </h3>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10, prefs.haptics);
            setGemmaOpen(true);
          }}
          className="m3-press flex min-h-[68px] w-full items-center justify-between gap-3 rounded-[24px] border border-border bg-surface-container px-4 py-3.5 text-left hover:border-acid/45"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-acid/15 text-acid">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-medium text-foreground">
                Gemma 3 на устройстве
              </div>
              <div className="text-xs text-muted-foreground">
                {gemmaLoaded
                  ? 'Загружена в память Android'
                  : 'Скачать и запустить напрямую (544–763 МБ)'}
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-high px-3 py-1.5 text-xs font-medium text-acid">
            {gemmaLoaded ? 'Открыть' : 'Скачать'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(10, prefs.haptics);
            setGemma4Open(true);
          }}
          className="m3-press flex min-h-[68px] w-full items-center justify-between gap-3 rounded-[24px] border border-border bg-surface-container px-4 py-3.5 text-left hover:border-acid/45"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-acid/15 text-acid">
              <Flame className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-medium text-foreground">
                Gemma 4 · Firebase AI Logic
              </div>
              <div className="text-xs text-muted-foreground">
                {gemma4Loaded
                  ? 'Gemma 4 E2B загружена в память'
                  : '5-й режим: локально / гибрид Firebase или E2B (~3.2 ГБ)'}
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-high px-3 py-1.5 text-xs font-medium text-acid">
            {gemma4Loaded ? 'Открыть' : 'Настроить'}
          </span>
        </button>
      </section>

      {/* Diagnostics */}
      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-muted-foreground">
          Сервер и диагностика
        </h3>
        <div className="space-y-3 rounded-[24px] border border-border bg-surface-container p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-[13px]">
              <div className="font-medium text-foreground">Состояние режимов</div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>Движок: работает</span>
                <span>
                  Gemma: {gemmaLoaded ? 'активна' : 'не загружена'}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300/90">
                  <Wrench className="h-3 w-3" />
                  ИИ: {configStatus.maintenance?.ai ? 'техработы' : 'доступен'}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300/90">
                  <Wrench className="h-3 w-3" />
                  Yandex: {configStatus.maintenance?.yandexgpt ? 'техработы' : 'доступен'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void runServerCheck()}
              disabled={testing}
              className="m3-press inline-flex h-11 items-center gap-2 rounded-2xl bg-surface-high px-4 text-sm font-medium text-foreground hover:border-acid/50 hover:text-acid disabled:opacity-50"
            >
              <Activity className="h-4 w-4" />
              {testing ? 'Проверяю…' : 'Проверка'}
            </button>
          </div>

          {diag && (
            <div
              className={cn(
                'flex items-start gap-2.5 rounded-2xl p-3 text-xs leading-relaxed',
                diag.ok
                  ? 'bg-acid/10 text-foreground'
                  : 'bg-destructive/15 text-destructive',
              )}
            >
              {diag.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-acid" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span>{diag.message}</span>
                <span className="ml-2 font-mono text-[11px] opacity-75">
                  {diag.latencyMs} мс
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-2">
        <h3 className="px-1 text-sm font-semibold text-muted-foreground">
          Вопросы и ответы
        </h3>
        <div className="overflow-hidden rounded-[24px] border border-border bg-surface-container px-4">
          <Accordion type="single" collapsible>
            {FAQS.map((item, idx) => (
              <AccordionItem key={item.q} value={`faq-${idx}`} className="border-border">
                <AccordionTrigger className="py-4 text-left text-[14px] font-medium text-foreground hover:no-underline">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="pb-4 text-[13px] leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <div className="pb-2 text-center font-mono text-[11px] text-muted-foreground/70">
        Прототипика v{APP_VERSION_NAME} (сборка {APP_VERSION_CODE})
      </div>

      <GemmaSheet
        open={gemmaOpen}
        onClose={() => {
          setGemmaOpen(false);
          setGemmaTick((v) => v + 1);
        }}
        onReady={() => {
          setGemmaTick((v) => v + 1);
        }}
        hapticsEnabled={prefs.haptics}
      />

      <Gemma4Sheet
        open={gemma4Open}
        onClose={() => {
          setGemma4Open(false);
          setGemmaTick((v) => v + 1);
        }}
        onReady={() => {
          setGemmaTick((v) => v + 1);
          setGemma4Open(false);
        }}
        hapticsEnabled={prefs.haptics}
      />
    </div>
  );
}
