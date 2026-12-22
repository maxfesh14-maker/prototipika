import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

export function SectionHeading({
  index,
  kicker,
  title,
  description,
  className,
}: {
  index: string;
  kicker: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <Reveal className={cn("max-w-2xl", className)}>
      <p className="font-mono text-xs uppercase tracking-[0.22em] text-white/45">
        <span className="text-acid">{index}</span>
        <span className="mx-2 text-white/25">/</span>
        {kicker}
      </p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-3 text-sm leading-relaxed text-white/60 sm:text-base">
          {description}
        </p>
      ) : null}
    </Reveal>
  );
}
