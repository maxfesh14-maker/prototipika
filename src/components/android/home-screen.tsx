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

const SHORT_LAYOUT_LABEL: Record<LayoutType, string> = {
  landing: 'Лендинг',
  dashboard: 'SaaS',
  app: 'App',
  shop: 'Магазин',
};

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
    <div className="a-fade-up flex h-full min-h-0 flex-col gap-3 lg:block lg:h-auto lg:space-y-8">
      {/* Main Studio Composer — Scales smoothly inside 1 phone viewport */}
      <section className="flex min-h-0 flex-1 flex-col gap-3 lg:grid lg:flex-none lg:grid-cols-[1.25fr_0.75fr] lg:items-stretch lg:gap-6">
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col justify-between rounded-[22px] border border-border bg-surface-container p-3.5 sm:p-5 lg:rounded-[28px] lg:p-6"
        >
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs text-muted-foreground sm:text-sm">
                {userName ? `Привет, ${userName.split(' ')[0]}` : 'Мобильная студия'}
              </p>
              <p className="inline-flex shrink-0 items-center gap-1 text-[11px] text-acid">
                <Cpu className="h-3 w-3" />
                Движок
              </p>
            </div>

            <h2 className="mt-1 text-[clamp(18px,5.2vw,28px)] font-bold leading-[1.15] tracking-tight text-foreground [text-wrap:balance]">
              Опиши сайт — соберу в чате
            </h2>

            {/* Single-row 4-column format grid (no horizontal scroll needed) */}
            <div
              className="mt-2.5 grid grid-cols-4 gap-1.5 lg:mt-4 lg:flex lg:gap-2"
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
                      'm3-press flex h-9 items-center justify-center whitespace-nowrap rounded-full px-1.5 text-[12px] font-medium lg:h-10 lg:px-4 lg:text-[13px]',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface-high text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span className="lg:hidden">{SHORT_LAYOUT_LABEL[opt.id]}</span>
                    <span className="hidden lg:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={1200}
              placeholder="Например: кофейня «Зерно» с меню и бронью столика…"
              className="mt-2.5 min-h-[68px] w-full flex-1 resize-none rounded-2xl border border-border bg-background px-3.5 py-2.5 text-[14px] leading-snug text-foreground placeholder:text-muted-foreground/70 focus:border-acid/70 focus:outline-none focus:ring-2 focus:ring-acid/25 lg:mt-4 lg:min-h-[112px] lg:px-4 lg:py-3 lg:text-[15px]"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 lg:mt-4">
            <p className="hidden items-center gap-2 text-xs text-muted-foreground lg:inline-flex">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-acid" />
              <span>
                Движок активен
                {maintenanceActive && ' · ИИ и Yandex на техработах'}
              </span>
            </p>
            <button
              type="submit"
              className="m3-press inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-5 text-[14px] font-semibold text-primary-foreground hover:brightness-95 lg:h-12 lg:w-auto lg:px-6 lg:text-[15px]"
            >
              <span>{prompt.trim() ? 'Собрать в чате' : 'Открыть студию'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Compact Status / Cloud Bar on Mobile, Full Card on Desktop */}
        <div className="hidden flex-col justify-between gap-4 rounded-[28px] border border-border bg-surface-container p-6 lg:flex">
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
      </section>

      {/* Compact 2x2 Starter Templates Grid (fits 100% on phone without scrolling) */}
      <section className="shrink-0">
        <div className="mb-1.5 flex items-center justify-between gap-2 lg:mb-3">
          <h3 className="text-sm font-semibold text-foreground lg:text-base">
            Быстрый старт
          </h3>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              onGoToTemplates();
            }}
            className="m3-press inline-flex h-8 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-acid hover:bg-acid/10 lg:h-10 lg:text-[13px]"
          >
            Все шаблоны
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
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
                className="m3-press flex flex-col justify-between rounded-[18px] border border-border bg-surface-container px-3 py-2.5 text-left hover:border-acid/50 lg:rounded-[24px] lg:p-4"
              >
                <div className="min-w-0">
                  <div className="truncate text-[11px] text-muted-foreground lg:text-xs">
                    {layoutLabel}
                  </div>
                  <div className="mt-0.5 truncate text-[13px] font-semibold text-foreground lg:mt-1 lg:text-base">
                    {tpl.label}
                  </div>
                  <p className="mt-2 hidden line-clamp-2 text-[13px] leading-relaxed text-muted-foreground lg:block">
                    {tpl.prompt}
                  </p>
                </div>
                <div className="mt-2 hidden items-center gap-1.5 text-[13px] font-medium text-acid lg:inline-flex">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Собрать сейчас
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Single-Row Cloud / Maintenance Footer Strip on Mobile */}
      <div className="shrink-0 lg:hidden">
        {isSignedIn ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              onGoToProjects();
            }}
            className="m3-press flex h-11 w-full items-center justify-between rounded-2xl border border-border bg-surface-container px-3.5 text-xs font-medium text-foreground"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Cloud className="h-3.5 w-3.5 shrink-0 text-acid" />
              Мои проекты ({recentProjects.length})
              {maintenanceActive && (
                <span className="text-amber-300/90">· ИИ техработы</span>
              )}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10, hapticsEnabled);
              onSignIn();
            }}
            className="m3-press flex h-11 w-full items-center justify-between rounded-2xl border border-border bg-surface-container px-3.5 text-xs font-medium text-foreground"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Cloud className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              Войти для сохранения
              {maintenanceActive && (
                <span className="text-amber-300/90">· ИИ техработы</span>
              )}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-acid" />
          </button>
        )}
      </div>

      {/* Recent Projects List (Desktop only so mobile never needs to scroll) */}
      {isSignedIn && recentProjects.length > 0 && (
        <section className="hidden lg:block">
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
