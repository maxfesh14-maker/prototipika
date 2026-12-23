import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export function AutoScaledFrame({
  title,
  html,
  baseWidth = 1280,
  baseHeight = 720,
  interactive = false,
  className,
}: {
  title: string;
  html: string;
  baseWidth?: number;
  baseHeight?: number;
  interactive?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = size.width > 0 ? size.width / baseWidth : 0.28;
  const computedHeight =
    size.height > 0 && interactive
      ? Math.max(baseHeight, Math.ceil(size.height / scale))
      : baseHeight;

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative h-full w-full overflow-hidden bg-[#060608]',
        className,
      )}
    >
      <iframe
        title={title}
        srcDoc={html}
        sandbox="allow-scripts"
        tabIndex={interactive ? 0 : -1}
        style={{
          width: `${baseWidth}px`,
          height: `${computedHeight}px`,
          transform: `scale(${scale})`,
        }}
        className={cn(
          'origin-top-left border-0 bg-[#09090b]',
          !interactive && 'pointer-events-none',
        )}
      />
    </div>
  );
}
