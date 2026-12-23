import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BottomSheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Меню действий'}
    >
      <div
        className="a-fade-in fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className={cn(
          'a-sheet-up relative z-10 flex max-h-[88dvh] w-full flex-col rounded-t-[28px] border border-white/10 bg-surface-container text-foreground shadow-2xl pb-safe lg:max-w-md lg:rounded-[28px]',
          className,
        )}
      >
        {/* Material 3 Drag Handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 lg:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-white/25" />
        </div>

        {(title || description) && (
          <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-2 lg:pt-5">
            <div className="min-w-0">
              {title && (
                <h2 className="text-lg font-semibold leading-snug text-foreground">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="m3-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-white/[0.06] hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="overflow-y-auto px-5 pb-5 pt-1">{children}</div>
      </div>
    </div>
  );
}
