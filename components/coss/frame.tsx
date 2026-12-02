import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * coss.com/ui Frame — container em camadas (moldura externa suave + painel interno elevado).
 */
export function Frame({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame"
      className={cn(
        "relative flex flex-col rounded-2xl bg-frame p-1 border border-border/70",
        className
      )}
      {...props}
    />
  );
}

export function FramePanel({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame-panel"
      className={cn(
        "relative rounded-xl border border-border/80 bg-card text-card-foreground shadow-2xs",
        "not-first:mt-1",
        className
      )}
      {...props}
    />
  );
}

export function FrameHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame-header"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3",
        className
      )}
      {...props}
    />
  );
}

export function FrameTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="frame-title"
      className={cn("text-sm font-semibold tracking-tight text-foreground", className)}
      {...props}
    />
  );
}

export function FrameDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="frame-description"
      className={cn("text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

export function FrameFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="frame-footer"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}
