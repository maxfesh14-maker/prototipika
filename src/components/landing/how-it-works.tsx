"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";
import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    title: "Опишите идею текстом",
    text: "Достаточно пары абзацев: кто пользуется продуктом и что делает на каждом экране. Можно вставить бриф заказчика как есть — сервис задаст вопросы, если чего-то не хватит.",
    diagram: "brief" as const,
  },
  {
    title: "ИИ собирает структуру и экраны",
    text: "Модель предложит состав экранов, блоки и переходы между ними. Первую версию вы увидите через несколько минут — её можно сразу показывать команде.",
    diagram: "structure" as const,
  },
  {
    title: "Правьте текстом или мышью",
    text: "Меняйте тексты, переставляйте блоки и стили прямо в прототипе. Или просите ИИ: «добавь экран тарифов» — изменение появится с подсветкой правок.",
    diagram: "edit" as const,
  },
  {
    title: "Делитесь ссылкой или экспортируйте",
    text: "Пригласите заказчика по ссылке с комментированием или выгрузите прототип в Figma и React-код для разработки.",
    diagram: "share" as const,
  },
];

function MiniLine({ w, tone }: { w: string; tone?: string }) {
  return <div className={cn("h-1 rounded-full", tone ?? "bg-white/15", w)} />;
}

function StepDiagram({ kind }: { kind: "brief" | "structure" | "edit" | "share" }) {
  if (kind === "brief") {
    return (
      <div className="flex h-full flex-col justify-center rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
          Бриф
        </span>
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-0.5">
            <MiniLine w="w-11/12" tone="bg-white/20" />
            <span className="a-pulse h-2.5 w-[2px] bg-acid" />
          </div>
          <MiniLine w="w-4/5" />
          <MiniLine w="w-2/3" tone="bg-white/10" />
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {["лендинг", "3 экрана", "адаптив"].map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-white/[0.1] px-1.5 py-0.5 text-[8px] text-white/45"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (kind === "structure") {
    return (
      <div className="grid h-full grid-cols-3 grid-rows-2 gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
        {["Главная", "Каталог", "Карточка", "Корзина", "Оплата", "Готово"].map(
          (screen, i) => (
            <div
              key={screen}
              className={cn(
                "flex items-center justify-center rounded-md border text-[9px] transition-colors",
                i === 0
                  ? "border-acid/50 bg-acid/10 text-acid"
                  : "border-white/[0.08] bg-background text-white/45"
              )}
            >
              {screen}
            </div>
          )
        )}
      </div>
    );
  }

  if (kind === "edit") {
    return (
      <div className="flex h-full flex-col justify-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
        <div className="rounded-md border border-dashed border-acid/50 bg-background p-2">
          <MiniLine w="w-1/2" tone="bg-white/20" />
          <MiniLine w="w-4/5" tone="mt-1 bg-white/10" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex h-7 flex-1 items-center gap-1.5 rounded-md border border-white/[0.1] bg-background px-2">
            <span className="text-[9px] text-white/60">
              добавь экран тарифов
            </span>
            <span className="a-pulse h-2.5 w-[2px] bg-acid" />
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-acid text-[10px] font-semibold text-black">
            ↵
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
      <div className="flex items-center gap-2">
        <span className="flex-1 truncate rounded-full border border-white/[0.1] bg-background px-2.5 py-1 font-mono text-[9px] text-white/55">
          proto.app/severny-veter
        </span>
        <span className="rounded-md bg-acid px-2 py-1 text-[9px] font-semibold text-black">
          Отправить
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        {["АК", "ДМ", "СР"].map((initials, i) => (
          <span
            key={initials}
            className={cn(
              "flex h-5 w-5 items-center justify-center rounded-full border text-[8px] font-semibold",
              i === 0
                ? "border-transparent bg-acid text-black"
                : "border-white/15 bg-[#232327] text-white/70"
            )}
          >
            {initials}
          </span>
        ))}
        <span className="ml-1 text-[9px] text-white/40">
          смотрят прототип · 2 комментария
        </span>
      </div>
    </div>
  );
}

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(Number((entry.target as HTMLElement).dataset.index));
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    stepRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const scrollToStep = (i: number) => {
    const el = stepRefs.current[i];
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  };

  return (
    <section
      id="how"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <SectionHeading
            index="03"
            kicker="Как это работает"
            title="Четыре шага от идеи до прототипа"
            description="Никаких пустых холстов и настроек до первого результата: сначала работающий черновик, потом уточнения."
          />
          <Reveal delay={120}>
            <ol className="mt-8 space-y-1">
              {STEPS.map((step, i) => (
                <li key={step.title}>
                  <button
                    type="button"
                    onClick={() => scrollToStep(i)}
                    aria-current={active === i ? "step" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-left text-sm transition-colors",
                      active === i
                        ? "border-acid bg-white/[0.03] text-white"
                        : "border-transparent text-white/45 hover:text-white"
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-xs",
                        active === i ? "text-acid" : "text-white/30"
                      )}
                    >
                      0{i + 1}
                    </span>
                    {step.title}
                  </button>
                </li>
              ))}
            </ol>
            <a
              href="#cta"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-acid transition-opacity hover:opacity-80"
            >
              Попробовать бесплатно
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </Reveal>
        </div>

        <div className="space-y-5">
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={i * 60}>
              <article
                id={`step-${i + 1}`}
                data-index={i}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className={cn(
                  "scroll-mt-28 rounded-lg border bg-card p-5 transition-colors duration-300 sm:p-6",
                  active === i ? "border-acid/40" : "border-white/[0.08]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "font-mono text-xs",
                      active === i ? "text-acid" : "text-white/30"
                    )}
                  >
                    Шаг 0{i + 1}
                  </span>
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full transition-colors",
                      active === i ? "bg-acid" : "bg-white/15"
                    )}
                  />
                </div>
                <div className="mt-4 h-28 sm:h-32">
                  <StepDiagram kind={step.diagram} />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">
                  {step.text}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
