import type { ReactNode } from 'react';
import {
  FolderKanban,
  Home,
  LayoutGrid,
  Plus,
  UserRound,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logomark } from '@/components/landing/logomark';
import { triggerHaptic } from '@/lib/android-settings';

export type AppTab = 'home' | 'projects' | 'templates' | 'profile';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'projects', label: 'Проекты', icon: FolderKanban },
  { id: 'templates', label: 'Шаблоны', icon: LayoutGrid },
  { id: 'profile', label: 'Профиль', icon: UserRound },
];

export function AndroidShell({
  activeTab,
  onTabChange,
  onNewProject,
  headerTitle,
  headerRight,
  showFab = false,
  fitViewport = false,
  hapticsEnabled = true,
  children,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onNewProject: () => void;
  headerTitle: string;
  headerRight?: ReactNode;
  showFab?: boolean;
  fitViewport?: boolean;
  hapticsEnabled?: boolean;
  children: ReactNode;
}) {
  const handleTab = (tab: AppTab) => {
    triggerHaptic(8, hapticsEnabled);
    onTabChange(tab);
  };

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* Material 3 Navigation Rail for Tablet / Desktop */}
      <aside className="hidden h-full w-[88px] shrink-0 flex-col items-center justify-between border-r border-border bg-surface-container py-5 lg:flex">
        <div className="flex flex-col items-center gap-6">
          <button
            type="button"
            onClick={() => handleTab('home')}
            className="m3-press flex h-12 w-12 items-center justify-center rounded-2xl hover:bg-white/[0.06]"
            title="Прототипика"
            aria-label="На главную"
          >
            <Logomark className="h-7 w-7" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(12, hapticsEnabled);
              onNewProject();
            }}
            aria-label="Создать новый проект"
            title="Новый проект"
            className="m3-press flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary text-primary-foreground shadow-lg shadow-black/40 hover:brightness-95"
          >
            <Plus className="h-6 w-6 stroke-[2.25]" />
          </button>

          <nav className="mt-2 flex flex-col items-center gap-2" aria-label="Разделы">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className="m3-press group flex w-[72px] flex-col items-center gap-1 py-1"
                >
                  <span
                    className={cn(
                      'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                      active
                        ? 'bg-acid/20 text-acid'
                        : 'text-muted-foreground group-hover:bg-white/[0.06] group-hover:text-foreground',
                    )}
                  >
                    <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                  </span>
                  <span
                    className={cn(
                      'whitespace-nowrap text-[11px] font-medium transition-colors',
                      active ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        {/* Compact Android Top App Bar */}
        <header className="shrink-0 border-b border-border/80 bg-background/95 backdrop-blur-md pt-safe">
          <div className="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-2 px-3.5 lg:h-16 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <Logomark className="h-6 w-6 shrink-0 lg:hidden" />
              <h1 className="truncate text-[17px] font-semibold tracking-tight text-foreground lg:text-xl">
                {headerTitle}
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">{headerRight}</div>
          </div>
        </header>

        {/* Main Screen Container */}
        <main
          className={cn(
            'mx-auto w-full max-w-6xl flex-1 min-h-0 overscroll-contain px-3 pt-3 lg:overflow-y-auto lg:px-8 lg:pb-8 lg:pt-6',
            fitViewport
              ? 'flex flex-col overflow-hidden pb-[calc(70px+env(safe-area-inset-bottom,0px))] lg:block'
              : 'overflow-y-auto pb-[calc(88px+env(safe-area-inset-bottom,0px))]',
          )}
        >
          {children}
        </main>
      </div>

      {/* Android Floating Action Button (FAB) */}
      {showFab && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(12, hapticsEnabled);
            onNewProject();
          }}
          aria-label="Создать проект"
          className="m3-press fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] right-3.5 z-30 inline-flex h-13 items-center gap-2 rounded-[16px] bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-xl shadow-black/50 lg:hidden"
        >
          <Plus className="h-5 w-5 stroke-[2.3]" />
          <span>Создать</span>
        </button>
      )}

      {/* Material 3 Bottom Navigation Bar (Mobile / Android Phone) */}
      <nav
        aria-label="Нижняя навигация"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface-container/95 backdrop-blur-lg pb-safe lg:hidden"
      >
        <div className="grid h-[60px] grid-cols-4 items-center px-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTab(id)}
                aria-current={active ? 'page' : undefined}
                className="m3-press flex h-full min-h-[48px] flex-col items-center justify-center gap-0.5"
              >
                <span
                  className={cn(
                    'flex h-7 w-14 items-center justify-center rounded-full transition-colors',
                    active ? 'bg-acid/20 text-acid' : 'text-muted-foreground',
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                </span>
                <span
                  className={cn(
                    'whitespace-nowrap text-[10px] font-medium leading-none tracking-tight',
                    active ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
