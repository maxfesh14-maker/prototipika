import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type MockupLayout = "landing" | "shop" | "app" | "dashboard";

function Line({
  w,
  h = "h-1.5",
  tone = "bg-white/20",
}: {
  w: string;
  h?: string;
  tone?: string;
}) {
  return <div className={cn("rounded-full", h, tone, w)} />;
}

function Blk({
  i,
  animate,
  className,
  children,
}: {
  i: number;
  animate: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(animate && "a-fade-up", className)}
      style={animate ? { animationDelay: `${i * 80}ms` } : undefined}
    >
      {children}
    </div>
  );
}

function LandingLayout({
  headline,
  animate,
}: {
  headline: string;
  animate: boolean;
}) {
  return (
    <div className="flex h-full flex-col gap-2">
      <Blk
        i={0}
        animate={animate}
        className="flex items-center justify-between rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5"
      >
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 rounded-[2px] bg-acid" />
          <Line w="w-10" h="h-1" />
        </div>
        <div className="flex items-center gap-2">
          <Line w="w-6" h="h-1" />
          <Line w="w-6" h="h-1" />
          <Line w="w-6" h="h-1" />
          <div className="h-3.5 w-9 rounded-[3px] bg-acid" />
        </div>
      </Blk>
      <Blk
        i={1}
        animate={animate}
        className="rounded-md border border-white/[0.07] bg-white/[0.02] p-3"
      >
        <p className="truncate text-[11px] font-medium leading-4 text-white/90">
          {headline}
        </p>
        <div className="mt-2 space-y-1.5">
          <Line w="w-4/5" />
          <Line w="w-3/5" />
        </div>
        <div className="mt-2.5 flex gap-1.5">
          <div className="h-4 w-14 rounded-[3px] bg-acid" />
          <div className="h-4 w-14 rounded-[3px] border border-white/15" />
        </div>
      </Blk>
      <Blk i={2} animate={animate} className="grid flex-1 grid-cols-3 gap-2">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="rounded-md border border-white/[0.07] bg-white/[0.02] p-2"
          >
            <div className="h-8 rounded-[3px] bg-white/[0.06]" />
            <div className="mt-1.5 space-y-1">
              <Line w="w-4/5" h="h-1" />
              <Line w="w-1/2" h="h-1" />
            </div>
          </div>
        ))}
      </Blk>
      <Blk
        i={3}
        animate={animate}
        className="flex items-center justify-between border-t border-white/[0.07] pt-2"
      >
        <Line w="w-12" h="h-1" />
        <div className="flex gap-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-white/20" />
          <div className="h-1.5 w-1.5 rounded-full bg-white/20" />
          <div className="h-1.5 w-1.5 rounded-full bg-white/20" />
        </div>
      </Blk>
    </div>
  );
}

function ShopLayout({
  headline,
  animate,
}: {
  headline: string;
  animate: boolean;
}) {
  return (
    <div className="flex h-full flex-col gap-2">
      <Blk
        i={0}
        animate={animate}
        className="flex items-center justify-between rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5"
      >
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 rounded-[2px] bg-acid" />
          <Line w="w-12" h="h-1" />
        </div>
        <div className="flex items-center gap-2">
          <Line w="w-6" h="h-1" />
          <Line w="w-6" h="h-1" />
          <div className="h-3.5 w-9 rounded-[3px] border border-white/15" />
        </div>
      </Blk>
      <Blk i={1} animate={animate}>
        <p className="truncate text-[11px] font-medium leading-4 text-white/90">
          {headline}
        </p>
        <div className="mt-1.5 flex gap-1.5">
          {["Керамика", "Стекло", "Дерево"].map((tag, i) => (
            <span
              key={tag}
              className={cn(
                "rounded-full border px-1.5 py-0.5 text-[8px] leading-3",
                i === 0
                  ? "border-acid/50 bg-acid/10 text-acid"
                  : "border-white/10 text-white/40"
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      </Blk>
      <Blk i={2} animate={animate} className="grid flex-1 grid-cols-3 gap-2">
        {[0, 1, 2].map((card) => (
          <div
            key={card}
            className="flex flex-col rounded-md border border-white/[0.07] bg-white/[0.02] p-2"
          >
            <div className="h-8 rounded-[3px] bg-white/[0.06]" />
            <Line w="w-4/5" h="h-1" tone="bg-white/25" />
            <div className="mt-auto flex items-center justify-between pt-1.5">
              <span
                className={cn(
                  "text-[8px] font-medium leading-3",
                  card === 0 ? "text-acid" : "text-white/50"
                )}
              >
                {["1 890", "2 400", "990"][card]} ₽
              </span>
              <div
                className={cn(
                  "h-3 w-3 rounded-[2px]",
                  card === 0 ? "bg-acid" : "border border-white/15"
                )}
              />
            </div>
          </div>
        ))}
      </Blk>
      <Blk
        i={3}
        animate={animate}
        className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5"
      >
        <div className="h-2 w-2 rounded-[2px] bg-acid" />
        <Line w="w-16" h="h-1" />
        <div className="ml-auto h-3.5 w-12 rounded-[3px] bg-acid" />
      </Blk>
    </div>
  );
}

function Phone({
  variant,
  animate,
  index = 0,
  className,
}: {
  variant: "detail" | "simple";
  animate: boolean;
  index?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex aspect-[9/16] h-full max-h-full flex-col gap-1.5 rounded-[10px] border border-white/10 bg-[#0b0b0d] p-1.5",
        animate && "a-fade-up",
        className
      )}
      style={animate ? { animationDelay: `${index * 90}ms` } : undefined}
    >
      <div className="mx-auto h-1 w-7 rounded-full bg-white/15" />
      {variant === "detail" ? (
        <>
          <div className="flex items-center justify-between rounded-[5px] bg-white/[0.05] px-1.5 py-1">
            <Line w="w-8" h="h-1" />
            <div className="h-2 w-2 rounded-[2px] bg-acid" />
          </div>
          <div className="rounded-[5px] bg-acid/90 px-1.5 py-1.5">
            <div className="h-1 w-3/4 rounded-full bg-black/50" />
            <div className="mt-1 h-1 w-1/2 rounded-full bg-black/30" />
          </div>
          {[0, 1].map((row) => (
            <div
              key={row}
              className="flex items-center gap-1.5 rounded-[5px] border border-white/[0.06] px-1.5 py-1"
            >
              <div className="h-4 w-4 rounded-[3px] bg-white/[0.08]" />
              <div className="flex-1 space-y-1">
                <Line w="w-4/5" h="h-1" />
                <Line w="w-1/2" h="h-1" tone="bg-white/12" />
              </div>
            </div>
          ))}
          <div className="mt-auto flex items-center justify-around rounded-[5px] border border-white/[0.06] px-1.5 py-1">
            <div className="h-1.5 w-1.5 rounded-full bg-acid" />
            <div className="h-1.5 w-1.5 rounded-full bg-white/15" />
            <div className="h-1.5 w-1.5 rounded-full bg-white/15" />
            <div className="h-1.5 w-1.5 rounded-full bg-white/15" />
          </div>
        </>
      ) : (
        <>
          <div className="h-6 rounded-[5px] bg-white/[0.05]" />
          <div className="h-10 rounded-[5px] bg-white/[0.04]" />
          <div className="h-10 rounded-[5px] bg-white/[0.04]" />
          <div className="mt-auto h-5 rounded-[5px] bg-white/[0.05]" />
        </>
      )}
    </div>
  );
}

function AppLayout({ animate }: { animate: boolean }) {
  return (
    <div className="flex h-full items-center justify-center gap-3">
      <Phone
        variant="simple"
        animate={animate}
        index={0}
        className="hidden -rotate-6 scale-[0.82] opacity-40 sm:block"
      />
      <Phone variant="detail" animate={animate} index={1} className="z-10" />
      <Phone
        variant="simple"
        animate={animate}
        index={2}
        className="hidden rotate-6 scale-[0.82] opacity-40 sm:block"
      />
    </div>
  );
}

function DashboardLayout({
  headline,
  animate,
}: {
  headline: string;
  animate: boolean;
}) {
  return (
    <div className="flex h-full gap-2">
      <Blk
        i={0}
        animate={animate}
        className="flex w-12 flex-col gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] p-2"
      >
        <div className="h-2 w-2 rounded-[2px] bg-acid" />
        <Line w="w-full" h="h-1" />
        <Line w="w-3/4" h="h-1" />
        <Line w="w-full" h="h-1" tone="bg-acid/60" />
        <Line w="w-2/3" h="h-1" />
        <div className="mt-auto">
          <Line w="w-3/4" h="h-1" />
        </div>
      </Blk>
      <div className="flex flex-1 flex-col gap-2">
        <Blk
          i={1}
          animate={animate}
          className="flex items-center justify-between"
        >
          <p className="truncate text-[11px] font-medium text-white/90">
            {headline}
          </p>
          <div className="h-3.5 w-10 rounded-[3px] border border-white/15" />
        </Blk>
        <Blk i={2} animate={animate} className="grid grid-cols-3 gap-2">
          {[
            { label: "Выручка", value: "842 000 ₽", acid: false },
            { label: "План", value: "104%", acid: true },
            { label: "Сделки", value: "37", acid: false },
          ].map((stat) => (
            <div
              key={stat.label}
              className={cn(
                "rounded-md border p-1.5",
                stat.acid
                  ? "border-acid bg-acid text-black"
                  : "border-white/[0.07] bg-white/[0.02]"
              )}
            >
              <div
                className={cn(
                  "text-[7px] uppercase tracking-wide",
                  stat.acid ? "text-black/60" : "text-white/35"
                )}
              >
                {stat.label}
              </div>
              <div className="mt-0.5 text-[10px] font-semibold leading-3">
                {stat.value}
              </div>
            </div>
          ))}
        </Blk>
        <Blk
          i={3}
          animate={animate}
          className="flex flex-1 items-end gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.02] p-2.5"
        >
          {[38, 62, 50, 80, 58, 92, 70].map((h, bar) => (
            <div
              key={bar}
              style={{ height: `${h}%` }}
              className={cn(
                "flex-1 rounded-t-[2px]",
                bar === 5 ? "bg-acid" : "bg-white/[0.12]"
              )}
            />
          ))}
        </Blk>
      </div>
    </div>
  );
}

export function ProtoMockup({
  layout,
  headline,
  animate = false,
  className,
}: {
  layout: MockupLayout;
  headline: string;
  animate?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("h-full w-full", className)}>
      {layout === "landing" && (
        <LandingLayout headline={headline} animate={animate} />
      )}
      {layout === "shop" && (
        <ShopLayout headline={headline} animate={animate} />
      )}
      {layout === "app" && <AppLayout animate={animate} />}
      {layout === "dashboard" && (
        <DashboardLayout headline={headline} animate={animate} />
      )}
    </div>
  );
}
