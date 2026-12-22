import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Cpu,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  generateWithBuiltinEngine,
  LAYOUT_OPTIONS,
  STARTER_TEMPLATES,
  type EngineType,
  type LayoutType,
} from '@/lib/site-engine';
import {
  createProjectRecord,
  updateProjectRecord,
  type ProjectRecord,
} from '@/lib/projects';
import { generateWithYandexGpt, type BackendConfigStatus } from './api';
import { SitePreview } from './site-preview';

const BUILD_STEPS = [
  'Анализирую описание проекта',
  'Проектирую структуру и сетку',
  'Собираю адаптивный интерфейс',
  'Добавляю интерактив и стили',
];

export function ProjectEditor({
  uid,
  initialProject,
  initialPrompt,
  configStatus,
  onBack,
  onSaved,
}: {
  uid: string;
  initialProject: ProjectRecord | null;
  initialPrompt?: string;
  configStatus: BackendConfigStatus;
  onBack: () => void;
  onSaved: (projectId: string) => void;
}) {
  const [projectId, setProjectId] = useState<string | null>(initialProject?.id ?? null);
  const [title, setTitle] = useState(initialProject?.title ?? '');
  const [prompt, setPrompt] = useState(
    initialProject?.prompt ?? initialPrompt ?? STARTER_TEMPLATES[0].prompt,
  );
  const [refinement, setRefinement] = useState('');
  const [engine, setEngine] = useState<EngineType>(
    initialProject?.engine ?? (configStatus.yandexConfigured ? 'yandexgpt' : 'engine'),
  );
  const [layout, setLayout] = useState<LayoutType>(initialProject?.layout ?? 'landing');
  const [slug, setSlug] = useState(initialProject?.slug ?? 'project.site');
  const [html, setHtml] = useState(initialProject?.html ?? '');
  const [screensCount, setScreensCount] = useState(initialProject?.screensCount ?? 6);
  const [isGenerating, setIsGenerating] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!isGenerating) return;
    setBuildStep(0);
    const id = setInterval(() => {
      setBuildStep((prev) => (prev < BUILD_STEPS.length - 1 ? prev + 1 : prev));
    }, 900);
    return () => clearInterval(id);
  }, [isGenerating]);

  const runGeneration = async (
    targetEngine: EngineType,
    isRefinement: boolean,
  ) => {
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setErrorMsg('Опишите будущий сайт хотя бы в нескольких словах.');
      return;
    }

    setErrorMsg(null);
    setErrorCode(null);
    setIsGenerating(true);

    try {
      let generated;
      if (targetEngine === 'yandexgpt') {
        generated = await generateWithYandexGpt({
          prompt: cleanPrompt,
          layout,
          refinement: isRefinement ? refinement.trim() || undefined : undefined,
          currentHtml: isRefinement && html ? html : undefined,
        });
      } else {
        await new Promise((resolve) => setTimeout(resolve, 650));
        generated = generateWithBuiltinEngine(
          cleanPrompt,
          layout,
          isRefinement ? refinement.trim() || undefined : undefined,
        );
      }

      const nextTitle = isRefinement && title.trim() ? title.trim() : generated.title;
      setTitle(nextTitle);
      setSlug(generated.slug);
      setHtml(generated.html);
      setScreensCount(generated.screensCount);
      setEngine(targetEngine);
      if (isRefinement) setRefinement('');

      // Persist immediately to Firestore so the user never loses a generated result
      const payload = {
        title: nextTitle,
        prompt: cleanPrompt,
        engine: targetEngine,
        layout,
        slug: generated.slug,
        html: generated.html,
        screensCount: generated.screensCount,
      };

      if (projectId) {
        await updateProjectRecord(projectId, payload);
        setDirty(false);
        toast.success(
          targetEngine === 'yandexgpt'
            ? 'Сайт обновлён через YandexGPT и сохранён'
            : 'Сайт пересобран движком и сохранён',
        );
      } else {
        const createdId = await createProjectRecord(uid, payload);
        setProjectId(createdId);
        setDirty(false);
        onSaved(createdId);
        toast.success(
          targetEngine === 'yandexgpt'
            ? 'Сайт создан через YandexGPT и сохранён'
            : 'Сайт собран встроенным движком и сохранён',
        );
      }
    } catch (error) {
      const err = error as Error & { code?: string };
      setErrorMsg(err.message || 'Не удалось собрать сайт.');
      setErrorCode(err.code ?? null);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveTitleOrChanges = async () => {
    if (!html) {
      toast.error('Сначала создайте сайт');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        title: title.trim() || 'Новый проект',
        prompt: prompt.trim() || 'Описание проекта',
        engine,
        layout,
        slug: slug || 'project.site',
        html,
        screensCount,
      };
      if (projectId) {
        await updateProjectRecord(projectId, payload);
      } else {
        const createdId = await createProjectRecord(uid, payload);
        setProjectId(createdId);
        onSaved(createdId);
      }
      setDirty(false);
      toast.success('Изменения сохранены');
    } catch (error) {
      toast.error('Не удалось сохранить проект', {
        description: error instanceof Error ? error.message : 'Попробуйте снова',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const showYandexWarning = engine === 'yandexgpt' && !configStatus.yandexConfigured;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-white/10 px-3 text-xs text-white/75 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            К проектам
          </button>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder="Название проекта"
            maxLength={120}
            className="h-9 min-w-[160px] flex-1 rounded-md border border-transparent bg-transparent px-2 text-base font-semibold text-white placeholder:text-white/30 hover:border-white/10 focus:border-acid/50 focus:bg-card focus:outline-none sm:min-w-[260px]"
          />
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              'hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] sm:inline-flex',
              engine === 'yandexgpt'
                ? 'border-acid/40 bg-acid/10 text-acid'
                : 'border-white/15 bg-white/[0.04] text-white/70',
            )}
          >
            {engine === 'yandexgpt' ? 'YandexGPT' : 'Встроенный движок'}
          </span>
          {html && (
            <button
              type="button"
              onClick={() => void handleSaveTitleOrChanges()}
              disabled={isSaving || (!dirty && Boolean(projectId))}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-3 text-xs font-medium text-white/85 transition-colors hover:border-acid/50 hover:text-acid disabled:opacity-45"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : dirty || !projectId ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Check className="h-3.5 w-3.5 text-acid" />
              )}
              {dirty || !projectId ? 'Сохранить' : 'Сохранено'}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          {/* Engine Switcher */}
          <div className="rounded-xl border border-white/[0.09] bg-card p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">
              Режим создания
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEngine('yandexgpt');
                  setErrorMsg(null);
                  setErrorCode(null);
                }}
                aria-pressed={engine === 'yandexgpt'}
                className={cn(
                  'flex flex-col items-start rounded-lg border p-3 text-left transition-colors',
                  engine === 'yandexgpt'
                    ? 'border-acid bg-acid/10 text-white'
                    : 'border-white/10 bg-background/50 text-white/65 hover:border-white/25 hover:text-white',
                )}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <Sparkles className={cn('h-4 w-4', engine === 'yandexgpt' ? 'text-acid' : 'text-white/50')} />
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      configStatus.yandexConfigured ? 'bg-acid' : 'bg-amber-400',
                    )}
                    title={
                      configStatus.yandexConfigured
                        ? 'YandexGPT подключён'
                        : 'Нужно добавить Secrets'
                    }
                  />
                </div>
                <span className="mt-2 text-sm font-semibold">YandexGPT</span>
                <span className="mt-0.5 text-[11px] text-white/50">
                  Нейросеть через API
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEngine('engine');
                  setErrorMsg(null);
                  setErrorCode(null);
                }}
                aria-pressed={engine === 'engine'}
                className={cn(
                  'flex flex-col items-start rounded-lg border p-3 text-left transition-colors',
                  engine === 'engine'
                    ? 'border-acid bg-acid/10 text-white'
                    : 'border-white/10 bg-background/50 text-white/65 hover:border-white/25 hover:text-white',
                )}
              >
                <Cpu className={cn('h-4 w-4', engine === 'engine' ? 'text-acid' : 'text-white/50')} />
                <span className="mt-2 text-sm font-semibold">Движок</span>
                <span className="mt-0.5 text-[11px] text-white/50">
                  Быстро, без токенов
                </span>
              </button>
            </div>

            {showYandexWarning && (
              <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/[0.07] p-3 text-xs leading-relaxed text-amber-200/90">
                {configStatus.configIssue ? (
                  <>
                    {configStatus.configIssue} Либо выберите «Движок» для мгновенной сборки.
                  </>
                ) : (
                  <>
                    Для вызова YandexGPT добавьте переменные{' '}
                    <code className="font-mono text-[11px]">YANDEX_API_KEY</code> и{' '}
                    <code className="font-mono text-[11px]">YANDEX_FOLDER_ID</code> в{' '}
                    <strong>Secrets</strong>. Либо выберите «Движок» для мгновенной сборки.
                  </>
                )}
              </div>
            )}
          </div>

          {/* Prompt & Layout Controls */}
          <div className="rounded-xl border border-white/[0.09] bg-card p-4">
            <label
              htmlFor="editor-prompt"
              className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45"
            >
              Описание сайта
            </label>
            <textarea
              id="editor-prompt"
              rows={4}
              value={prompt}
              maxLength={2000}
              onChange={(e) => {
                setPrompt(e.target.value);
                setDirty(true);
              }}
              placeholder="Опишите бренд, разделы, стиль и ключевые функции..."
              className="mt-2 w-full resize-none rounded-md border border-white/10 bg-background/70 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-acid/60 focus:outline-none focus:ring-1 focus:ring-acid/40"
            />

            <div className="mt-2 flex flex-wrap gap-1.5">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setPrompt(tpl.prompt);
                    setLayout(tpl.layout);
                    setDirty(true);
                  }}
                  className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-white/60 transition-colors hover:border-acid/50 hover:text-white"
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="mt-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/45">
                Тип проекта
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {LAYOUT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setLayout(opt.id);
                      setDirty(true);
                    }}
                    className={cn(
                      'rounded-md border px-2.5 py-2 text-left transition-colors',
                      layout === opt.id
                        ? 'border-acid/60 bg-acid/10 text-white'
                        : 'border-white/[0.08] bg-background/50 text-white/60 hover:border-white/25 hover:text-white',
                    )}
                  >
                    <div className="text-xs font-medium">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] text-white/40">{opt.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void runGeneration(engine, false)}
              disabled={isGenerating || prompt.trim().length < 3}
              className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60 disabled:pointer-events-none disabled:opacity-45"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Собираю сайт…
                </>
              ) : html ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Пересобрать ({engine === 'yandexgpt' ? 'YandexGPT' : 'Движок'})
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Создать сайт ({engine === 'yandexgpt' ? 'YandexGPT' : 'Движок'})
                </>
              )}
            </button>

            {errorMsg && (
              <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                {(errorCode === 'MISSING_CONFIG' ||
                  errorCode === 'MISSING_FOLDER_ID' ||
                  engine === 'yandexgpt') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEngine('engine');
                      void runGeneration('engine', false);
                    }}
                    className="mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-md border border-acid/50 bg-acid/10 px-2.5 text-[11px] font-medium text-acid hover:bg-acid/20"
                  >
                    <Cpu className="h-3 w-3" />
                    Собрать встроенным движком
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Iterative Refinement */}
          {html && (
            <div className="rounded-xl border border-white/[0.09] bg-card p-4">
              <label
                htmlFor="editor-refine"
                className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-white/45"
              >
                <Wand2 className="h-3.5 w-3.5 text-acid" />
                Точечная доработка
              </label>
              <textarea
                id="editor-refine"
                rows={2}
                value={refinement}
                maxLength={1000}
                onChange={(e) => setRefinement(e.target.value)}
                placeholder="Например: добавь блок с отзывами и калькулятор стоимости"
                className="mt-2 w-full resize-none rounded-md border border-white/10 bg-background/70 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-acid/60 focus:outline-none focus:ring-1 focus:ring-acid/40"
              />
              <button
                type="button"
                onClick={() => void runGeneration(engine, true)}
                disabled={isGenerating || refinement.trim().length < 3}
                className="mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-acid/45 bg-acid/10 px-3 text-xs font-semibold text-acid transition-colors hover:bg-acid/20 disabled:pointer-events-none disabled:opacity-40"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Применить правки
              </button>
            </div>
          )}
        </div>

        {/* Live Result Preview */}
        <div className="min-w-0">
          {isGenerating ? (
            <div className="flex min-h-[560px] flex-col items-center justify-center rounded-xl border border-white/[0.09] bg-card p-8">
              <div className="w-full max-w-xs space-y-3">
                <p className="mb-4 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-acid">
                  {engine === 'yandexgpt' ? 'YandexGPT генерирует сайт' : 'Встроенный движок собирает сайт'}
                </p>
                {BUILD_STEPS.map((label, i) => (
                  <div
                    key={label}
                    className={cn(
                      'flex items-center gap-3 text-sm transition-colors',
                      i === buildStep
                        ? 'text-white'
                        : i < buildStep
                          ? 'text-white/50'
                          : 'text-white/25',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px]',
                        i === buildStep
                          ? 'border-acid text-acid'
                          : i < buildStep
                            ? 'border-acid/40 bg-acid/10 text-acid'
                            : 'border-white/10 text-white/25',
                      )}
                    >
                      {i < buildStep ? <Check className="h-3 w-3" /> : i + 1}
                    </span>
                    <span>{label}</span>
                    {i === buildStep && (
                      <span className="a-pulse ml-auto h-1.5 w-1.5 rounded-full bg-acid" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : html ? (
            <SitePreview
              title={title || 'Проект'}
              slug={slug}
              html={html}
              screensCount={screensCount}
            />
          ) : (
            <div className="flex min-h-[560px] flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-card/60 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-acid/30 bg-acid/10 text-acid">
                <Sparkles className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-white">
                Здесь появится готовый сайт
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/55">
                Выберите режим — <strong>YandexGPT</strong> или <strong>Движок</strong> —
                и нажмите «Создать сайт». Вы сможете переключать экраны, смотреть HTML
                и скачать готовый файл.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void runGeneration('engine', false)}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-acid/90"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  Сразу собрать движком
                </button>
                {configStatus.yandexConfigured && (
                  <button
                    type="button"
                    onClick={() => void runGeneration('yandexgpt', false)}
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-acid/45 bg-acid/10 px-4 text-xs font-semibold text-acid transition-colors hover:bg-acid/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Собрать через YandexGPT
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
