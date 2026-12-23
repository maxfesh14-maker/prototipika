"use client";

import { useState } from "react";
import { Layers, LayoutGrid, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-dialog";
import { PWAInstallButton } from "@/components/pwa-install";
import { Logomark } from "./logomark";
import { useQueue } from "./queue";

const NAV = [
  { href: "#features", label: "Возможности" },
  { href: "#examples", label: "Примеры" },
  { href: "#how", label: "Как работает" },
  { href: "#pricing", label: "Тарифы" },
  { href: "#faq", label: "Вопросы" },
];

export function Header() {
  const { items, open } = useQueue();
  const { user, openAuth } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleStart = () => {
    setMenuOpen(false);
    openAuth();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2 transition-opacity hover:opacity-80"
        >
          <Logomark className="h-6 w-6" />
          <span className="text-[15px] font-semibold tracking-tight text-white">
            Прототипика
          </span>
        </a>

        <nav
          className="hidden items-center gap-6 md:flex"
          aria-label="Основная навигация"
        >
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm text-white/60 transition-colors hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <PWAInstallButton className="hidden lg:inline-flex" />
          <button
            type="button"
            onClick={open}
            aria-label={`Очередь сборки, проектов: ${items.length}`}
            className={cn(
              "relative inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50",
              items.length > 0
                ? "border-acid/40 text-acid"
                : "border-white/10 text-white/70 hover:border-white/25 hover:text-white",
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Очередь</span>
            {items.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-acid px-1 text-[10px] font-semibold leading-none text-black">
                {items.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="hidden h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-acid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50 sm:inline-flex"
          >
            {user ? (
              <>
                <LayoutGrid className="h-3.5 w-3.5" />
                Мои проекты
              </>
            ) : (
              "Начать бесплатно"
            )}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Закрыть меню" : "Открыть меню"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-white/70 transition-colors hover:border-white/25 hover:text-white md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          className="border-t border-white/[0.07] bg-background px-4 py-3 md:hidden"
          aria-label="Мобильная навигация"
        >
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-md px-2 py-2 text-sm text-white/70 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  {item.label}
                </a>
              </li>
            ))}
            <li className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleStart}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90"
              >
                {user ? "Мои проекты" : "Начать бесплатно"}
              </button>
              <PWAInstallButton fullWidth />
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
