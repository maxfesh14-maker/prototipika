import { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FolderOpen,
  Loader2,
  LogIn,
  MoreVertical,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  downloadHtmlFile,
  LAYOUT_OPTIONS,
  type LayoutType,
} from '@/lib/site-engine';
import { deleteProjectRecord, type ProjectRecord } from '@/lib/projects';
import { triggerHaptic } from '@/lib/android-settings';
import { BottomSheet } from './bottom-sheet';

function formatUpdatedAt(project: ProjectRecord): string {
  const millis = project.updatedAt?.toMillis?.();
  if (!millis) return 'только что';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(millis));
}

export function ProjectsScreen({
  isSignedIn,
  projects,
  loading,
  loadError,
  hapticsEnabled,
  onOpenProject,
  onNewProject,
  onSignIn,
}: {
  isSignedIn: boolean;
  projects: ProjectRecord[];
  loading: boolean;
  loadError: string | null;
  hapticsEnabled: boolean;
  onOpenProject: (project: ProjectRecord) => void;
  onNewProject: () => void;
  onSignIn: () => void;
}) {
  const [search, setSearch] = useState('');
  const [layoutFilter, setLayoutFilter] = useState<'all' | LayoutType>('all');
  const [menuProject, setMenuProject] = useState<ProjectRecord | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] =
    useState<ProjectRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (layoutFilter !== 'all' && p.layout !== layoutFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [projects, search, layoutFilter]);

  const handleDelete = async () => {
    if (!confirmDeleteProject) return;
    setIsDeleting(true);
    try {
      await deleteProjectRecord(confirmDeleteProject.id);
      toast.success('Проект удалён');
      setConfirmDeleteProject(null);
    } catch {
      toast.error('Не удалось удалить проект');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="a-fade-up mx-auto max-w-md rounded-[28px] border border-border bg-surface-container p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-acid/15 text-acid">
          <FolderOpen className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Облачные проекты
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Войдите через Google, чтобы хранить все собранные сайты и историю переписки на всех устройствах.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10, hapticsEnabled);
              onSignIn();
            }}
            className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            <LogIn className="h-4 w-4" />
            Войти через Google
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              onNewProject();
            }}
            className="m3-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-surface-high px-5 text-sm font-medium text-foreground"
          >
            <Plus className="h-4 w-4" />
            Собрать сайт без входа
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="a-fade-up space-y-5">
      {/* Search + Desktop New CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по проектам…"
            className="h-12 w-full rounded-full border border-border bg-surface-container pl-11 pr-4 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:border-acid/60 focus:outline-none focus:ring-2 focus:ring-acid/20"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(12, hapticsEnabled);
            onNewProject();
          }}
          className="m3-press hidden h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground lg:inline-flex"
        >
          <Plus className="h-4 w-4" />
          Новый проект
        </button>
      </div>

      {/* Swipeable filter chips */}
      <div
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0"
        role="group"
        aria-label="Фильтр по формату"
      >
        {(
          [
            { id: 'all', label: 'Все' },
            ...LAYOUT_OPTIONS.map((l) => ({ id: l.id, label: l.label })),
          ] as const
        ).map((tab) => {
          const active = layoutFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                setLayoutFilter(tab.id);
              }}
              aria-pressed={active}
              className={cn(
                'm3-press min-h-[40px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-medium',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-surface-container text-muted-foreground hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loadError && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          Не удалось загрузить проекты. Проверьте соединение и обновите экран.
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center rounded-[24px] border border-border bg-surface-container">
          <Loader2 className="h-6 w-6 animate-spin text-acid" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-border bg-surface-container/60 px-6 py-12 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-acid" />
          <h2 className="mt-3 text-lg font-semibold text-foreground">
            {projects.length === 0 ? 'Пока нет проектов' : 'Ничего не найдено'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            {projects.length === 0
              ? 'Нажмите «Создать», чтобы собрать первый сайт прямо в чате.'
              : 'Попробуйте изменить запрос или сбросить фильтр.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const layoutLabel =
              LAYOUT_OPTIONS.find((l) => l.id === project.layout)?.label ?? 'Лендинг';
            return (
              <article
                key={project.id}
                className="flex flex-col overflow-hidden rounded-[24px] border border-border bg-surface-container transition-colors hover:border-white/25"
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8, hapticsEnabled);
                    onOpenProject(project);
                  }}
                  className="relative h-40 w-full overflow-hidden border-b border-border bg-[#060608] text-left"
                >
                  <iframe
                    title={project.title}
                    srcDoc={project.html}
                    sandbox="allow-scripts"
                    tabIndex={-1}
                    className="pointer-events-none h-[640px] w-[1280px] origin-top-left scale-[0.3] border-0 bg-[#09090b]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
                </button>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-foreground">
                        {project.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {layoutLabel} · {formatUpdatedAt(project)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8, hapticsEnabled);
                        setMenuProject(project);
                      }}
                      aria-label="Действия с проектом"
                      className="m3-press -mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
                    >
                      <MoreVertical className="h-5 w-5" />
                    </button>
                  </div>

                  <p className="mt-2 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                    {project.prompt}
                  </p>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10, hapticsEnabled);
                        onOpenProject(project);
                      }}
                      className="m3-press inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-surface-high text-sm font-semibold text-foreground hover:bg-primary hover:text-primary-foreground"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Открыть
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8, hapticsEnabled);
                        downloadHtmlFile(project.title, project.html);
                        toast.success('HTML-файл скачан');
                      }}
                      aria-label="Скачать HTML"
                      className="m3-press flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-background/50 text-foreground hover:border-acid/50 hover:text-acid"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Action Bottom Sheet */}
      <BottomSheet
        open={Boolean(menuProject)}
        onClose={() => setMenuProject(null)}
        title={menuProject?.title}
        description={menuProject?.slug}
      >
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              if (!menuProject) return;
              const target = menuProject;
              setMenuProject(null);
              onOpenProject(target);
            }}
            className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
          >
            <ExternalLink className="h-5 w-5 text-acid" />
            Открыть в редакторе
          </button>
          <button
            type="button"
            onClick={() => {
              if (!menuProject) return;
              downloadHtmlFile(menuProject.title, menuProject.html);
              toast.success('HTML-файл скачан');
              setMenuProject(null);
            }}
            className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
          >
            <Download className="h-5 w-5 text-muted-foreground" />
            Скачать HTML
          </button>
          <button
            type="button"
            onClick={() => {
              const target = menuProject;
              setMenuProject(null);
              setConfirmDeleteProject(target);
            }}
            className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-5 w-5" />
            Удалить проект
          </button>
        </div>
      </BottomSheet>

      {/* Delete Confirmation Bottom Sheet */}
      <BottomSheet
        open={Boolean(confirmDeleteProject)}
        onClose={() => setConfirmDeleteProject(null)}
        title="Удалить проект?"
        description={`Проект «${confirmDeleteProject?.title ?? ''}» будет удалён без возможности восстановления.`}
      >
        <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => setConfirmDeleteProject(null)}
            className="m3-press inline-flex h-12 flex-1 items-center justify-center rounded-2xl bg-surface-high text-sm font-medium text-foreground"
          >
            Отмена
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleDelete()}
            className="m3-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-destructive text-sm font-semibold text-white disabled:opacity-50"
          >
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Удалить
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
