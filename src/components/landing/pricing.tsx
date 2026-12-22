"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatNumber } from "./count-up";
import { Reveal } from "./reveal";
import { useAuth } from "@/components/auth-dialog";
import { SectionHeading } from "./section-heading";
import { toast } from "sonner";

type Period = "month" | "year";

const PLANS: {
  id: string;
  name: string;
  monthly: number;
  yearly: number;
  tagline: string;
  features: string[];
  cta: string;
  popular?: boolean;
}[] = [
  {
    id: "start",
    name: "Старт",
    monthly: 0,
    yearly: 0,
    tagline: "Проверить идею на живом прототипе",
    features: [
      "3 проекта",
      "До 5 экранов в проекте",
      "Демо-ссылка для заказчика",
      "Экспорт в PNG",
    ],
    cta: "Начать бесплатно",
  },
  {
    id: "pro",
    name: "Про",
    monthly: 1190,
    yearly: 950,
    tagline: "Для фрилансеров и небольших команд",
    features: [
      "Безлимит проектов",
      "Экспорт в Figma и React-код",
      "Правки текстом без лимита",
      "Свои шрифты и цвета",
      "Приоритетная сборка",
    ],
    cta: "Выбрать «Про»",
    popular: true,
  },
  {
    id: "team",
    name: "Команда",
    monthly: 2990,
    yearly: 2390,
    tagline: "Для агентств и продуктовых команд",
    features: [
      "Всё из тарифа «Про»",
      "Общая библиотека компонентов",
      "Роли и права доступа",
      "Комментарии заказчиков в проектах",
      "Онбординг для команды",
    ],
    cta: "Выбрать «Команду»",
  },
];

export function Pricing() {
  const { openAuth } = useAuth();
  const [period, setPeriod] = useState<Period>("month");
  const [current, setCurrent] = useState<string | null>(null);

  const choose = (planId: string, planName: string) => {
    if (planId === "start") {
      openAuth();
      return;
    }
    setCurrent(planId);
    toast.success(`Тариф «${planName}» подключён (демо)`, {
      description:
        "Оплата не подключена: в витрине тариф действует до перезагрузки страницы.",
    });
  };

  return (
    <section
      id="pricing"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            index="04"
            kicker="Тарифы"
            title="Цена зависит от масштаба, а не от числа правок"
            description="Начните бесплатно и переходите на платный тариф, когда прототипы станут рабочим инструментом."
          />
          <Reveal delay={120}>
            <div
              className="inline-flex rounded-md border border-white/10 p-1"
              role="group"
              aria-label="Период оплаты"
            >
              {(
                [
                  { id: "month", label: "Помесячно" },
                  { id: "year", label: "Год −20%" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPeriod(option.id)}
                  aria-pressed={period === option.id}
                  className={cn(
                    "h-8 rounded-[4px] px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/50",
                    period === option.id
                      ? "bg-acid font-medium text-black"
                      : "text-white/55 hover:text-white"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </Reveal>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3 lg:mt-12">
          {PLANS.map((plan, i) => {
            const price = period === "month" ? plan.monthly : plan.yearly;
            const savings = (plan.monthly - plan.yearly) * 12;
            const isCurrent = current === plan.id;
            return (
              <Reveal key={plan.id} delay={i * 80}>
                <div
                  className={cn(
                    "relative flex h-full flex-col rounded-lg border bg-card p-6",
                    plan.popular ? "border-acid/50" : "border-white/[0.08]"
                  )}
                >
                  {plan.popular && (
                    <span className="absolute -top-2.5 left-5 rounded-full bg-acid px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-black">
                      Выбирают чаще
                    </span>
                  )}
                  <h3 className="text-lg font-semibold text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-1 text-sm text-white/50">{plan.tagline}</p>
                  <div key={period} className="a-fade-up mt-5 flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold tracking-tight text-white">
                      {price === 0 ? "0" : formatNumber(price)} ₽
                    </span>
                    <span className="text-sm text-white/45">
                      {price === 0
                        ? "навсегда"
                        : period === "month"
                          ? "в месяц"
                          : "в месяц за год"}
                    </span>
                  </div>
                  {plan.monthly > 0 && period === "year" && (
                    <p className="mt-1 text-xs text-acid">
                      Выгода {formatNumber(savings)} ₽ в год
                    </p>
                  )}
                  <ul className="mt-5 flex-1 space-y-2.5 border-t border-white/[0.06] pt-5">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex gap-2.5 text-sm text-white/70"
                      >
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-acid" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => choose(plan.id, plan.name)}
                    className={cn(
                      "mt-6 h-10 rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60",
                      isCurrent
                        ? "border border-acid/50 bg-acid/10 text-acid"
                        : "bg-primary text-primary-foreground hover:bg-acid/90"
                    )}
                  >
                    {isCurrent ? "Текущий тариф (демо)" : plan.cta}
                  </button>
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal delay={150}>
          <p className="mt-8 text-center text-xs text-white/35">
            Демонстрационный режим: оплата не подключена, данные карты не
            запрашиваются и никуда не отправляются.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
