import { cn } from "@/lib/utils";

const CLIENTS = [
  "Расчёт",
  "Точка Тепла",
  "ГудВейв",
  "Северьян",
  "МедКарта",
  "Лавка Ремёсел",
  "Студия Ра",
  "Сытый Офис",
];

const STYLES = [
  "font-semibold tracking-tight",
  "font-mono text-xs uppercase tracking-[0.18em]",
  "font-medium",
  "font-semibold tracking-tight",
];

export function Logos() {
  return (
    <section aria-label="Клиенты" className="border-y border-white/[0.06]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <p className="pt-6 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-white/35">
          Прототипы, собранные в сервисе
        </p>
        <ul className="mt-5 grid grid-cols-2 border-l border-t border-white/[0.06] sm:grid-cols-4">
          {CLIENTS.map((name, i) => (
            <li
              key={name}
              className="flex h-16 items-center justify-center border-b border-r border-white/[0.06]"
            >
              <span
                className={cn(
                  "text-sm text-white/40 transition-colors duration-200 hover:text-white/85",
                  STYLES[i % STYLES.length]
                )}
              >
                {name}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
