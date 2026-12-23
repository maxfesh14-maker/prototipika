import { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { downloadHtmlFile } from '@/lib/site-engine';
import { copyTextToClipboard } from '@/lib/clipboard';
import { AutoScaledFrame } from '@/components/android/auto-scaled-frame';

type ViewportMode = 'fit' | 'desktop' | 'tablet' | 'mobile';
type ViewTab = 'preview' | 'code';

export function SitePreview({
  title,
  slug,
  html,
  screensCount,
  defaultViewport = 'desktop',
  hideTabSwitch = false,
}: {
  title: string;
  slug: string;
  html: string;
  screensCount: number;
  defaultViewport?: ViewportMode;
  hideTabSwitch?: boolean;
}) {
  const [viewport, setViewport] = useState<ViewportMode>(defaultViewport);
  const [tab, setTab] = useState<ViewTab>('preview');
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(html);
    if (ok) {
      setCopied(true);
      toast.success('HTML-код скопирован');
      setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error('Не удалось скопировать код');
    }
  };

  const handleDownload = () => {
    const ok = downloadHtmlFile(title, html);
    if (ok) {
      toast.success('Файл скачан', { description: `${title}.html` });
    } else {
      toast.error('Не удалось скачать файл на этом устройстве');
    }
  };

  const widthClass =
    viewport === 'mobile'
      ? 'max-w-[390px]'
      : viewport === 'tablet'
        ? 'max-w-[768px]'
        : 'max-w-full';

  const frame = (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden rounded-[20px] border border-border bg-surface-container lg:rounded-[24px]',
        fullscreen && 'fixed inset-2 z-50 rounded-[20px] border-white/15 shadow-2xl',
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="max-w-[160px] truncate rounded-xl border border-border bg-background/60 px-2.5 py-1 font-mono text-[11px] text-muted-foreground sm:max-w-[240px]">
            {slug || 'project.site'}
          </div>
          <span className="hidden text-xs text-muted-foreground md:inline">
            {screensCount} секц.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!hideTabSwitch && (
            <div className="flex items-center rounded-xl border border-border bg-background/60 p-0.5">
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors',
                tab === 'preview' ? 'bg-white/[0.1] text-white' : 'text-white/50 hover:text-white',
              )}
            >
              <Eye className="h-3.5 w-3.5" />
              Превью
            </button>
            <button
              type="button"
              onClick={() => setTab('code')}
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded px-2 text-xs transition-colors',
                tab === 'code' ? 'bg-white/[0.1] text-white' : 'text-white/50 hover:text-white',
              )}
            >
              <Code2 className="h-3.5 w-3.5" />
              Код
            </button>
            </div>
          )}

          {tab === 'preview' && (
            <div className="flex items-center rounded-xl border border-border bg-background/60 p-0.5">
              <button
                type="button"
                onClick={() => setViewport('fit')}
                title="Автомасштаб под экран"
                aria-label="Автомасштаб"
                className={cn(
                  'h-8 rounded-lg px-2 text-[11px] font-semibold transition-colors',
                  viewport === 'fit'
                    ? 'bg-acid text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Авто
              </button>
              <div className="hidden items-center sm:flex">
                {(
                  [
                    { id: 'desktop', icon: Monitor, label: 'Десктоп' },
                    { id: 'tablet', icon: Tablet, label: 'Планшет' },
                    { id: 'mobile', icon: Smartphone, label: 'Телефон' },
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewport(id)}
                    title={label}
                    aria-label={label}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                      viewport === id
                        ? 'bg-acid text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Копировать HTML"
            aria-label="Копировать HTML"
            className="m3-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:border-white/25 hover:text-foreground"
          >
            {copied ? <Check className="h-4 w-4 text-acid" /> : <Copy className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Скачать HTML"
            aria-label="Скачать HTML"
            className="m3-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-2.5 text-xs font-medium text-foreground/85 hover:border-acid/50 hover:text-acid"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">.html</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Свернуть' : 'На весь экран'}
            aria-label={fullscreen ? 'Свернуть' : 'На весь экран'}
            className="m3-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground hover:border-white/25 hover:text-foreground"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 justify-center overflow-hidden bg-[#060608] p-1.5 sm:overflow-auto sm:p-3">
        {tab === 'preview' ? (
          viewport === 'fit' ? (
            <AutoScaledFrame
              title={`Предпросмотр: ${title}`}
              html={html}
              baseWidth={412}
              baseHeight={760}
              interactive
              className="rounded-xl border border-border"
            />
          ) : (
            <iframe
              title={`Предпросмотр: ${title}`}
              srcDoc={html}
              sandbox="allow-scripts"
              className={cn(
                'h-full min-h-[380px] w-full rounded-xl border border-border bg-[#09090b] transition-[max-width] duration-200',
                widthClass,
              )}
            />
          )
        ) : (
          <pre className="w-full overflow-auto rounded-xl border border-border bg-[#09090b] p-4 font-mono text-xs leading-relaxed text-white/80">
            <code>{html}</code>
          </pre>
        )}
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <>
        <div className="min-h-[520px] rounded-xl border border-dashed border-white/10 bg-card/40" />
        <div
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm"
          onClick={() => setFullscreen(false)}
        />
        {frame}
      </>
    );
  }

  return frame;
}
