import { cn } from "@/lib/utils";

export function Logomark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("h-6 w-6", className)}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="22" height="22" rx="6" className="fill-acid" />
      <path
        d="M9.4 6.2 17 12.9l-3.7.5 2 3.8-2 1-2-3.8-2.7 2.7Z"
        className="fill-background"
      />
    </svg>
  );
}
