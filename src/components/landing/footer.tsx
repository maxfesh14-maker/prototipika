"use client";

import { toast } from "sonner";
import { Logomark } from "./logomark";

type FooterLink = { label: string; href?: string };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Продукт",
    links: [
      { label: "Возможности", href: "#features" },
      { label: "Примеры", href: "#examples" },
      { label: "Тарифы", href: "#pricing" },
      { label: "Вопросы", href: "#faq" },
    ],
  },
  {
    title: "Компания",
    links: [
      { label: "О сервисе" },
      { label: "Блог" },
      { label: "Вакансии" },
    ],
  },
  {
    title: "Поддержка",
    links: [
      { label: "Документация" },
      { label: "Написать нам" },
      { label: "Статус сервиса" },
    ],
  },
];

export function Footer() {
  const demoLink = (label: string) => {
    toast("Демо-витрина", {
      description: `Раздел «${label}» не активен в демонстрационной версии.`,
    });
  };

  return (
    <footer className="border-t border-white/[0.06] py-12 sm:py-14">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <div className="flex items-center gap-2">
              <Logomark className="h-6 w-6" />
              <span className="text-[15px] font-semibold tracking-tight text-white">
                Прототипика
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/50">
              Прототипы сайтов и приложений из текстового описания: экраны,
              компоненты и адаптив за несколько минут.
            </p>
            <p className="mt-4 font-mono text-[11px] text-white/30">
              Демо-витрина · данные не отправляются
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/35">
                  {column.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {link.href ? (
                        <a
                          href={link.href}
                          className="text-sm text-white/60 transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => demoLink(link.label)}
                          className="text-left text-sm text-white/60 transition-colors hover:text-white"
                        >
                          {link.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-white/35 sm:flex-row">
          <span>© 2025 Прототипика</span>
          <span className="inline-flex items-center gap-1.5">
            Сборка страницы
            <span className="h-1.5 w-1.5 rounded-full bg-acid" />
            из текстового описания
          </span>
        </div>
      </div>
    </footer>
  );
}
