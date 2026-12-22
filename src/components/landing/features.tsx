import {
  ArrowRight,
  Link2,
  MessageSquare,
  MousePointer2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";
import { SectionHeading } from "./section-heading";

type IllKind = "prompt" | "responsive" | "components" | "edit" | "export" | "share";

function IllFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-28 items-stretch gap-2 rounded-md border border-white/[0.06] bg-white/[0.02] p-3">
      {children}
    </div>
  );
}

function MiniLine({ w, tone }: { w: string; tone?: string }) {
  return (
    <div className={cn("h-1 rounded-full", tone ?? "bg-white/15", w)} />
  );
}

function FeatureIll({ kind }: { kind: IllKind }) {
  if (kind === "prompt") {
    return (
      <IllFrame>
        <div className="flex w-1/2 flex-col justify-center rounded-md border border-white/[0.08] bg-background p-2">
          <MiniLine w="w-11/12" />
          <div className="mt-1.5 flex items-center gap-0.5">
            <MiniLine w="w-3/4" />
            <span className="a-pulse h-2.5 w-[2px] bg-acid" />
          </div>
          <MiniLine w="w-2/3" tone="mt-1.5 bg-white/10" />
        </div>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 self-center text-acid" />
        <div className="flex flex-1 flex-col gap-1.5">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex flex-1 items-center gap-1.5 rounded-md border border-white/[0.07] bg-background px-2"
            >
              <div
                className={cn(
                  "h-1.5 w-1.5 rounded-[2px]",
                  row === 0 ? "bg-acid" : "bg-white/20"
                )}
              />
              <MiniLine w={row === 1 ? "w-1/2" : "w-2/3"} />
            </div>
          ))}
        </div>
      </IllFrame>
    );
  }

  if (kind === "responsive") {
    return (
      <IllFrame>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 h-[72%] rounded-md border border-white/[0.08] bg-background p-2">
            <div className="flex items-center gap-1">
              <div className="h-1.5 w-1.5 rounded-[2px] bg-acid" />
              <MiniLine w="w-1/3" />
            </div>
            <MiniLine w="w-4/5" tone="mt-2 bg-white/20" />
            <MiniLine w="w-3/5" tone="mt-1 bg-white/10" />
            <div className="mt-2 grid grid-cols-3 gap-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-4 rounded-[3px] bg-white/[0.06]" />
              ))}
            </div>
          </div>
          <div className="absolute bottom-0 right-2 flex h-[62%] w-11 flex-col gap-1 rounded-md border border-acid/40 bg-background p-1.5">
            <div className="mx-auto h-0.5 w-4 rounded-full bg-acid/60" />
            <div className="h-4 rounded-[3px] bg-acid/90" />
            <MiniLine w="w-4/5" />
            <MiniLine w="w-3/5" />
          </div>
        </div>
      </IllFrame>
    );
  }

  if (kind === "components") {
    return (
      <IllFrame>
        <div className="flex flex-1 flex-col justify-center gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="rounded-[3px] bg-acid px-1.5 py-1 text-[9px] font-medium leading-none text-black">
              Кнопка
            </span>
            <span className="flex h-5 flex-1 items-center rounded-[3px] border border-white/[0.1] px-1.5">
              <MiniLine w="w-2/3" tone="bg-white/12" />
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 flex-1 items-center gap-1 rounded-[3px] border border-white/[0.1] px-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-acid" />
              <MiniLine w="w-1/3" tone="bg-white/12" />
            </span>
            <span className="flex h-5 w-9 items-center rounded-full border border-white/[0.1] px-0.5">
              <span className="ml-auto h-3.5 w-3.5 rounded-full bg-acid" />
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 flex-1 items-center rounded-[3px] border border-white/[0.1] p-1">
              <MiniLine w="w-1/2" tone="bg-white/12" />
            </span>
            <span className="flex h-6 flex-1 items-end gap-0.5 rounded-[3px] border border-white/[0.1] p-1">
              <span className="h-1.5 w-1 flex-1 rounded-t-[1px] bg-white/15" />
              <span className="h-3 w-1 flex-1 rounded-t-[1px] bg-acid" />
              <span className="h-2 w-1 flex-1 rounded-t-[1px] bg-white/15" />
            </span>
          </div>
        </div>
      </IllFrame>
    );
  }

  if (kind === "edit") {
    return (
      <IllFrame>
        <div className="relative flex-1 rounded-md border border-dashed border-acid/50 bg-background p-2">
          <MiniLine w="w-1/2" tone="bg-white/20" />
          <MiniLine w="w-4/5" tone="mt-1.5 bg-white/10" />
          <MiniLine w="w-2/3" tone="mt-1 bg-white/10" />
          <MousePointer2 className="absolute bottom-2 right-2 h-3.5 w-3.5 fill-acid text-acid" />
        </div>
        <div className="flex w-[46%] flex-col justify-center rounded-md border border-white/[0.08] bg-background p-2">
          <p className="text-[9px] leading-3 text-white/60">
            «сделай{" "}
            <span className="text-acid">кнопку жёлтой</span>»
          </p>
          <div className="mt-1.5 flex gap-1">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-acid" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-white/15" />
          </div>
        </div>
      </IllFrame>
    );
  }

  if (kind === "export") {
    return (
      <IllFrame>
        <div className="flex w-[38%] flex-col gap-1.5 rounded-md border border-white/[0.08] bg-background p-2">
          <div className="h-6 rounded-[3px] bg-white/[0.06]" />
          <MiniLine w="w-4/5" />
          <MiniLine w="w-1/2" />
        </div>
        <ArrowRight className="h-3.5 w-3.5 shrink-0 self-center text-acid" />
        <div className="flex flex-1 flex-col justify-center gap-1.5">
          {["figma", "react", "html"].map((fmt, i) => (
            <span
              key={fmt}
              className={cn(
                "flex h-5 items-center rounded-[3px] border px-1.5 font-mono text-[9px] uppercase tracking-wide",
                i === 1
                  ? "border-acid/50 text-acid"
                  : "border-white/[0.1] text-white/45"
              )}
            >
              {fmt}
            </span>
          ))}
        </div>
      </IllFrame>
    );
  }

  return (
    <IllFrame>
      <div className="flex flex-1 flex-col justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/[0.1] px-2 py-1 font-mono text-[9px] text-white/60">
          <Link2 className="h-2.5 w-2.5 text-acid" />
          proto.app/zerno
        </span>
        <div className="flex items-center gap-1.5">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-acid text-[8px] font-semibold text-black">
            А
          </span>
          <span className="-ml-3 flex h-4 w-4 items-center justify-center rounded-full border border-background bg-[#2a2a2e] text-[8px] font-semibold text-white">
            Д
          </span>
          <span className="-ml-3 flex h-4 w-4 items-center justify-center rounded-full border border-background bg-[#2a2a2e] text-[8px] font-semibold text-white">
            М
          </span>
          <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-white/[0.1] px-1.5 py-0.5 text-[8px] text-white/50">
            <MessageSquare className="h-2.5 w-2.5 text-acid" />
            3 комментария
          </span>
        </div>
      </div>
    </IllFrame>
  );
}

const FEATURES: { title: string; text: string; ill: IllKind }[] = [
  {
    title: "Из абзаца — готовые экраны",
    text: "Опишите логику своими словами: ИИ разобьёт её на экраны, свяжет переходы и наполнит макет осмысленными текстами.",
    ill: "prompt",
  },
  {
    title: "Адаптив из коробки",
    text: "Каждый экран собирается сразу в десктопной и мобильной версии — переключайтесь между ними в один клик.",
    ill: "responsive",
  },
  {
    title: "Настоящие компоненты",
    text: "В прототипе не картинки, а компоненты: кнопки, формы, таблицы. Их можно двигать, стилизовать и переиспользовать.",
    ill: "components",
  },
  {
    title: "Правки одним сообщением",
    text: "Напишите «сделай шапку компактнее» — Прототипика внесёт изменения и подсветит, что именно поменялось.",
    ill: "edit",
  },
  {
    title: "Экспорт в Figma и код",
    text: "Заберите прототип в Figma для дизайн-доработки или в React-код, чтобы стартовать разработку без нулевого экрана.",
    ill: "export",
  },
  {
    title: "Демо-ссылка для заказчика",
    text: "Отправьте ссылку: заказчик кликает по прототипу как по живому продукту и оставляет комментарии прямо на экранах.",
    ill: "share",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <SectionHeading
          index="01"
          kicker="Возможности"
          title="Один абзац на входе — рабочий интерфейс на выходе"
          description="Прототипика закрывает путь от идеи до согласования: собирает экраны, наполняет их смыслом и остаётся управляемой на каждом шаге."
        />
        <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.06] sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
          {FEATURES.map((feature, i) => (
            <Reveal
              key={feature.title}
              delay={(i % 3) * 70}
              className="group bg-background p-5 transition-colors duration-200 hover:bg-white/[0.02] sm:p-6"
            >
              <FeatureIll kind={feature.ill} />
              <h3 className="mt-5 text-[15px] font-semibold text-white">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/55">
                {feature.text}
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
