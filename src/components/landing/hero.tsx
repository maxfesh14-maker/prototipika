"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Sparkles } from "lucide-react";
import { useAuth } from "@/components/auth-dialog";
import { cn } from "@/lib/utils";
import { plural } from "@/lib/plural";
import { CountUp } from "./count-up";
import { ProtoMockup, type MockupLayout } from "./proto-mockup";

const PRESETS = [
  {
    id: "coffee",
    chip: "Кофейня",
    prompt:
      "Сайт кофейни «Зерно»: меню и цены, обжарка на месте, доставка зерна по подписке, бронь столиков онлайн.",
    slug: "zerno.coffee",
    layout: "landing" as MockupLayout,
    headline: "Кофе, который обжарили вчера",
    screens: 6,
  },
  {
    id: "lunch",
    chip: "Обеды в офис",
    prompt:
      "Приложение корпоративных обедов: каталог блюд на неделю, подписка, история заказов, доставка к 12:30.",
    slug: "app.sytoy-ofis.ru",
    layout: "app" as MockupLayout,
    headline: "Обеды в офис к 12:30",
    screens: 9,
  },
  {
    id: "sales",
    chip: "SaaS-дашборд",
    prompt:
      "Дашборд для отдела продаж: воронка сделок, план-факт по менеджерам, уведомления о просроченных задачах.",
    slug: "app.metrika.io",
    layout: "dashboard" as MockupLayout,
    headline: "План-факт отдела продаж",
    screens: 4,
  },
];

const STEPS = [
  "Читаю описание",
  "Определяю структуру",
  "Собираю экраны",
  "Наполняю контентом",
];

type Brief = {
  layout: MockupLayout;
  headline: string;
  slug: string;
  screens: number;
};

function shorten(text: string) {
  const first = text.split(/[.!?]/)[0].trim();
  if (!first) return "Ваш проект";
  return first.length > 44 ? `${first.slice(0, 44).trimEnd()}…` : first;
}

function BuildOverlay({ step }: { step: number }) {
  return (
    <div className="a-fade-in flex h-full flex-col justify-center">
      <ul className="mx-auto w-full max-w-[260px] space-y-3">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={cn(
              "flex items-center gap-3 text-sm transition-colors duration-200",
              i === step
                ? "text-white"
                : i < step
                  ? "text-white/50"
                  : "text-white/25"
            )}
          >
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full border text-[10px]",
                i === step
                  ? "border-acid text-acid"
                  : i < step
                    ? "border-acid/40 bg-acid/10 text-acid"
                    : "border-white/10 text-white/25"
              )}
            >
              {i < step ? <Check className="h-3 w-3" /> : i + 1}
            </span>
            {label}
            {i === step && (
              <span className="a-pulse ml-auto h-1.5 w-1.5 rounded-full bg-acid" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Hero() {
  const { openAuth } = useAuth();
  const [presetId, setPresetId] = useState<string | null>("coffee");
  const [prompt, setPrompt] = useState(PRESETS[0].prompt);
  const [brief, setBrief] = useState<Brief>({
    layout: PRESETS[0].layout,
    headline: PRESETS[0].headline,
    slug: PRESETS[0].slug,
    screens: PRESETS[0].screens,
  });
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [step, setStep] = useState(0);
  const [runId, setRunId] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => clearTimers, []);

  const applyPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    clearTimers();
    setPresetId(id);
    setPrompt(preset.prompt);
    setPhase("idle");
    setBrief({
      layout: preset.layout,
      headline: preset.headline,
      slug: preset.slug,
      screens: preset.screens,
    });
  };

  const updatePrompt = (value: string) => {
    setPrompt(value);
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset && value !== preset.prompt) setPresetId(null);
  };

  const generate = () => {
    const text = prompt.trim();
    if (!text) return;
    const preset = PRESETS.find((p) => p.id === presetId);
    clearTimers();
    setBrief(
      preset
        ? {
            layout: preset.layout,
            headline: preset.headline,
            slug: preset.slug,
            screens: preset.screens,
          }
        : {
            layout: "landing",
            headline: shorten(text),
            slug: "ваш-проект",
            screens: 5,
          }
    );
    setPhase("running");
    setStep(0);
    setRunId((id) => id + 1);
    STEPS.forEach((_, i) => {
      if (i > 0)
        timers.current.push(setTimeout(() => setStep(i), i * 550));
    });
    timers.current.push(
      setTimeout(() => setPhase("done"), STEPS.length * 550 + 250)
    );
  };

  const screensLabel = `${brief.screens} ${plural(
    brief.screens,
    "экран",
    "экрана",
    "экранов"
  )}`;

  return (
    <section id="top" className="overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.04fr_1fr] lg:gap-10 lg:pb-24 lg:pt-20">
        <div>
          <p className="a-fade-up font-mono text-xs uppercase tracking-[0.22em] text-white/45">
            ИИ-сборка интерфейсов
          </p>
          <h1
            className="a-fade-up mt-4 max-w-xl text-4xl font-semibold leading-[1.07] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]"
            style={{ animationDelay: "70ms" }}
          >
            Прототип сайта или приложения{" "}
            <span className="underline decoration-acid decoration-2 underline-offset-[6px]">
              из одного абзаца
            </span>
          </h1>
          <p
            className="a-fade-up mt-5 max-w-lg text-base leading-relaxed text-white/60 sm:text-lg"
            style={{ animationDelay: "140ms" }}
          >
            Опишите продукт своими словами — Прототипика соберёт кликабельный
            прототип: экраны, компоненты, тексты и мобильную версию. Без
            дизайнера и разработчика на старте.
          </p>

          <div
            className="a-fade-up mt-8 max-w-lg rounded-lg border border-white/[0.09] bg-card p-3"
            style={{ animationDelay: "210ms" }}
          >
            <label
              htmlFor="brief"
              className="font-mono text-[11px] uppercase tracking-[0.18em] text-white/40"
            >
              Ваш продукт
            </label>
            <textarea
              id="brief"
              rows={3}
              value={prompt}
              maxLength={300}
              onChange={(e) => updatePrompt(e.target.value)}
              placeholder="Например: сервис доставки здоровых обедов с подпиской на неделю"
              className="mt-2 w-full resize-none rounded-md border border-white/[0.08] bg-background/60 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-acid/60 focus:outline-none focus:ring-1 focus:ring-acid/40"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-white/35">Сценарии:</span>
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  aria-pressed={presetId === preset.id}
                  className={cn(
                    "h-6 rounded-full border px-2.5 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50",
                    presetId === preset.id
                      ? "border-acid bg-acid font-medium text-black"
                      : "border-white/10 text-white/55 hover:border-white/30 hover:text-white"
                  )}
                >
                  {preset.chip}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={generate}
                  disabled={phase === "running" || !prompt.trim()}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60 disabled:pointer-events-none disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4" />
                  {phase === "running" ? "Собираю…" : "Собрать прототип"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openAuth({
                      initialPrompt: prompt.trim() || undefined,
                      openNewProject: true,
                    })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-white/15 px-3.5 text-sm font-medium text-white/85 transition-colors hover:border-acid/50 hover:text-acid"
                >
                  Начать сразу
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </div>
              <span className="text-[11px] text-white/35">
                YandexGPT или встроенный движок
              </span>
            </div>
          </div>

          <dl
            className="a-fade-up mt-8 grid max-w-lg grid-cols-3 gap-5 border-t border-white/[0.07] pt-6"
            style={{ animationDelay: "280ms" }}
          >
            <div className="flex flex-col-reverse gap-1">
              <dt className="text-xs leading-snug text-white/45">
                прототипов собрано
              </dt>
              <dd className="text-xl font-semibold text-white sm:text-2xl">
                <CountUp value={12400} />+
              </dd>
            </div>
            <div className="flex flex-col-reverse gap-1">
              <dt className="text-xs leading-snug text-white/45">
                средняя сборка
              </dt>
              <dd className="text-xl font-semibold text-white sm:text-2xl">
                <CountUp value={3} /> мин
              </dd>
            </div>
            <div className="flex flex-col-reverse gap-1">
              <dt className="text-xs leading-snug text-white/45">
                возвращаются с новым проектом
              </dt>
              <dd className="text-xl font-semibold text-white sm:text-2xl">
                <CountUp value={87} />%
              </dd>
            </div>
          </dl>
        </div>

        <div
          className="a-fade-up lg:pl-4"
          style={{ animationDelay: "350ms" }}
        >
          <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-card">
            <div className="flex items-center gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
              <div className="flex gap-1.5" aria-hidden="true">
                <div className="h-2 w-2 rounded-full bg-white/[0.12]" />
                <div className="h-2 w-2 rounded-full bg-white/[0.12]" />
                <div className="h-2 w-2 rounded-full bg-white/[0.12]" />
              </div>
              <div className="ml-1 flex-1 truncate rounded-md border border-white/[0.06] bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-white/40">
                {brief.slug}
              </div>
              <div
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors",
                  phase === "running"
                    ? "border-acid/40 text-acid"
                    : "border-white/10 text-white/50"
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-acid" />
                {phase === "running" ? "Собираю…" : `Готово · ${screensLabel}`}
              </div>
            </div>
            <div className="h-0.5 bg-white/[0.05]">
              <div
                className="h-full bg-acid transition-[width] duration-300"
                style={{
                  width:
                    phase === "running"
                      ? `${((step + 1) / STEPS.length) * 100}%`
                      : "100%",
                }}
              />
            </div>
            <div className="aspect-[16/11] p-4 sm:p-5">
              {phase === "running" ? (
                <BuildOverlay step={step} />
              ) : (
                <ProtoMockup
                  key={runId}
                  layout={brief.layout}
                  headline={brief.headline}
                  animate
                />
              )}
            </div>
          </div>
          <p className="mt-3 text-center font-mono text-[11px] text-white/30">
            Демо-окно: упрощённая сборка одного из сценариев
          </p>
        </div>
      </div>
    </section>
  );
}
