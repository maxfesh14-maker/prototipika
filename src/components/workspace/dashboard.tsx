import { useEffect, useMemo, useState } from 'react';
import {
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  Loader2,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth-dialog';
import { PWAInstallButton } from '@/components/pwa-install';
import { Logomark } from '@/components/landing/logomark';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  downloadHtmlFile,
  LAYOUT_OPTIONS,
  STARTER_TEMPLATES,
  type EngineType,
} from '@/lib/site-engine';
import {
  deleteProjectRecord,
  subscribeUserProjects,
  type ProjectRecord,
} from '@/lib/projects';
import { fetchConfigStatus, type BackendConfigStatus } from './api';
import { ProjectEditor } from './project-editor';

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

export function Dashboard({
  onBackToLanding,
  initialPrompt,
  startWithNewProject = false,
}: {
  onBackToLanding: () => void;
  initialPrompt?: string;
  startWithNewProject?: boolean;
}) {
  const { user, signOutUser } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<'list' | 'editor'>(
    startWithNewProject ? 'editor' : 'list',
  );
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(null);
  const [draftPrompt, setDraftPrompt] = useState<string | undefined>(initialPrompt);
  const [search, setSearch] = useState('');
  const [engineFilter, setEngineFilter] = useState<'all' | EngineType>('all');
  const [projectToDelete, setProjectToDelete] = useState<ProjectRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [configStatus, setConfigStatus] = useState<BackendConfigStatus>({
    aiConfigured: false,
    yandexConfigured: false,
    hasApiKey: false,
    hasFolderId: false,
    maintenance: { ai: true, yandexgpt: true },
  });

  useEffect(() => {
    void fetchConfigStatus().then(setConfigStatus);
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    const unsub = subscribeUserProjects(
      uid,
      (records) => {
        setProjects(records);
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      },
    );
    return unsub;
  }, [uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (engineFilter !== 'all' && p.engine !== engineFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [projects, search, engineFilter]);

  const stats = useMemo(() => {
    const aiCount = projects.filter((p) => p.engine === 'ai').length;
    const yandex = projects.filter((p) => p.engine === 'yandexgpt').length;
    const builtin = projects.filter((p) => p.engine === 'engine').length;
    return { total: projects.length, aiCount, yandex, builtin };
  }, [projects]);

  const openNewProject = (promptText?: string) => {
    setActiveProject(null);
    setDraftPrompt(promptText);
    setMode('editor');
  };

  const openExistingProject = (project: ProjectRecord) => {
    setActiveProject(project);
    setDraftPrompt(undefined);
    setMode('editor');
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    setIsDeleting(true);
    try {
      await deleteProjectRecord(projectToDelete.id);
      toast.success('Проект удалён');
      if (activeProject?.id === projectToDelete.id) {
        setActiveProject(null);
        setMode('list');
      }
      setProjectToDelete(null);
    } catch {
      toast.error('Не удалось удалить проект');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Dashboard Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToLanding}
              className="flex items-center gap-2 transition-opacity hover:opacity-80"
              title="На главную"
            >
              <Logomark className="h-6 w-6" />
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Прототипика
              </span>
            </button>
            <span className="hidden h-4 w-px bg-white/10 sm:block" />
            <nav className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => setMode('list')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  mode === 'list'
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/55 hover:text-white',
                )}
              >
                Проекты
              </button>
              <button
                type="button"
                onClick={() => openNewProject()}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  mode === 'editor' && !activeProject
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/55 hover:text-white',
                )}
              >
                Новый сайт
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton />
            <div className="hidden items-center gap-2 sm:flex">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Профиль'}
                  className="h-7 w-7 rounded-full border border-white/15 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-semibold text-white">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <span className="max-w-[160px] truncate text-xs text-white/70">
                {user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                void signOutUser();
                onBackToLanding();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/10 px-2.5 text-xs text-white/65 transition-colors hover:border-white/25 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Выйти</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        {mode === 'editor' ? (
          <ProjectEditor
            key={activeProject?.id ?? `new-${draftPrompt ?? ''}`}
            uid={user.uid}
            initialProject={activeProject}
            initialPrompt={draftPrompt}
            configStatus={configStatus}
            onBack={() => {
              setMode('list');
              setActiveProject(null);
            }}
            onSaved={(savedId) => {
              const found = projects.find((p) => p.id === savedId);
              if (found) setActiveProject(found);
            }}
            onRequestSignIn={() => {}}
          />
        ) : (
          <div className="space-y-6">
            {/* Heading + Primary CTA */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/45">
                  Рабочее пространство
                </p>
                <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Мои проекты
                </h1>
              </div>
              <button
                type="button"
                onClick={() => openNewProject()}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90"
              >
                <Plus className="h-4 w-4" />
                Новый проект
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-white/[0.08] bg-card p-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
                  Всего проектов
                </div>
                <div className="mt-2 text-2xl font-semibold text-white">{stats.total}</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-card p-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
                  ИИ-студия
                </div>
                <div className="mt-2 text-2xl font-semibold text-acid">{stats.aiCount}</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-card p-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
                  Встроенный движок
                </div>
                <div className="mt-2 text-2xl font-semibold text-white">{stats.builtin}</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-card p-4">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/40">
                  Генерация ИИ
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm font-medium">
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      configStatus.aiConfigured ? 'bg-acid' : 'bg-amber-400',
                    )}
                  />
                  <span className="text-white/85">
                    {configStatus.aiConfigured ? 'Активна' : 'Проверка'}
                  </span>
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по названию или описанию..."
                  className="h-9 w-full rounded-md border border-white/10 bg-card pl-9 pr-3 text-sm text-white placeholder:text-white/30 focus:border-acid/60 focus:outline-none focus:ring-1 focus:ring-acid/40"
                />
              </div>

              <div className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-card p-1">
                {(
                  [
                    { id: 'all', label: 'Все' },
                    { id: 'ai', label: 'ИИ-студия' },
                    { id: 'yandexgpt', label: 'YandexGPT' },
                    { id: 'engine', label: 'Движок' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEngineFilter(tab.id)}
                    className={cn(
                      'rounded px-3 py-1 text-xs font-medium transition-colors',
                      engineFilter === tab.id
                        ? 'bg-acid text-black'
                        : 'text-white/60 hover:text-white',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loadError && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                Не удалось загрузить проекты. Проверьте авторизацию и попробуйте обновить страницу.
              </div>
            )}

            {loading ? (
              <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-white/[0.08] bg-card">
                <Loader2 className="h-5 w-5 animate-spin text-acid" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-card/50 p-8 text-center sm:p-12">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-background text-acid">
                  <FolderOpen className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-white">
                  {projects.length === 0
                    ? 'Создайте свой первый проект'
                    : 'По фильтру ничего не найдено'}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-white/55">
                  {projects.length === 0
                    ? 'Выберите готовый сценарий ниже или откройте редактор, чтобы собрать сайт через YandexGPT или встроенный движок.'
                    : 'Измените поисковый запрос или переключите фильтр режима генерации.'}
                </p>

                {projects.length === 0 && (
                  <div className="mx-auto mt-6 grid max-w-2xl gap-2.5 sm:grid-cols-2">
                    {STARTER_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => openNewProject(tpl.prompt)}
                        className="rounded-lg border border-white/10 bg-background/70 p-4 text-left transition-colors hover:border-acid/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-white">{tpl.label}</span>
                          <Plus className="h-3.5 w-3.5 text-acid" />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-white/50">
                          {tpl.prompt}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((project) => {
                  const layoutLabel =
                    LAYOUT_OPTIONS.find((l) => l.id === project.layout)?.label ?? 'Лендинг';
                  return (
                    <article
                      key={project.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.09] bg-card transition-colors hover:border-white/25"
                    >
                      <button
                        type="button"
                        onClick={() => openExistingProject(project)}
                        className="relative h-40 w-full overflow-hidden border-b border-white/[0.07] bg-[#060608] text-left"
                      >
                        <iframe
                          title={project.title}
                          srcDoc={project.html}
                          sandbox="allow-scripts"
                          tabIndex={-1}
                          className="pointer-events-none h-[640px] w-[1280px] origin-top-left scale-[0.3] border-0 bg-[#09090b]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
                        <span
                          className={cn(
                            'absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] backdrop-blur',
                            project.engine === 'engine'
                              ? 'border-white/20 bg-black/70 text-white/80'
                              : 'border-acid/50 bg-black/70 text-acid',
                          )}
                        >
                          {project.engine === 'engine' ? (
                            <Cpu className="h-2.5 w-2.5" />
                          ) : (
                            <Sparkles className="h-2.5 w-2.5" />
                          )}
                          {project.engine === 'ai'
                            ? 'ИИ-студия'
                            : project.engine === 'yandexgpt'
                              ? 'YandexGPT'
                              : 'Движок'}
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-1 text-sm font-semibold text-white">
                            {project.title}
                          </h3>
                          <span className="shrink-0 font-mono text-[10px] text-white/40">
                            {layoutLabel}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-white/50">
                          {project.prompt}
                        </p>
                        <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                          <span className="font-mono text-[10px] text-white/35">
                            {formatUpdatedAt(project)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openExistingProject(project)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 px-2.5 text-[11px] font-medium text-white/80 transition-colors hover:border-acid/50 hover:text-acid"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Открыть
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                downloadHtmlFile(project.title, project.html);
                                toast.success('HTML-файл скачан');
                              }}
                              title="Скачать HTML"
                              aria-label="Скачать HTML"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-white/60 transition-colors hover:border-white/25 hover:text-white"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setProjectToDelete(project)}
                              title="Удалить проект"
                              aria-label="Удалить проект"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 text-white/45 transition-colors hover:border-destructive/40 hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <Dialog
        open={Boolean(projectToDelete)}
        onOpenChange={(next) => (!next ? setProjectToDelete(null) : undefined)}
      >
        <DialogContent className="max-w-sm border-white/10 bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="text-base text-white">Удалить проект?</DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-white/55">
              Проект «{projectToDelete?.title}» будет удалён без возможности восстановления.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <button
              type="button"
              onClick={() => setProjectToDelete(null)}
              className="inline-flex h-9 items-center justify-center rounded-md border border-white/15 px-3.5 text-xs text-white/75 hover:text-white"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void confirmDelete()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-destructive px-3.5 text-xs font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
            >
              {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Удалить
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
