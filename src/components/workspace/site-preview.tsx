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

type ViewportMode = 'desktop' | 'tablet' | 'mobile';
type ViewTab = 'preview' | 'code';

export function SitePreview({
  title,
  slug,
  html,
  screensCount,
}: {
  title: string;
  slug: string;
  html: string;
  screensCount: number;
}) {
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [tab, setTab] = useState<ViewTab>('preview');
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      toast.success('HTML-код скопирован');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Не удалось скопировать код');
    }
  };

  const handleDownload = () => {
    downloadHtmlFile(title, html);
    toast.success('Файл скачан', { description: `${title}.html` });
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
        'flex h-full flex-col overflow-hidden rounded-xl border border-white/[0.09] bg-card',
        fullscreen && 'fixed inset-3 z-50 rounded-xl border-white/15 shadow-2xl',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-white/[0.14]" />
            <span className="h-2 w-2 rounded-full bg-white/[0.14]" />
            <span className="h-2 w-2 rounded-full bg-white/[0.14]" />
          </div>
          <div className="max-w-[180px] truncate rounded-md border border-white/[0.07] bg-background/60 px-2.5 py-1 font-mono text-[11px] text-white/50 sm:max-w-[240px]">
            {slug || 'project.site'}
          </div>
          <span className="hidden font-mono text-[11px] text-white/35 md:inline">
            {screensCount} секц.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-md border border-white/[0.08] bg-background/60 p-0.5">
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

          {tab === 'preview' && (
            <div className="hidden items-center rounded-md border border-white/[0.08] bg-background/60 p-0.5 sm:flex">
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
                    'flex h-7 w-7 items-center justify-center rounded transition-colors',
                    viewport === id ? 'bg-acid text-black' : 'text-white/50 hover:text-white',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Копировать HTML"
            aria-label="Копировать HTML"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-white/[0.08] px-2 text-xs text-white/65 transition-colors hover:border-white/25 hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-acid" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="Скачать HTML"
            aria-label="Скачать HTML"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.08] px-2.5 text-xs text-white/75 transition-colors hover:border-acid/50 hover:text-acid"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">.html</span>
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Свернуть' : 'На весь экран'}
            aria-label={fullscreen ? 'Свернуть' : 'На весь экран'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/[0.08] text-white/65 transition-colors hover:border-white/25 hover:text-white"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="relative flex min-h-[520px] flex-1 justify-center overflow-auto bg-[#060608] p-3 sm:min-h-[600px]">
        {tab === 'preview' ? (
          <iframe
            title={`Предпросмотр: ${title}`}
            srcDoc={html}
            sandbox="allow-scripts"
            className={cn(
              'h-full min-h-[500px] w-full rounded-lg border border-white/10 bg-[#09090b] transition-[max-width] duration-200',
              widthClass,
            )}
          />
        ) : (
          <pre className="w-full overflow-auto rounded-lg border border-white/10 bg-[#09090b] p-4 font-mono text-xs leading-relaxed text-white/80">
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
