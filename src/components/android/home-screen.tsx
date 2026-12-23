import { useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Cloud,
  Cpu,
  FolderOpen,
  LayoutGrid,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  LAYOUT_OPTIONS,
  STARTER_TEMPLATES,
  type LayoutType,
} from '@/lib/site-engine';
import { type ProjectRecord } from '@/lib/projects';
import { type BackendConfigStatus } from '@/components/workspace/api';
import { triggerHaptic } from '@/lib/android-settings';

function formatShortDate(project: ProjectRecord): string {
  const millis = project.updatedAt?.toMillis?.();
  if (!millis) return 'только что';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(millis));
}

export function HomeScreen({
  isSignedIn,
  userName,
  recentProjects,
  configStatus,
  hapticsEnabled,
  onStartPrompt,
  onOpenProject,
  onGoToProjects,
  onGoToTemplates,
  onSignIn,
}: {
  isSignedIn: boolean;
  userName?: string | null;
  recentProjects: ProjectRecord[];
  configStatus: BackendConfigStatus;
  hapticsEnabled: boolean;
  onStartPrompt: (prompt: string, layout: LayoutType) => void;
  onOpenProject: (project: ProjectRecord) => void;
  onGoToProjects: () => void;
  onGoToTemplates: () => void;
  onSignIn: () => void;
}) {
  const [prompt, setPrompt] = useState('');
  const [layout, setLayout] = useState<LayoutType>('landing');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(12, hapticsEnabled);
    onStartPrompt(prompt.trim(), layout);
  };

  const maintenanceActive =
    (configStatus.maintenance?.ai ?? true) ||
    (configStatus.maintenance?.yandexgpt ?? true);

  return (
    <div className="a-fade-up space-y-6 lg:space-y-8">
      {/* Main Studio Composer — Android Card */}
      <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-stretch">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col justify-between rounded-[28px] border border-border bg-surface-container p-5 sm:p-6"
        >
          <div>
            <p className="text-sm text-muted-foreground">
              {userName ? `Привет, ${userName.split(' ')[0]}` : 'Мобильная студия'}
            </p>
            <h2 className="mt-1.5 text-[24px] font-bold leading-tight tracking-tight text-foreground sm:text-[30px] [text-wrap:balance]">
              Опиши сайт — соберу прямо в чате
            </h2>

            {/* Swipeable format selector */}
            <div
              className="no-scrollbar -mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1"
              role="group"
              aria-label="Тип проекта"
            >
              {LAYOUT_OPTIONS.map((opt) => {
                const active = layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8, hapticsEnabled);
                      setLayout(opt.id);
                    }}
                    aria-pressed={active}
                    className={cn(
                      'm3-press min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-medium',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface-high text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={1200}
              placeholder="Например: сайт кофейни «Зерно» с меню, подпиской и бронью столика…"
              className="mt-4 w-full resize-none rounded-2xl border border-border bg-background px-4 py-3 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:border-acid/70 focus:outline-none focus:ring-2 focus:ring-acid/25"
            />
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-acid" />
              <span>
                Движок активен
                {maintenanceActive && ' · ИИ и Yandex на техработах'}
              </span>
            </p>
            <button
              type="submit"
              className="m3-press inline-flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:brightness-95"
            >
              <span>{prompt.trim() ? 'Собрать в чате' : 'Открыть студию'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Quick Status / Cloud Sync Card */}
        <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-border bg-surface-container p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-acid/15 text-acid">
                <Cloud className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-foreground">
                  {isSignedIn ? 'Облако подключено' : 'Гостевой режим'}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                  {isSignedIn
                    ? 'Все проекты и переписка сохраняются в аккаунте Google.'
                    : 'Можно собирать сайты и скачивать HTML сразу. Войдите, чтобы сохранять проекты.'}
                </p>
              </div>
            </div>

            {maintenanceActive && (
              <div className="flex items-start gap-3 rounded-2xl bg-amber-400/[0.08] p-3.5 text-[13px] leading-snug text-amber-200/90">
                <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Внешние модели (ИИ и YandexGPT) временно на техработах — чат и сборка работают локально.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8, hapticsEnabled);
                  onGoToProjects();
                }}
                className="m3-press flex h-12 w-full items-center justify-between rounded-2xl bg-surface-high px-4 text-sm font-medium text-foreground hover:bg-white/[0.12]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FolderOpen className="h-4 w-4 text-acid" />
                  Мои проекты ({recentProjects.length})
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10, hapticsEnabled);
                  onSignIn();
                }}
                className="m3-press flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-surface-high px-4 text-sm font-semibold text-foreground hover:bg-white/[0.12]"
              >
                Войти через Google
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Starter Ideas — Horizontal Swipe on Mobile, 4-Col on Desktop */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">Быстрый старт</h3>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              onGoToTemplates();
            }}
            className="m3-press inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-medium text-acid hover:bg-acid/10"
          >
            Все шаблоны
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
          {STARTER_TEMPLATES.map((tpl) => {
            const layoutLabel =
              LAYOUT_OPTIONS.find((l) => l.id === tpl.layout)?.label ?? 'Лендинг';
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  triggerHaptic(10, hapticsEnabled);
                  onStartPrompt(tpl.prompt, tpl.layout);
                }}
                className="m3-press flex w-[76vw] max-w-[280px] shrink-0 snap-start flex-col justify-between rounded-[24px] border border-border bg-surface-container p-4 text-left hover:border-acid/50 lg:w-auto lg:max-w-none"
              >
                <div>
                  <div className="text-xs text-muted-foreground">{layoutLabel}</div>
                  <div className="mt-1 text-base font-semibold text-foreground">
                    {tpl.label}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
                    {tpl.prompt}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-acid">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Собрать сейчас
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Projects List (Android Tap Rows) */}
      {isSignedIn && recentProjects.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-foreground">Недавние</h3>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                onGoToProjects();
              }}
              className="m3-press inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-medium text-muted-foreground hover:text-foreground"
            >
              Открыть все
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-[24px] border border-border bg-surface-container">
            {recentProjects.slice(0, 3).map((project) => {
              const layoutLabel =
                LAYOUT_OPTIONS.find((l) => l.id === project.layout)?.label ?? 'Лендинг';
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8, hapticsEnabled);
                    onOpenProject(project);
                  }}
                  className="m3-press flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.04]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-semibold text-foreground">
                      {project.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">
                      {layoutLabel} · {formatShortDate(project)} · {project.slug}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
