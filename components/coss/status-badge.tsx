import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "emerald" | "amber" | "rose" | "sky" | "slate";

const toneClasses: Record<StatusTone, string> = {
  emerald:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  amber:
    "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
  rose: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25",
  sky: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25",
  slate:
    "bg-muted text-muted-foreground border-border",
};

const dotClasses: Record<StatusTone, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  sky: "bg-sky-500",
  slate: "bg-muted-foreground/60",
};

interface StatusBadgeProps extends React.ComponentProps<"span"> {
  tone?: StatusTone;
  dot?: boolean;
}

export function StatusBadge({
  tone = "slate",
  dot = false,
  className,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {dot && <span className={cn("size-1.5 rounded-full shrink-0", dotClasses[tone])} />}
      {children}
    </span>
  );
}
