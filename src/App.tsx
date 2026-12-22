import { useCallback, useState } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { ErrorBoundary } from '@/components/error-boundary';
import { AuthProvider, type AuthLaunchIntent } from '@/components/auth-dialog';
import { Landing } from '@/components/landing/landing';
import { Dashboard } from '@/components/workspace/dashboard';

export default function App() {
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [launchIntent, setLaunchIntent] = useState<AuthLaunchIntent | undefined>(
    undefined,
  );

  const enterWorkspace = useCallback((intent?: AuthLaunchIntent) => {
    setLaunchIntent(intent);
    setView('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const backToLanding = useCallback(() => {
    setView('landing');
    setLaunchIntent(undefined);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider onEnterWorkspace={enterWorkspace}>
        {view === 'dashboard' ? (
          <Dashboard
            key={launchIntent?.initialPrompt ?? (launchIntent?.openNewProject ? 'new' : 'list')}
            onBackToLanding={backToLanding}
            initialPrompt={launchIntent?.initialPrompt}
            startWithNewProject={Boolean(launchIntent?.openNewProject)}
          />
        ) : (
          <Landing />
        )}
        <Toaster position="bottom-right" />
      </AuthProvider>
    </ErrorBoundary>
  );
}
