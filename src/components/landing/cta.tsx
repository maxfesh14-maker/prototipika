"use client";

import { ArrowRight, LayoutGrid } from "lucide-react";
import { useAuth } from "@/components/auth-dialog";
import { Reveal } from "./reveal";

export function Cta() {
  const { user, openAuth } = useAuth();

  return (
    <section
      id="cta"
      className="scroll-mt-20 border-t border-white/[0.06] py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <Reveal className="grid gap-10 rounded-xl border border-white/[0.08] bg-card p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-white/45">
              <span className="text-acid">07</span>
              <span className="mx-2 text-white/25">/</span>
              Начать
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Соберите первый прототип сегодня
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/60 sm:text-base">
              Войдите в личный кабинет, выберите генерацию через{" "}
              <strong className="font-medium text-white">YandexGPT</strong> или{" "}
              <strong className="font-medium text-white">встроенный движок</strong> и
              сохраняйте готовые сайты в дашборде проектов.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:justify-end">
            <button
              type="button"
              onClick={() => openAuth()}
              className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-acid/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid/60"
            >
              {user ? (
                <>
                  <LayoutGrid className="h-4 w-4" />
                  Открыть дашборд проектов
                </>
              ) : (
                <>
                  Начать сразу
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => openAuth({ openNewProject: true })}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-white/15 px-5 text-sm font-medium text-white/80 transition-colors hover:border-acid/50 hover:text-acid"
            >
              Создать новый сайт
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
