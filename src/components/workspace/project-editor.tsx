import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Download,
  Eye,
  Flame,
  Globe,
  Loader2,
  MessageSquare,
  MoreVertical,
  Save,
  Send,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  converseWithBuiltinEngine,
  downloadHtmlFile,
  LAYOUT_OPTIONS,
  STARTER_TEMPLATES,
  type EngineType,
  type LayoutType,
} from '@/lib/site-engine';
import {
  appendProjectMessage,
  createProjectRecord,
  loadProjectMessages,
  updateProjectRecord,
  type ProjectRecord,
} from '@/lib/projects';
import { BottomSheet } from '@/components/android/bottom-sheet';
import { GemmaSheet } from '@/components/android/gemma-sheet';
import { Gemma4Sheet } from '@/components/android/gemma4-sheet';
import {
  generateWithLocalGemma,
  getLoadedGemmaModel,
  syncCachedGemmaModels,
} from '@/lib/local-gemma';
import {
  FIREBASE_AI_LOGIC_CONSOLE_URL,
  generateWithFirebaseGemma4,
  getGemma4Source,
  hasSystemPromptApi,
  isGemma4OnnxLoaded,
} from '@/lib/firebase-gemma';
import { copyTextToClipboard, formatCloudError } from '@/lib/clipboard';
import { triggerHaptic } from '@/lib/android-settings';
import {
  fetchConfigStatus,
  generateWithAiProvider,
  testAiProvider,
  type BackendConfigStatus,
  type ProviderTestResult,
} from './api';
import { SitePreview } from './site-preview';

const BUILD_STEPS = [
  'Читаю сообщение',
  'Думаю над структурой',
  'Собираю изменения',
  'Обновляю предпросмотр',
];

const ENGINE_LABEL: Record<EngineType, string> = {
  ai: 'ИИ-студия',
  yandexgpt: 'YandexGPT',
  engine: 'Движок',
  gemma: 'Gemma 3',
  'firebase-gemma': 'Gemma 4',
};

interface DiagnosticLogPayload {
  action: 'generate' | 'test';
  timestamp: string;
  provider: EngineType;
  layout?: LayoutType;
  status?: number;
  code?: string;
  latencyMs?: number;
  endpoint?: string;
  folderId?: string;
  model?: string;
  message: string;
  detail?: string;
  attempts?: Array<{ endpoint: string; model: string; status: number; detail: string }>;
  availableModels?: string[];
}

interface LocalChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engine: EngineType;
  didUpdateSite: boolean;
  persisted: boolean;
}

type MobileTab = 'chat' | 'preview' | 'code';

function downloadDiagnosticLog(payload: DiagnosticLogPayload) {
  const lines = [
    '=== Прототипика: диагностический лог ===',
    `Дата (UTC): ${payload.timestamp}`,
    `Действие: ${payload.action === 'test' ? 'Проверка сервера' : 'Чат / генерация сайта'}`,
    `Режим: ${ENGINE_LABEL[payload.provider]} (${payload.provider})`,
    payload.layout ? `Тип проекта: ${payload.layout}` : null,
    payload.status !== undefined ? `HTTP статус: ${payload.status}` : null,
    payload.code ? `Код: ${payload.code}` : null,
    payload.latencyMs !== undefined ? `Время ответа: ${payload.latencyMs} мс` : null,
    payload.endpoint ? `Адрес: ${payload.endpoint}` : null,
    payload.folderId ? `Каталог: ${payload.folderId}` : null,
    payload.model ? `Модель: ${payload.model}` : null,
    '',
    `Сообщение: ${payload.message}`,
    payload.detail ? `Детали API: ${payload.detail}` : null,
    payload.attempts && payload.attempts.length > 0
      ? [
          '',
          '--- Попытки ---',
          ...payload.attempts.map(
            (att, i) =>
              `${i + 1}. [${att.status}] ${att.endpoint} | ${att.model} | ${att.detail}`,
          ),
        ].join('\n')
      : null,
    payload.availableModels && payload.availableModels.length > 0
      ? `\nДоступные модели: ${payload.availableModels.join(', ')}`
      : null,
    '',
    'Примечание: ключи доступа и токены в лог не включаются.',
  ].filter((line): line is string => line !== null);

  try {
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = payload.timestamp.replace(/[:.]/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `prototypika-error-${stamp}.log`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    toast.error('Не удалось сохранить файл лога на этом устройстве');
  }
}

function makeTempId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ProjectEditor({
  uid,
  initialProject,
  initialPrompt,
  initialLayout,
  configStatus,
  hapticsEnabled = true,
  onBack,
  onSaved,
  onRequestSignIn,
}: {
  uid: string | null;
  initialProject: ProjectRecord | null;
  initialPrompt?: string;
  initialLayout?: LayoutType;
  configStatus: BackendConfigStatus;
  hapticsEnabled?: boolean;
  onBack: () => void;
  onSaved: (projectId: string) => void;
  onRequestSignIn: () => void;
}) {
  const aiMaintenance = configStatus.maintenance?.ai ?? true;
  const yandexMaintenance = configStatus.maintenance?.yandexgpt ?? true;

  const [projectId, setProjectId] = useState<string | null>(initialProject?.id ?? null);
  const [title, setTitle] = useState(initialProject?.title ?? '');
  const [projectPrompt, setProjectPrompt] = useState(
    initialProject?.prompt ?? initialPrompt ?? '',
  );
  const [draft, setDraft] = useState(initialProject ? '' : initialPrompt ?? '');
  const [engine, setEngine] = useState<EngineType>(() => {
    const preferred =
      initialProject?.engine ?? (configStatus.aiConfigured ? 'ai' : 'engine');
    if (preferred === 'ai' && aiMaintenance) return 'engine';
    if (preferred === 'yandexgpt' && yandexMaintenance) return 'engine';
    return preferred;
  });
  const [layout, setLayout] = useState<LayoutType>(
    initialProject?.layout ?? initialLayout ?? 'landing',
  );
  const [slug, setSlug] = useState(initialProject?.slug ?? 'project.site');
  const [html, setHtml] = useState(initialProject?.html ?? '');
  const [screensCount, setScreensCount] = useState(initialProject?.screensCount ?? 6);
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');
  const [previewHasUpdate, setPreviewHasUpdate] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gemmaSheetOpen, setGemmaSheetOpen] = useState(false);
  const [gemmaReady, setGemmaReady] = useState(() => Boolean(getLoadedGemmaModel()));
  const [gemma4SheetOpen, setGemma4SheetOpen] = useState(false);
  const [gemma4OnnxReady, setGemma4OnnxReady] = useState(() => isGemma4OnnxLoaded());

  const [messages, setMessages] = useState<LocalChatMessage[]>(() => {
    if (initialProject) {
      return [
        {
          id: 'welcome-existing',
          role: 'assistant',
          content: `Открыл проект «${initialProject.title}». Напиши, что поменять — цвета, тему, название или какие блоки добавить.`,
          engine: 'engine',
          didUpdateSite: false,
          persisted: true,
        },
      ];
    }
    return [
      {
        id: 'welcome-new',
        role: 'assistant',
        content:
          'Привет! Опиши идею — и я соберу живой сайт. Потом сможем прямо в чате менять дизайн, тему, тексты и добавлять секции.',
        engine: 'engine',
        didUpdateSite: false,
        persisted: true,
      },
    ];
  });
  const [suggestions, setSuggestions] = useState<string[]>(
    initialProject
      ? ['Добавь отзывы', 'Сделай светлую тему', 'Добавь калькулятор стоимости']
      : STARTER_TEMPLATES.map((t) => t.label),
  );
  const [isLoadingHistory, setIsLoadingHistory] = useState(
    Boolean(initialProject?.id && uid),
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [errorLog, setErrorLog] = useState<DiagnosticLogPayload | null>(null);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ProviderTestResult | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const autoRanRef = useRef(false);

  useEffect(() => {
    void syncCachedGemmaModels();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isGenerating, errorLog, mobileTab]);

  // Load persisted chat history for signed-in existing projects
  useEffect(() => {
    const existingId = initialProject?.id;
    if (!existingId || !uid) {
      setIsLoadingHistory(false);
      return;
    }
    let cancelled = false;
    setIsLoadingHistory(true);
    loadProjectMessages(existingId, uid)
      .then((loaded) => {
        if (cancelled) return;
        if (loaded.length > 0) {
          setMessages(
            loaded.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              engine: m.engine,
              didUpdateSite: m.didUpdateSite,
              persisted: true,
            })),
          );
        }
      })
      .catch(() => {
        // Keep welcome message if history is unavailable
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialProject?.id, uid]);

  useEffect(() => {
    if (!isGenerating) return;
    setBuildStep(0);
    const id = setInterval(() => {
      setBuildStep((prev) => (prev < BUILD_STEPS.length - 1 ? prev + 1 : prev));
    }, 800);
    return () => clearInterval(id);
  }, [isGenerating]);

  const sendChatMessage = async (
    rawMessage: string,
    targetEngine: EngineType = engine,
    overrideLayout?: LayoutType,
  ) => {
    const text = rawMessage.trim();
    if (!text || isGenerating) return;

    if (
      (targetEngine === 'ai' && aiMaintenance) ||
      (targetEngine === 'yandexgpt' && yandexMaintenance)
    ) {
      toast.info(
        `${ENGINE_LABEL[targetEngine]} временно на техработах — используйте «Движок».`,
      );
      setEngine('engine');
      return;
    }

    triggerHaptic(10, hapticsEnabled);
    const activeLayout = overrideLayout ?? layout;
    if (overrideLayout) setLayout(overrideLayout);

    setErrorLog(null);
    setLastFailedInput(null);
    setDraft('');
    setIsGenerating(true);

    const userMsg: LocalChatMessage = {
      id: makeTempId(),
      role: 'user',
      content: text,
      engine: targetEngine,
      didUpdateSite: false,
      persisted: false,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    const effectivePrompt = projectPrompt.trim() || text;

    try {
      let assistantReply = '';
      let nextSite:
        | {
            title: string;
            slug: string;
            html: string;
            screensCount: number;
            engine: EngineType;
            layout: LayoutType;
          }
        | undefined;
      let nextSuggestions: string[] = [];

      if (targetEngine === 'ai' || targetEngine === 'yandexgpt') {
        const res = await generateWithAiProvider({
          provider: targetEngine,
          prompt: effectivePrompt,
          layout: activeLayout,
          refinement: html ? text : undefined,
          currentHtml: html || undefined,
          messages: nextHistory
            .filter((m) => m.id !== 'welcome-new' && m.id !== 'welcome-existing')
            .slice(-10)
            .map((m) => ({ role: m.role, content: m.content })),
        });
        assistantReply = res.reply;
        nextSite = res.site;
        nextSuggestions = res.didUpdateSite
          ? ['Сделай светлее', 'Добавь отзывы', 'Добавь контакты']
          : ['Собери лендинг', 'Сделай магазин', 'Собери дашборд'];
      } else if (targetEngine === 'firebase-gemma') {
        const res = await generateWithFirebaseGemma4({
          message: text,
          currentPrompt: effectivePrompt,
          currentLayout: activeLayout,
          currentTitle: title,
          currentSlug: slug,
          currentHtml: html,
          history: nextHistory
            .slice(0, -1)
            .filter((m) => m.id !== 'welcome-new' && m.id !== 'welcome-existing')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
        });
        assistantReply = res.reply;
        nextSite = res.updatedSite;
        nextSuggestions = res.suggestions;
        setLayout(res.layout);
      } else if (targetEngine === 'gemma') {
        const res = await generateWithLocalGemma({
          message: text,
          currentPrompt: effectivePrompt,
          currentLayout: activeLayout,
          currentTitle: title,
          currentSlug: slug,
          currentHtml: html,
          history: nextHistory
            .slice(0, -1)
            .filter((m) => m.id !== 'welcome-new' && m.id !== 'welcome-existing')
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
        });
        assistantReply = res.reply;
        nextSite = res.updatedSite;
        nextSuggestions = res.suggestions;
        setLayout(res.layout);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 360));
        const res = converseWithBuiltinEngine({
          message: text,
          currentPrompt: effectivePrompt,
          currentLayout: activeLayout,
          currentTitle: title,
          currentSlug: slug,
          currentHtml: html,
        });
        assistantReply = res.reply;
        nextSite = res.updatedSite;
        nextSuggestions = res.suggestions;
        setLayout(res.layout);
      }

      const assistantMsg: LocalChatMessage = {
        id: makeTempId(),
        role: 'assistant',
        content: assistantReply,
        engine: targetEngine,
        didUpdateSite: Boolean(nextSite),
        persisted: false,
      };

      const fullMsgs = [...nextHistory, assistantMsg];
      setMessages(fullMsgs);
      setSuggestions(nextSuggestions);
      setEngine(targetEngine);

      if (nextSite) {
        const nextTitle = nextSite.title || title || 'Новый проект';
        const nextPrompt = projectPrompt.trim() || text;
        setTitle(nextTitle);
        setProjectPrompt(nextPrompt);
        setSlug(nextSite.slug);
        setHtml(nextSite.html);
        setScreensCount(nextSite.screensCount);
        setPreviewHasUpdate(true);

        if (uid) {
          const payload = {
            title: nextTitle,
            prompt: nextPrompt,
            engine: targetEngine,
            layout: nextSite.layout,
            slug: nextSite.slug,
            html: nextSite.html,
            screensCount: nextSite.screensCount,
          };

          let activeProjectId = projectId;
          let cloudSaved = false;
          try {
            if (activeProjectId) {
              await updateProjectRecord(activeProjectId, payload);
              setDirty(false);
              cloudSaved = true;
              toast.success('Сайт обновлён');
            } else {
              activeProjectId = await createProjectRecord(uid, payload);
              setProjectId(activeProjectId);
              setDirty(false);
              cloudSaved = true;
              onSaved(activeProjectId);
              toast.success('Сайт создан и сохранён');
            }
          } catch (saveError) {
            setDirty(true);
            toast.warning('Макет готов локально, но не сохранён в облако', {
              description: formatCloudError(saveError),
            });
          }

          if (cloudSaved && activeProjectId) {
            const toPersist = fullMsgs.filter(
              (m) =>
                !m.persisted &&
                m.id !== 'welcome-new' &&
                m.id !== 'welcome-existing',
            );
            for (const msg of toPersist) {
              try {
                await appendProjectMessage(activeProjectId, uid, {
                  role: msg.role,
                  content: msg.content,
                  engine: msg.engine,
                  didUpdateSite: msg.didUpdateSite,
                });
              } catch {
                // Keep UI responsive
              }
            }
            setMessages((prev) => prev.map((m) => ({ ...m, persisted: true })));
          }
        } else {
          setDirty(true);
          toast.success('Макет обновлён (откройте вкладку «Превью»)');
        }
      } else if (projectId && uid) {
        try {
          await appendProjectMessage(projectId, uid, {
            role: userMsg.role,
            content: userMsg.content,
            engine: userMsg.engine,
            didUpdateSite: false,
          });
          await appendProjectMessage(projectId, uid, {
            role: assistantMsg.role,
            content: assistantMsg.content,
            engine: assistantMsg.engine,
            didUpdateSite: false,
          });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === userMsg.id || m.id === assistantMsg.id
                ? { ...m, persisted: true }
                : m,
            ),
          );
        } catch {
          // Ignore single log failure
        }
      }
    } catch (error) {
      const err = error as Error & { code?: string; status?: number; detail?: string };
      setLastFailedInput(text);
      setErrorLog({
        action: 'generate',
        timestamp: new Date().toISOString(),
        provider: targetEngine,
        layout: activeLayout,
        status: err.status,
        code: err.code,
        message: err.message || 'Не удалось получить ответ.',
        detail: err.detail && err.detail !== err.message ? err.detail : undefined,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Auto-run prompt if launched directly from Home / Templates
  useEffect(() => {
    if (
      !autoRanRef.current &&
      !initialProject &&
      initialPrompt &&
      initialPrompt.trim().length > 0
    ) {
      autoRanRef.current = true;
      void sendChatMessage(initialPrompt, 'engine', initialLayout);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    if (!html) {
      toast.error('Сначала соберите сайт в чате');
      return;
    }
    if (!uid) {
      onRequestSignIn();
      return;
    }
    triggerHaptic(10, hapticsEnabled);
    setIsSaving(true);
    try {
      const payload = {
        title: title.trim() || 'Новый проект',
        prompt: projectPrompt.trim() || 'Описание проекта',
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
      toast.success('Сохранено в облако');
    } catch (error) {
      toast.error('Не удалось сохранить проект', {
        description: formatCloudError(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestServer = async () => {
    triggerHaptic(8, hapticsEnabled);
    setIsTesting(true);
    setTestResult(null);
    const startedAt = Date.now();
    try {
      if (engine === 'gemma') {
        setGemmaSheetOpen(true);
        return;
      }
      if (engine === 'firebase-gemma') {
        setGemma4SheetOpen(true);
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setTestResult({
          ok: false,
          provider: engine,
          status: 0,
          latencyMs: 0,
          endpoint: '/api/config-status',
          error: 'Нет подключения к интернету. Встроенный движок работает локально.',
        });
        toast.error('Устройство офлайн');
        return;
      }
      if (engine === 'engine') {
        const res = await fetch('/api/config-status');
        if (!res.ok) {
          throw new Error(`Сервер вернул статус ${res.status}`);
        }
        await fetchConfigStatus();
        setTestResult({
          ok: true,
          provider: 'engine',
          status: 200,
          latencyMs: Date.now() - startedAt,
          endpoint: '/api/config-status',
          reply: 'Сервер доступен, встроенный движок работает.',
        });
        toast.success('Проверка пройдена');
      } else {
        const result = await testAiProvider(engine);
        setTestResult(result);
        if (result.ok) {
          toast.success(`${ENGINE_LABEL[engine]} отвечает (${result.latencyMs} мс)`);
        } else {
          toast.error(`${ENGINE_LABEL[engine]} вернул ошибку (${result.status || 'сеть'})`);
        }
      }
    } catch (error) {
      setTestResult({
        ok: false,
        provider: engine === 'yandexgpt' || engine === 'ai' ? engine : 'engine',
        status: 0,
        latencyMs: Date.now() - startedAt,
        endpoint: '/api/config-status',
        error: error instanceof Error ? error.message : 'Нет ответа от сервера',
      });
      toast.error('Ошибка проверки сервера');
    } finally {
      setIsTesting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!html) return;
    const ok = await copyTextToClipboard(html);
    if (ok) {
      setCopiedCode(true);
      toast.success('HTML-код скопирован');
      setTimeout(() => setCopiedCode(false), 1800);
    } else {
      toast.error('Не удалось скопировать код');
    }
  };

  const handleSuggestionClick = (label: string) => {
    const template = STARTER_TEMPLATES.find((t) => t.label === label);
    if (template) {
      void sendChatMessage(template.prompt, engine, template.layout);
      return;
    }
    void sendChatMessage(label, engine);
  };

  const chatPane = (
    <div className="flex h-full min-h-0 flex-col bg-background lg:rounded-[24px] lg:border lg:border-border lg:bg-surface-container">
      {/* Compact Engine Row (Desktop & Mobile) */}
      <div className="shrink-0 space-y-2 border-b border-border px-3 py-2.5">
        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            disabled={aiMaintenance}
            onClick={() => {
              if (!aiMaintenance) setEngine('ai');
            }}
            className={cn(
              'm3-press flex min-h-[42px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-[10px] font-medium',
              aiMaintenance
                ? 'cursor-not-allowed border-amber-400/20 bg-amber-400/[0.04] text-muted-foreground'
                : engine === 'ai'
                  ? 'border-acid bg-acid/12 text-foreground'
                  : 'border-border bg-background/50 text-muted-foreground',
            )}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              {aiMaintenance ? (
                <Wrench className="h-3 w-3 shrink-0 text-amber-400" />
              ) : (
                <Sparkles className="h-3 w-3 shrink-0 text-acid" />
              )}
              ИИ
            </span>
            {aiMaintenance && (
              <span className="text-[8.5px] leading-tight text-amber-300/85">
                Ремонт
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              setEngine('engine');
            }}
            className={cn(
              'm3-press flex min-h-[42px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-[10px] font-medium',
              engine === 'engine'
                ? 'border-acid bg-acid/12 text-foreground'
                : 'border-border bg-background/50 text-muted-foreground',
            )}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              <Cpu className="h-3 w-3 shrink-0 text-acid" />
              Движок
            </span>
            <span className="text-[8.5px] leading-tight text-acid/90">
              Готов
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              if (getLoadedGemmaModel()) {
                setGemmaReady(true);
                setEngine('gemma');
              } else {
                setGemmaSheetOpen(true);
              }
            }}
            className={cn(
              'm3-press flex min-h-[42px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-[10px] font-medium',
              engine === 'gemma'
                ? 'border-acid bg-acid/12 text-foreground'
                : 'border-border bg-background/50 text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              <Sparkles
                className={cn(
                  'h-3 w-3 shrink-0',
                  gemmaReady || engine === 'gemma' ? 'text-acid' : 'text-muted-foreground',
                )}
              />
              Gemma3
            </span>
            <span
              className={cn(
                'text-[8.5px] leading-tight',
                gemmaReady ? 'text-acid/90' : 'text-muted-foreground',
              )}
            >
              {gemmaReady ? 'Активна' : 'Скачать'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8, hapticsEnabled);
              const g4Source = getGemma4Source();
              const needsOnDeviceWarning =
                g4Source === 'firebase-on-device' && !hasSystemPromptApi();
              if (engine === 'firebase-gemma' || needsOnDeviceWarning) {
                setGemma4SheetOpen(true);
              } else if (g4Source !== 'onnx-direct' || isGemma4OnnxLoaded()) {
                setEngine('firebase-gemma');
              } else {
                setGemma4SheetOpen(true);
              }
            }}
            className={cn(
              'm3-press flex min-h-[42px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-[10px] font-medium',
              engine === 'firebase-gemma'
                ? 'border-acid bg-acid/12 text-foreground'
                : 'border-border bg-background/50 text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              <Flame
                className={cn(
                  'h-3 w-3 shrink-0',
                  engine === 'firebase-gemma' || gemma4OnnxReady
                    ? 'text-acid'
                    : 'text-muted-foreground',
                )}
              />
              Gemma4
            </span>
            <span
              className={cn(
                'text-[8.5px] leading-tight',
                engine === 'firebase-gemma' || gemma4OnnxReady
                  ? 'text-acid/90'
                  : 'text-muted-foreground',
              )}
            >
              {gemma4OnnxReady ? 'В ОЗУ' : 'Firebase'}
            </span>
          </button>

          <button
            type="button"
            disabled={yandexMaintenance}
            onClick={() => {
              if (!yandexMaintenance) setEngine('yandexgpt');
            }}
            className={cn(
              'm3-press flex min-h-[42px] flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-[10px] font-medium',
              yandexMaintenance
                ? 'cursor-not-allowed border-amber-400/20 bg-amber-400/[0.04] text-muted-foreground'
                : engine === 'yandexgpt'
                  ? 'border-acid bg-acid/12 text-foreground'
                  : 'border-border bg-background/50 text-muted-foreground',
            )}
          >
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap">
              {yandexMaintenance ? (
                <Wrench className="h-3 w-3 shrink-0 text-amber-400" />
              ) : (
                <Globe className="h-3 w-3 shrink-0 text-acid" />
              )}
              Yandex
            </span>
            {yandexMaintenance && (
              <span className="text-[8.5px] leading-tight text-amber-300/85">
                Ремонт
              </span>
            )}
          </button>
        </div>

        {testResult &&
          (testResult.ok ? (
            <div className="flex items-center justify-between rounded-xl bg-acid/10 px-3 py-2 text-xs text-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-acid" />
                {ENGINE_LABEL[testResult.provider]}: OK
              </span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {testResult.latencyMs} мс
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
              <div className="flex items-start gap-2">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">
                    Ай-ой! Похоже, произошла ошибка!
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Если вы — проверенный разработчик — можете посмотреть лог!
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      downloadDiagnosticLog({
                        action: 'test',
                        timestamp: new Date().toISOString(),
                        provider: testResult.provider,
                        status: testResult.status,
                        latencyMs: testResult.latencyMs,
                        endpoint: testResult.endpoint,
                        folderId: testResult.folderId,
                        model: testResult.model,
                        message:
                          testResult.error ||
                          `Ошибка проверки (${testResult.status || 'сеть'})`,
                        detail: testResult.detail,
                        attempts: testResult.attempts,
                        availableModels: testResult.availableModels,
                      })
                    }
                    className="m3-press mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 text-xs font-medium text-foreground"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Скачать лог
                  </button>
                </div>
              </div>
            </div>
          ))}
      </div>

      {/* Scrollable Chat Timeline */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-4">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-acid" />
            Загружаю переписку…
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col',
                msg.role === 'user' ? 'items-end' : 'items-start',
              )}
            >
              <div
                className={cn(
                  'max-w-[88%] rounded-[20px] px-4 py-3 text-[14px] leading-relaxed',
                  msg.role === 'user'
                    ? 'rounded-br-md bg-primary text-primary-foreground font-medium'
                    : 'rounded-bl-md border border-border bg-surface-container text-foreground lg:bg-background/80',
                )}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    <span>{ENGINE_LABEL[msg.engine]}</span>
                    {msg.didUpdateSite && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-acid">сайт обновлён</span>
                      </>
                    )}
                  </div>
                )}
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                {msg.role === 'assistant' && msg.didUpdateSite && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8, hapticsEnabled);
                      setPreviewHasUpdate(false);
                      setMobileTab('preview');
                    }}
                    className="m3-press mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-acid/15 px-3 text-xs font-semibold text-acid lg:hidden"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Открыть превью
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        {isGenerating && (
          <div className="flex items-start">
            <div className="rounded-[20px] rounded-bl-md border border-acid/30 bg-surface-container px-4 py-3 text-sm">
              <div className="flex items-center gap-2 font-medium text-acid">
                <Loader2 className="h-4 w-4 animate-spin" />
                {ENGINE_LABEL[engine]} собирает…
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {BUILD_STEPS[buildStep]}
              </p>
            </div>
          </div>
        )}

        {errorLog && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <div className="min-w-0">
                <p className="font-semibold text-foreground">
                  Ай-ой! Похоже, произошла ошибка!
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Если вы — проверенный разработчик — можете посмотреть лог!
                </p>
                <details className="mt-1.5 text-[11px] text-foreground/75">
                  <summary className="cursor-pointer select-none text-destructive/90 hover:underline">
                    Показать причину
                  </summary>
                  <p className="mt-1 break-words rounded-lg bg-black/30 p-2 font-mono text-[10px] leading-relaxed">
                    {errorLog.message}
                    {errorLog.detail ? `\n${errorLog.detail}` : ''}
                  </p>
                </details>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadDiagnosticLog(errorLog)}
                className="m3-press inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3.5 text-xs font-medium text-foreground"
              >
                <Download className="h-3.5 w-3.5" />
                Скачать лог
              </button>
              {errorLog.provider === 'firebase-gemma' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8, hapticsEnabled);
                    setGemmaSheetOpen(true);
                  }}
                  className="m3-press inline-flex h-10 items-center gap-1.5 rounded-xl bg-acid/15 px-3.5 text-xs font-semibold text-acid"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Открыть Gemma 3 270M
                </button>
              )}
              {errorLog.provider === 'firebase-gemma' &&
                (errorLog.code === 'AI_LOGIC_DENIED' ||
                  /firebasevertexai|access_denied|403/i.test(errorLog.detail || '')) && (
                  <button
                    type="button"
                    onClick={async () => {
                      triggerHaptic(8, hapticsEnabled);
                      const ok = await copyTextToClipboard(FIREBASE_AI_LOGIC_CONSOLE_URL);
                      if (ok) toast.success('Ссылка на Firebase AI Logic скопирована');
                      else toast.error('Не удалось скопировать ссылку');
                    }}
                    className="m3-press inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 text-xs font-medium text-amber-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Ссылка AI Logic
                  </button>
                )}
              {lastFailedInput && (
                <button
                  type="button"
                  onClick={() => {
                    setEngine('engine');
                    void sendChatMessage(lastFailedInput, 'engine');
                  }}
                  className="m3-press inline-flex h-10 items-center gap-1.5 rounded-xl bg-surface-high px-3.5 text-xs font-medium text-foreground"
                >
                  <Cpu className="h-3.5 w-3.5 text-acid" />
                  Обсудить с Движком
                </button>
              )}
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Swipeable Suggestions + Sticky Bottom Composer */}
      <div className="shrink-0 space-y-2 border-t border-border bg-surface-container/95 px-3 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom,0px))] backdrop-blur lg:rounded-b-[24px] lg:bg-transparent lg:pb-3">
        {suggestions.length > 0 && !isGenerating && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleSuggestionClick(item)}
                className="m3-press min-h-[36px] shrink-0 whitespace-nowrap rounded-full border border-border bg-background/80 px-3.5 text-xs font-medium text-foreground/85 hover:border-acid/50 hover:text-acid"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendChatMessage(draft, engine);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            rows={1}
            value={draft}
            maxLength={2000}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendChatMessage(draft, engine);
              }
            }}
            placeholder={
              html
                ? 'Что изменить? «светлая тема», «добавь отзывы»…'
                : 'Опиши сайт или напиши «привет»…'
            }
            className="max-h-28 min-h-[48px] flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-3 text-[15px] leading-snug text-foreground placeholder:text-muted-foreground/70 focus:border-acid/60 focus:outline-none focus:ring-2 focus:ring-acid/20"
          />
          <button
            type="submit"
            disabled={isGenerating || draft.trim().length === 0}
            aria-label="Отправить сообщение"
            className="m3-press flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground disabled:pointer-events-none disabled:opacity-40"
          >
            {isGenerating ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </button>
        </form>
      </div>
    </div>
  );

  const emptyPreview = (
    <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-[24px] border border-dashed border-border bg-surface-container/60 p-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-acid/15 text-acid">
        <Eye className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-foreground">
        Здесь появится живой сайт
      </h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Напиши сообщение в чат — <strong>{ENGINE_LABEL[engine]}</strong> соберёт
        интерактивный макет и обновит предпросмотр.
      </p>
      <button
        type="button"
        onClick={() => {
          setMobileTab('chat');
          void sendChatMessage(STARTER_TEMPLATES[0].prompt, 'engine', 'landing');
        }}
        className="m3-press mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
      >
        <Cpu className="h-4 w-4" />
        Собрать пример «Кофейня»
      </button>
    </div>
  );

  return (
    <div className="flex h-[100dvh] flex-col bg-background text-foreground">
      {/* Compact Android Top App Bar (56px) */}
      <header className="shrink-0 border-b border-border bg-surface-container/95 backdrop-blur-md pt-safe">
        <div className="flex h-14 items-center justify-between gap-2 px-2 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                onBack();
              }}
              aria-label="Назад"
              className="m3-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-white/[0.06]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setDirty(true);
              }}
              placeholder="Новый сайт"
              maxLength={120}
              className="h-10 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-[16px] font-semibold text-foreground placeholder:text-muted-foreground/70 focus:bg-background focus:outline-none focus:ring-1 focus:ring-acid/40"
            />
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {html && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={isSaving || (Boolean(uid) && !dirty && Boolean(projectId))}
                className="m3-press inline-flex h-10 items-center gap-1.5 rounded-full bg-surface-high px-3.5 text-xs font-semibold text-foreground hover:text-acid disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : !uid || dirty || !projectId ? (
                  <Save className="h-3.5 w-3.5 text-acid" />
                ) : (
                  <Check className="h-3.5 w-3.5 text-acid" />
                )}
                <span className="hidden sm:inline">
                  {!uid ? 'Сохранить' : dirty || !projectId ? 'Сохранить' : 'Сохранено'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8, hapticsEnabled);
                setSettingsOpen(true);
              }}
              aria-label="Параметры и действия"
              className="m3-press flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-white/[0.06]"
            >
              <MoreVertical className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mobile Material 3 Segmented Tab Bar (44px) */}
        <div
          className="grid h-11 grid-cols-3 border-t border-border/60 lg:hidden"
          role="tablist"
          aria-label="Режим студии"
        >
          {(
            [
              { id: 'chat', label: 'Чат', icon: MessageSquare },
              { id: 'preview', label: 'Превью', icon: Eye },
              { id: 'code', label: 'Код', icon: Code2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  triggerHaptic(8, hapticsEnabled);
                  setMobileTab(id);
                  if (id === 'preview') setPreviewHasUpdate(false);
                }}
                className={cn(
                  'relative flex h-full items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors',
                  active ? 'text-acid' : 'text-muted-foreground',
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {id === 'preview' && previewHasUpdate && !active && (
                  <span
                    className="h-2 w-2 rounded-full bg-acid"
                    aria-label="Есть обновления"
                  />
                )}
                {active && (
                  <span className="absolute bottom-0 left-4 right-4 h-[3px] rounded-t-full bg-acid" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area: Single Tab on Mobile, Split View on Tablet/Desktop */}
      <div className="min-h-0 flex-1 overflow-hidden lg:p-4">
        {/* Mobile Active View */}
        <div className="h-full lg:hidden">
          {mobileTab === 'chat' && chatPane}
          {mobileTab === 'preview' && (
            <div className="h-full p-2.5 pb-safe">
              {html ? (
                <SitePreview
                  title={title || 'Проект'}
                  slug={slug}
                  html={html}
                  screensCount={screensCount}
                  defaultViewport="fit"
                  hideTabSwitch
                />
              ) : (
                emptyPreview
              )}
            </div>
          )}
          {mobileTab === 'code' && (
            <div className="flex h-full flex-col p-2.5 pb-safe">
              {html ? (
                <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-surface-container">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {slug || 'project.site'}.html
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyCode()}
                        className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface-high px-3 text-xs font-medium text-foreground"
                      >
                        {copiedCode ? (
                          <Check className="h-3.5 w-3.5 text-acid" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Копия
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const ok = downloadHtmlFile(title || 'Проект', html);
                          if (ok) toast.success('HTML-файл скачан');
                          else toast.error('Не удалось скачать HTML-файл');
                        }}
                        className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface-high px-3 text-xs font-medium text-foreground"
                      >
                        <Download className="h-3.5 w-3.5" />
                        .html
                      </button>
                    </div>
                  </div>
                  <pre className="flex-1 overflow-auto bg-[#060608] p-3.5 font-mono text-xs leading-relaxed text-white/85">
                    <code>{html}</code>
                  </pre>
                </div>
              ) : (
                emptyPreview
              )}
            </div>
          )}
        </div>

        {/* Tablet / Desktop 2-Pane Split View */}
        <div className="hidden h-full grid-cols-[410px_1fr] gap-4 lg:grid">
          <div className="min-h-0">{chatPane}</div>
          <div className="min-h-0">
            {html ? (
              <SitePreview
                title={title || 'Проект'}
                slug={slug}
                html={html}
                screensCount={screensCount}
                defaultViewport="desktop"
              />
            ) : (
              emptyPreview
            )}
          </div>
        </div>
      </div>

      {/* Editor Actions & Settings Bottom Sheet */}
      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Настройки проекта"
        description={slug || 'Новый прототип'}
      >
        <div className="space-y-5">
          <div>
            <div className="mb-2 text-xs font-semibold text-muted-foreground">
              Формат сайта
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LAYOUT_OPTIONS.map((opt) => {
                const active = layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(8, hapticsEnabled);
                      setLayout(opt.id);
                      setDirty(true);
                    }}
                    className={cn(
                      'm3-press min-h-[48px] rounded-2xl border px-3 text-left text-sm font-medium',
                      active
                        ? 'border-acid bg-acid/12 text-foreground'
                        : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-border pt-3">
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setGemmaSheetOpen(true);
              }}
              className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
            >
              <Sparkles className="h-5 w-5 text-acid" />
              Локальная ИИ Gemma 3 (скачивание)
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                setGemma4SheetOpen(true);
              }}
              className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
            >
              <Flame className="h-5 w-5 text-acid" />
              Gemma 4 · Firebase AI Logic
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                void handleTestServer();
              }}
              disabled={isTesting}
              className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
            >
              {isTesting ? (
                <Loader2 className="h-5 w-5 animate-spin text-acid" />
              ) : (
                <Activity className="h-5 w-5 text-acid" />
              )}
              Проверка сервера
            </button>

            {html && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void handleCopyCode();
                    setSettingsOpen(false);
                  }}
                  className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
                >
                  <Copy className="h-5 w-5 text-muted-foreground" />
                  Копировать HTML-код
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ok = downloadHtmlFile(title || 'Проект', html);
                    if (ok) toast.success('HTML-файл скачан');
                    else toast.error('Не удалось скачать HTML-файл');
                    setSettingsOpen(false);
                  }}
                  className="m3-press flex min-h-[52px] w-full items-center gap-3 rounded-2xl px-3.5 text-left text-[15px] font-medium text-foreground hover:bg-white/[0.06]"
                >
                  <Download className="h-5 w-5 text-muted-foreground" />
                  Скачать HTML-файл
                </button>
              </>
            )}
          </div>
        </div>
      </BottomSheet>

      <GemmaSheet
        open={gemmaSheetOpen}
        onClose={() => {
          setGemmaSheetOpen(false);
          setGemmaReady(Boolean(getLoadedGemmaModel()));
        }}
        hapticsEnabled={hapticsEnabled}
        onReady={() => {
          setGemmaReady(true);
          setEngine('gemma');
          setGemmaSheetOpen(false);
        }}
      />

      <Gemma4Sheet
        open={gemma4SheetOpen}
        onClose={() => {
          setGemma4SheetOpen(false);
          setGemma4OnnxReady(isGemma4OnnxLoaded());
        }}
        hapticsEnabled={hapticsEnabled}
        onReady={() => {
          setGemma4OnnxReady(isGemma4OnnxLoaded());
          setEngine('firebase-gemma');
          setGemma4SheetOpen(false);
        }}
      />
    </div>
  );
}
