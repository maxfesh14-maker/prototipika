import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { auth, googleProvider } from '@/lib/firebase';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Logomark } from '@/components/landing/logomark';

export interface AuthLaunchIntent {
  initialPrompt?: string;
  openNewProject?: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAuthOpen: boolean;
  openAuth: (intent?: AuthLaunchIntent) => void;
  closeAuth: () => void;
  signInGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  isSigningIn: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({
  children,
  onEnterWorkspace,
}: {
  children: ReactNode;
  onEnterWorkspace: (intent?: AuthLaunchIntent) => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const pendingIntentRef = useRef<AuthLaunchIntent | undefined>(undefined);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const openAuth = useCallback(
    (intent?: AuthLaunchIntent) => {
      if (auth.currentUser) {
        onEnterWorkspace(intent);
        return;
      }
      pendingIntentRef.current = intent;
      setAuthError(null);
      setIsAuthOpen(true);
    },
    [onEnterWorkspace],
  );

  const closeAuth = useCallback(() => {
    setIsAuthOpen(false);
    setAuthError(null);
  }, []);

  const signInGoogle = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        setIsAuthOpen(false);
        const intent = pendingIntentRef.current;
        pendingIntentRef.current = undefined;
        toast.success('Вход выполнен', {
          description: cred.user.email || 'Добро пожаловать в дашборд проектов.',
        });
        onEnterWorkspace(intent);
      }
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Окно входа закрыто. Попробуйте ещё раз.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Браузер заблокировал всплывающее окно. Разрешите всплывающие окна и повторите.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Нет связи с сервером авторизации. Проверьте интернет и попробуйте снова.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('Этот домен ещё не разрешён в настройках входа Google. Можно продолжить без входа.');
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError('Встроенный WebView не поддерживает всплывающее окно входа. Откройте приложение в Chrome.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Слишком много попыток входа подряд. Подождите пару минут и повторите.');
      } else if (code === 'auth/user-disabled') {
        setAuthError('Этот аккаунт Google временно отключён.');
      } else if (code === 'auth/internal-error') {
        setAuthError('Внутренняя ошибка сервиса входа. Повторите попытку через несколько секунд.');
      } else {
        setAuthError('Не удалось войти через Google. Проверьте соединение и попробуйте снова.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, [onEnterWorkspace]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      toast('Вы вышли из аккаунта');
    } catch {
      toast.error('Не удалось выйти из аккаунта. Попробуйте ещё раз.');
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      authReady,
      isAuthOpen,
      openAuth,
      closeAuth,
      signInGoogle,
      signOutUser,
      isSigningIn,
      authError,
    }),
    [user, authReady, isAuthOpen, openAuth, closeAuth, signInGoogle, signOutUser, isSigningIn, authError],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthDialog />
    </AuthContext.Provider>
  );
}

function AuthDialog() {
  const { isAuthOpen, closeAuth, signInGoogle, isSigningIn, authError } = useAuth();

  return (
    <Dialog open={isAuthOpen} onOpenChange={(next) => (!next ? closeAuth() : undefined)}>
      <DialogContent className="max-w-md border-white/10 bg-card p-0 text-foreground">
        <DialogHeader className="border-b border-white/[0.07] p-6 pb-5 text-left">
          <div className="flex items-center gap-2.5">
            <Logomark className="h-6 w-6" />
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-acid">
              Вход в студию
            </span>
          </div>
          <DialogTitle className="mt-3 text-xl font-semibold tracking-tight text-white">
            Откройте дашборд проектов
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-white/55">
            Войдите через Google, чтобы создавать сайты в YandexGPT или встроенным
            движком и сохранять проекты в личном кабинете.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-white/[0.08] bg-background/60 p-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-acid">
                YandexGPT
              </div>
              <p className="mt-1 text-white/55">
                Генерация живого HTML по вашему описанию через API
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-background/60 p-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/60">
                Движок
              </div>
              <p className="mt-1 text-white/55">
                Мгновенная сборка готовых шаблонов без токенов
              </p>
            </div>
          </div>

          {authError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInGoogle()}
            disabled={isSigningIn}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60 disabled:pointer-events-none disabled:opacity-60"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Выполняем вход…
              </>
            ) : (
              <>
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.27-.96 2.35-2.05 3.07v2.55h3.31c1.94-1.78 3.06-4.4 3.06-7.52 0-.62-.06-1.22-.16-1.83z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.78"
                    d="M12.17 21c2.77 0 5.1-.92 6.8-2.49l-3.31-2.55c-.92.62-2.1.99-3.49.99-2.68 0-4.96-1.81-5.77-4.24H2.98v2.63A10.26 10.26 0 0 0 12.17 21z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.6"
                    d="M6.4 12.71a6.13 6.13 0 0 1 0-3.9V6.18H2.98a10.26 10.26 0 0 0 0 9.16l3.42-2.63z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.88"
                    d="M12.17 4.57c1.51 0 2.86.52 3.93 1.54l2.95-2.95A10.22 10.22 0 0 0 12.17.5a10.26 10.26 0 0 0-9.19 5.68L6.4 8.81c.81-2.43 3.09-4.24 5.77-4.24z"
                  />
                </svg>
                Войти через Google
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-white/40">
            <ShieldCheck className="h-3.5 w-3.5 text-acid/80" />
            Проекты доступны только в вашем аккаунте
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
