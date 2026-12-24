import { APP_VERSION_CODE, APP_VERSION_NAME } from './app-version';

function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  try {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Ignore restricted download contexts
  }
}

function getAppOrigin(): { origin: string; host: string } {
  if (typeof window === 'undefined') {
    return { origin: 'https://prototypika.app', host: 'prototypika.app' };
  }
  return {
    origin: window.location.origin,
    host: window.location.host,
  };
}

export function downloadTwaManifest(): void {
  const { origin, host } = getAppOrigin();
  const manifest = {
    packageId: 'ru.prototypika.app',
    host,
    name: 'Прототипика',
    launcherName: 'Прототипика',
    display: 'standalone',
    themeColor: '#09090B',
    navigationColor: '#000000',
    navigationColorDark: '#000000',
    backgroundColor: '#09090B',
    enableNotifications: false,
    startUrl: '/',
    iconUrl: `${origin}/pwa-512x512.png`,
    maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
    monochromeIconUrl: `${origin}/pwa-maskable-512x512.png`,
    splashScreenFadeOutDuration: 250,
    appVersionName: APP_VERSION_NAME,
    appVersionCode: APP_VERSION_CODE,
    orientation: 'portrait-primary',
    webManifestUrl: `${origin}/manifest.webmanifest`,
    fallbackType: 'customtabs',
    enableSiteSettingsShortcut: true,
    isChromeOSOnly: false,
    minSdkVersion: 23,
  };
  downloadTextFile('twa-manifest.json', JSON.stringify(manifest, null, 2));
}

export function downloadCapacitorConfig(): void {
  const { origin } = getAppOrigin();
  const config = {
    appId: 'ru.prototypika.app',
    appName: 'Прототипика',
    webDir: 'dist',
    bundledWebRuntime: false,
    server: {
      url: origin,
      cleartext: false,
      androidScheme: 'https',
    },
    android: {
      backgroundColor: '#09090b',
      allowMixedContent: false,
      captureInput: true,
      webContentsDebuggingEnabled: false,
    },
    plugins: {
      SplashScreen: {
        backgroundColor: '#09090b',
        launchShowDuration: 600,
        showSpinner: false,
      },
      StatusBar: {
        style: 'DARK',
        backgroundColor: '#09090b',
        overlaysWebView: true,
      },
    },
  };
  downloadTextFile('capacitor.config.json', JSON.stringify(config, null, 2));
}

export function downloadAndroidBuildGuide(): void {
  const { origin } = getAppOrigin();
  const guide = [
    '=== Прототипика — сборка Android APK ===',
    `Адрес приложения: ${origin}`,
    `Манифест PWA: ${origin}/manifest.webmanifest`,
    '',
    'Способ 1 (быстрее всего — Bubblewrap / TWA, нужен Node.js 18+ и JDK 17):',
    '  1. npm install -g @bubblewrap/cli',
    `  2. bubblewrap init --manifest ${origin}/manifest.webmanifest`,
    '     (или положите скачанный twa-manifest.json в пустую папку и выполните bubblewrap build)',
    '  3. bubblewrap build',
    '  4. Готовый APK появится в текущей папке: app-release-signed.apk',
    '',
    'Способ 2 (Capacitor + Android Studio, для локального WebView):',
    '  1. npm install @capacitor/core @capacitor/cli @capacitor/android',
    '  2. Положите скачанный capacitor.config.json в корень проекта',
    '  3. npm run build',
    '  4. npx cap add android && npx cap sync android',
    '  5. npx cap open android -> Build -> Build APK(s)',
    '',
    'Способ 3 (установка без сборки APK):',
    `  Откройте ${origin} в Chrome / Яндекс Браузере / Edge на Android`,
    '  и нажмите меню ⋮ -> «Установить приложение».',
    '',
    'Package ID: ru.prototypika.app',
    `Версия: ${APP_VERSION_NAME} (versionCode: ${APP_VERSION_CODE})`,
    'Min Android SDK: 23 (Android 6.0+)',
  ].join('\n');

  downloadTextFile('ANDROID_BUILD_GUIDE.txt', guide, 'text/plain');
}
