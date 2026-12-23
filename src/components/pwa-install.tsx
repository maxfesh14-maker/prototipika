import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function PWAInstallButton({
  className,
  fullWidth = false,
}: {
  className?: string;
  fullWidth?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          'inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/[0.03] px-2.5 text-xs font-medium text-white/85 transition-colors hover:border-acid/50 hover:text-acid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50',
          fullWidth && 'h-9 w-full',
          className,
        )}
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5" />
        ) : (
          <Smartphone className="h-3.5 w-3.5" />
        )}
        <span>{isInstallable ? 'Установить' : 'На Android'}</span>
      </button>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="border-white/10 bg-card text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Smartphone className="h-4 w-4 text-acid" />
              Установить «Прототипику» как приложение
            </DialogTitle>
            <DialogDescription className="text-white/60">
              После установки приложение откроется без адресной строки браузера, со
              своей иконкой на экране и поддержкой офлайн-доступа.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs leading-relaxed text-white/80">
            {isIOS ? (
              <div className="rounded-lg border border-white/10 bg-background/60 p-3.5">
                <p className="font-semibold text-white">На iPhone / iPad (Safari)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-white/70">
                  <li>Нажмите кнопку «Поделиться» в нижней панели Safari.</li>
                  <li>Прокрутите список и выберите «На экран “Домой”».</li>
                  <li>Подтвердите — иконка появится рядом с остальными приложениями.</li>
                </ol>
              </div>
            ) : (
              <div className="rounded-lg border border-acid/25 bg-acid/[0.05] p-3.5">
                <p className="font-semibold text-white">На Android (Chrome / Яндекс / Edge)</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-white/75">
                  <li>Откройте сайт по прямой ссылке (не во встроенном предпросмотре).</li>
                  <li>Нажмите меню браузера <strong>⋮</strong> в правом верхнем углу.</li>
                  <li>Выберите <strong>«Установить приложение»</strong> или <strong>«Добавить на главный экран»</strong>.</li>
                </ol>
              </div>
            )}

            <p className="text-[11px] text-white/50">
              Поддерживается офлайн-оболочка и встроенный чат-движок сборки сайтов.
              Для работы на Android в виде APK этот же манифест готов для упаковки через TWA / Bubblewrap.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-surface-container/95 px-3.5 py-2.5 text-xs font-medium text-amber-200 shadow-lg backdrop-blur lg:bottom-4 lg:right-auto">
      <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
      <span>Офлайн-режим — кэш и встроенный движок доступны</span>
    </div>
  );
}
