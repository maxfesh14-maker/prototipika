import { useCallback, useEffect, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { ErrorBoundary } from '@/components/error-boundary';
import {
  AuthProvider,
  useAuth,
  type AuthLaunchIntent,
} from '@/components/auth-dialog';
import { OfflineIndicator, PWAInstallButton } from '@/components/pwa-install';
import { AndroidShell, type AppTab } from '@/components/android/android-shell';
import { HomeScreen } from '@/components/android/home-screen';
import { ProjectsScreen } from '@/components/android/projects-screen';
import { TemplatesScreen } from '@/components/android/templates-screen';
import { ProfileScreen } from '@/components/android/profile-screen';
import { ProjectEditor } from '@/components/workspace/project-editor';
import {
  fetchConfigStatus,
  type BackendConfigStatus,
} from '@/components/workspace/api';
import {
  subscribeUserProjects,
  type ProjectRecord,
} from '@/lib/projects';
import { type LayoutType } from '@/lib/site-engine';
import {
  applyAndroidPreferences,
  loadAndroidPreferences,
  saveAndroidPreferences,
  type AndroidPreferences,
} from '@/lib/android-settings';

const TAB_TITLE: Record<AppTab, string> = {
  home: 'Прототипика',
  projects: 'Мои проекты',
  templates: 'Шаблоны',
  profile: 'Профиль',
};

function AndroidAppContent({
  prefs,
  onChangePrefs,
  pendingIntent,
  onConsumeIntent,
}: {
  prefs: AndroidPreferences;
  onChangePrefs: (next: AndroidPreferences) => void;
  pendingIntent: AuthLaunchIntent | null;
  onConsumeIntent: () => void;
}) {
  const { user, openAuth } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [editorOpen, setEditorOpen] = useState(false);
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(null);
  const [draftPrompt, setDraftPrompt] = useState<string | undefined>(undefined);
  const [draftLayout, setDraftLayout] = useState<LayoutType | undefined>(undefined);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [configStatus, setConfigStatus] = useState<BackendConfigStatus>({
    aiConfigured: false,
    yandexConfigured: false,
    hasApiKey: false,
    hasFolderId: false,
    maintenance: { ai: true, yandexgpt: true },
  });

  useEffect(() => {
    void fetchConfigStatus().then(setConfigStatus).catch(() => {});
  }, []);

  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!uid) {
      setProjects([]);
      setLoadingProjects(false);
      setLoadError(null);
      return;
    }
    setLoadingProjects(true);
    setLoadError(null);
    const unsub = subscribeUserProjects(
      uid,
      (records) => {
        setProjects(records);
        setLoadingProjects(false);
      },
      (err) => {
        setLoadError(err.message);
        setLoadingProjects(false);
      },
    );
    return unsub;
  }, [uid]);

  useEffect(() => {
    if (!pendingIntent) return;
    if (pendingIntent.openNewProject || pendingIntent.initialPrompt) {
      setActiveProject(null);
      setDraftPrompt(pendingIntent.initialPrompt);
      setDraftLayout(undefined);
      setEditorOpen(true);
    } else {
      setActiveTab('projects');
    }
    onConsumeIntent();
  }, [pendingIntent, onConsumeIntent]);

  const openNewProject = useCallback((prompt?: string, layout?: LayoutType) => {
    setActiveProject(null);
    setDraftPrompt(prompt);
    setDraftLayout(layout);
    setEditorOpen(true);
  }, []);

  const openExistingProject = useCallback((project: ProjectRecord) => {
    setActiveProject(project);
    setDraftPrompt(undefined);
    setDraftLayout(project.layout);
    setEditorOpen(true);
  }, []);

  if (editorOpen) {
    return (
      <ProjectEditor
        key={activeProject?.id ?? `new-${draftPrompt ?? ''}-${draftLayout ?? ''}`}
        uid={uid}
        initialProject={activeProject}
        initialPrompt={draftPrompt}
        initialLayout={draftLayout}
        configStatus={configStatus}
        hapticsEnabled={prefs.haptics}
        onBack={() => {
          setEditorOpen(false);
          setActiveProject(null);
        }}
        onSaved={(savedId) => {
          const found = projects.find((p) => p.id === savedId);
          if (found) setActiveProject(found);
        }}
        onRequestSignIn={() => openAuth()}
      />
    );
  }

  return (
    <AndroidShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onNewProject={() => openNewProject()}
      headerTitle={TAB_TITLE[activeTab]}
      showFab={activeTab === 'projects'}
      fitViewport={activeTab === 'home'}
      hapticsEnabled={prefs.haptics}
      headerRight={
        <div className="flex items-center gap-2">
          <PWAInstallButton />
          {user ? (
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Открыть профиль"
              className="m3-press flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-high"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Профиль'}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-xs font-bold text-acid">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuth()}
              className="m3-press inline-flex h-9 items-center whitespace-nowrap rounded-full bg-surface-high px-3.5 text-xs font-semibold text-foreground hover:text-acid"
            >
              Войти
            </button>
          )}
        </div>
      }
    >
      {activeTab === 'home' && (
        <HomeScreen
          isSignedIn={Boolean(user)}
          userName={user?.displayName}
          recentProjects={projects}
          configStatus={configStatus}
          hapticsEnabled={prefs.haptics}
          onStartPrompt={(prompt, layout) => openNewProject(prompt, layout)}
          onOpenProject={openExistingProject}
          onGoToProjects={() => setActiveTab('projects')}
          onGoToTemplates={() => setActiveTab('templates')}
          onSignIn={() => openAuth()}
        />
      )}

      {activeTab === 'projects' && (
        <ProjectsScreen
          isSignedIn={Boolean(user)}
          projects={projects}
          loading={loadingProjects}
          loadError={loadError}
          hapticsEnabled={prefs.haptics}
          onOpenProject={openExistingProject}
          onNewProject={() => openNewProject()}
          onSignIn={() => openAuth()}
        />
      )}

      {activeTab === 'templates' && (
        <TemplatesScreen
          hapticsEnabled={prefs.haptics}
          onUseTemplate={(prompt, layout) => openNewProject(prompt, layout)}
        />
      )}

      {activeTab === 'profile' && (
        <ProfileScreen
          prefs={prefs}
          onChangePrefs={onChangePrefs}
          configStatus={configStatus}
          onRefreshConfig={setConfigStatus}
        />
      )}
    </AndroidShell>
  );
}

export default function App() {
  const [prefs, setPrefs] = useState<AndroidPreferences>(() =>
    loadAndroidPreferences(),
  );
  const [pendingIntent, setPendingIntent] = useState<AuthLaunchIntent | null>(
    null,
  );

  useEffect(() => {
    applyAndroidPreferences(prefs);
    saveAndroidPreferences(prefs);
  }, [prefs]);

  const handleEnterWorkspace = useCallback((intent?: AuthLaunchIntent) => {
    if (intent) setPendingIntent(intent);
  }, []);

  const handleConsumeIntent = useCallback(() => {
    setPendingIntent(null);
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider onEnterWorkspace={handleEnterWorkspace}>
        <AndroidAppContent
          prefs={prefs}
          onChangePrefs={setPrefs}
          pendingIntent={pendingIntent}
          onConsumeIntent={handleConsumeIntent}
        />
        <OfflineIndicator />
        <Toaster position="top-center" />
      </AuthProvider>
    </ErrorBoundary>
  );
}
