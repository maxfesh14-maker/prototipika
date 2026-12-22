"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { plural } from "@/lib/plural";

export type QueueItem = {
  id: string;
  title: string;
  meta: string;
  screens: number;
};

type QueueContextValue = {
  items: QueueItem[];
  has: (id: string) => boolean;
  toggle: (item: QueueItem) => void;
  remove: (id: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
  isOpen: boolean;
};

const QueueContext = createContext<QueueContextValue | null>(null);

export function useQueue() {
  const ctx = useContext(QueueContext);
  if (!ctx) throw new Error("useQueue must be used within QueueProvider");
  return ctx;
}

export function QueueProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const has = useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items]
  );
  const toggle = useCallback((item: QueueItem) => {
    setItems((prev) =>
      prev.some((i) => i.id === item.id)
        ? prev.filter((i) => i.id !== item.id)
        : [...prev, item]
    );
  }, []);
  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);
  const clear = useCallback(() => setItems([]), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({ items, has, toggle, remove, clear, open, close, isOpen }),
    [items, has, toggle, remove, clear, open, close, isOpen]
  );

  return <QueueContext.Provider value={value}>{children}</QueueContext.Provider>;
}

export function QueueDialog() {
  const { items, isOpen, close, remove, clear } = useQueue();
  const [progress, setProgress] = useState<number | null>(null);
  const totalScreens = items.reduce((sum, item) => sum + item.screens, 0);

  useEffect(() => {
    if (progress === null) return;
    if (progress >= 100) {
      const done = setTimeout(() => {
        toast.success("Демо-сборка завершена", {
          description:
            "Прототипы добавлены в рабочее пространство. Реальная сборка в этой витрине не выполняется.",
        });
        clear();
        setProgress(null);
        close();
      }, 450);
      return () => clearTimeout(done);
    }
    const timer = setTimeout(
      () =>
        setProgress((p) =>
          p === null ? null : Math.min(100, p + 3 + Math.round(Math.random() * 6))
        ),
      90
    );
    return () => clearTimeout(timer);
  }, [progress, clear, close]);

  const handleOpenChange = (next: boolean) => {
    if (!next) setProgress(null);
    if (next) open();
    else close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md border-white/10 bg-card p-0">
        <DialogHeader className="border-b border-white/[0.07] p-5 pb-4 text-left">
          <DialogTitle className="text-base font-semibold text-white">
            Очередь сборки
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs leading-relaxed text-white/50">
            Демо-режим: прототипы не собираются по-настоящему, данные никуда не
            отправляются.
          </DialogDescription>
        </DialogHeader>

        {progress !== null ? (
          <div className="p-5">
            <div className="flex items-center gap-2 text-sm text-white/80">
              <Loader2 className="h-4 w-4 animate-spin text-acid" />
              Собираю прототипы…
              <span className="ml-auto font-mono text-sm text-acid">
                {progress}%
              </span>
            </div>
            <div
              className="mt-3 h-1 overflow-hidden rounded-full bg-white/10"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-acid transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
              <p className="text-sm font-medium text-white/80">
                Очередь пуста
              </p>
              <p className="mx-auto mt-1.5 max-w-[260px] text-xs leading-relaxed text-white/45">
                Добавьте примеры из раздела «Примеры» — соберём их одним
                пакетом.
              </p>
              <Button
                asChild
                variant="outline"
                className="mt-4 h-8 border-white/15 bg-transparent text-xs text-white/70 hover:bg-white/[0.04] hover:text-white"
              >
                <a href="#examples" onClick={close}>
                  К примерам проектов
                </a>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <ul className="max-h-72 divide-y divide-white/[0.06] overflow-auto px-5">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 py-3 first:pt-1 last:pb-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-white/90">
                      {item.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-white/40">
                      {item.meta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label={`Убрать ${item.title} из очереди`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-white/40 transition-colors hover:border-white/15 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] p-5">
              <span className="font-mono text-[11px] text-white/45">
                {items.length}{" "}
                {plural(items.length, "проект", "проекта", "проектов")} ·{" "}
                {totalScreens}{" "}
                {plural(totalScreens, "экран", "экрана", "экранов")}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  onClick={clear}
                  className="h-9 px-3 text-xs text-white/55 hover:bg-white/[0.04] hover:text-white"
                >
                  Очистить
                </Button>
                <Button
                  onClick={() => setProgress(0)}
                  className="h-9 bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-acid/90"
                >
                  <Check className="h-3.5 w-3.5" />
                  Собрать все
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function QueueToggle({
  item,
  className,
  compact = false,
}: {
  item: QueueItem;
  className?: string;
  compact?: boolean;
}) {
  const { has, toggle } = useQueue();
  const inQueue = has(item.id);

  return (
    <button
      type="button"
      onClick={() => toggle(item)}
      aria-pressed={inQueue}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50",
        inQueue
          ? "border-acid/60 bg-acid/10 text-acid"
          : "border-white/10 text-white/70 hover:border-white/25 hover:text-white",
        className
      )}
    >
      {inQueue ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <Plus className="h-3.5 w-3.5" />
      )}
      {compact ? null : inQueue ? "В очереди" : "В очередь"}
    </button>
  );
}
