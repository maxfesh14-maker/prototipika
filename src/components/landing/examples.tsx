"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { plural } from "@/lib/plural";
import {
  ProtoMockup,
  type MockupLayout,
} from "./proto-mockup";
import { QueueToggle } from "./queue";
import { Reveal } from "./reveal";
import { SectionHeading } from "./section-heading";

const CATEGORIES = [
  { id: "all", label: "Все" },
  { id: "landing", label: "Лендинги" },
  { id: "shop", label: "Магазины" },
  { id: "app", label: "Приложения" },
  { id: "dashboard", label: "Дашборды" },
] as const;

type Category = Exclude<(typeof CATEGORIES)[number]["id"], "all">;

type Project = {
  id: string;
  title: string;
  kind: string;
  category: Category;
  desc: string;
  outcome: string;
  screens: number;
  time: string;
  layout: MockupLayout;
  headline: string;
};

const PROJECTS: Project[] = [
  {
    id: "severny-veter",
    title: "«Северный ветер»",
    kind: "Лендинг",
    category: "landing",
    desc: "Сайт турбазы в Карелии: домики, бани, прокат и бронирование через форму без звонков.",
    outcome: "Бронь на июль открыли на две недели раньше срока",
    screens: 5,
    time: "3 мин",
    layout: "landing",
    headline: "Выходные в карельском лесу",
  },
  {
    id: "schetchik",
    title: "«Счётчик.Про»",
    kind: "Приложение",
    category: "app",
    desc: "Учёт коммунальных счетов: передача показаний, история платежей и напоминания о сроке.",
    outcome: "MVP показали инвесторам через три дня после брифа",
    screens: 8,
    time: "4 мин",
    layout: "app",
    headline: "Показания и платежи",
  },
  {
    id: "lavka-remesel",
    title: "«Лавка Ремёсел»",
    kind: "Магазин",
    category: "shop",
    desc: "Магазин керамики ручной работы: каталог мастеров, карточки товаров, корзина и доставка.",
    outcome: "Первые заказы пришли без бюджета на дизайн",
    screens: 6,
    time: "3 мин",
    layout: "shop",
    headline: "Керамика ручной работы",
  },
  {
    id: "metrika",
    title: "«Метрика»",
    kind: "Дашборд",
    category: "dashboard",
    desc: "Панель для отдела продаж SaaS: воронка сделок, план-факт по менеджерам, уведомления.",
    outcome: "Отдел продаж принял структуру с первого показа",
    screens: 4,
    time: "2 мин",
    layout: "dashboard",
    headline: "План-факт по менеджерам",
  },
  {
    id: "studio-ra",
    title: "«Студия Ра»",
    kind: "Лендинг",
    category: "landing",
    desc: "Портфолио архитектурного бюро: проекты, команда, публикации и форма для новых заказов.",
    outcome: "Клиент утвердил концепцию по прототипу, без встречи",
    screens: 4,
    time: "2 мин",
    layout: "landing",
    headline: "Архитектура и интерьеры",
  },
  {
    id: "medkarta",
    title: "«МедКарта»",
    kind: "Приложение",
    category: "app",
    desc: "Запись к врачу: расписание специалистов, карта приёмов и напоминания перед визитом.",
    outcome: "Пилот в клинике запустили за месяц",
    screens: 9,
    time: "4 мин",
    layout: "app",
    headline: "Приём сегодня, 14:20",
  },
];

export function Examples() {
  const [filter, setFilter] =
    useState<(typeof CATEGORIES)[number]["id"]>("all");

  const visible =
    filter === "all"
      ? PROJECTS
      : PROJECTS.filter((project) => project.category === filter);

  return (
    <section
      id="examples"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <SectionHeading
          index="02"
          kicker="Примеры"
          title="Проекты, собранные по текстовому брифу"
          description="Каждый пример — реальный сценарий: короткое описание от заказчика и прототип, с которого началась работа."
        />

        <Reveal delay={100} className="mt-8 lg:mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Фильтр по типу проекта"
            >
              {CATEGORIES.map((category) => {
                const count =
                  category.id === "all"
                    ? PROJECTS.length
                    : PROJECTS.filter((p) => p.category === category.id).length;
                const active = filter === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setFilter(category.id)}
                    aria-pressed={active}
                    className={cn(
                      "h-7 rounded-full border px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50",
                      active
                        ? "border-acid bg-acid font-medium text-black"
                        : "border-white/10 text-white/55 hover:border-white/30 hover:text-white"
                    )}
                  >
                    {category.label}
                    <span
                      className={cn(
                        "ml-1.5 font-mono text-[10px]",
                        active ? "text-black/60" : "text-white/30"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[11px] text-white/35">
              Показано {visible.length} из {PROJECTS.length}
            </span>
          </div>
        </Reveal>

        <div
          key={filter}
          className="mt-6 grid gap-5 sm:grid-cols-2 lg:mt-8"
        >
          {visible.map((project, i) => {
            const inQueueMeta = `${project.kind} · ${project.screens} ${plural(
              project.screens,
              "экран",
              "экрана",
              "экранов"
            )}`;
            return (
              <article
                key={project.id}
                style={{ animationDelay: `${i * 60}ms` }}
                className="a-fade-up group flex flex-col overflow-hidden rounded-lg border border-white/[0.08] bg-card transition-colors duration-200 hover:border-white/20"
              >
                <div className="aspect-[16/10] border-b border-white/[0.06] bg-[#0b0b0d] p-4 sm:p-5">
                  <div className="h-full transition-transform duration-300 group-hover:scale-[1.02]">
                    <ProtoMockup
                      layout={project.layout}
                      headline={project.headline}
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                      {project.kind}
                    </span>
                    <span className="font-mono text-[10px] text-white/30">
                      {project.screens}{" "}
                      {plural(project.screens, "экран", "экрана", "экранов")} ·{" "}
                      {project.time}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-white">
                    {project.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/55">
                    {project.desc}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/45">
                    <span className="text-acid">→</span> {project.outcome}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
                    <QueueToggle
                      item={{
                        id: project.id,
                        title: project.title,
                        meta: inQueueMeta,
                        screens: project.screens,
                      }}
                    />
                    <span className="font-mono text-[10px] text-white/25">
                      собран по брифу
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
