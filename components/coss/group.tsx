import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * coss.com/ui Group — agrupa botões, inputs ou seletores com borda contínua.
 */
export function Group({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<"div"> & { orientation?: "horizontal" | "vertical" }) {
  return (
    <div
      role="group"
      data-slot="group"
      data-orientation={orientation}
      className={cn(
        "inline-flex w-fit items-stretch",
        orientation === "horizontal"
          ? "flex-row [&>*:not(:first-child)]:rounded-l-none [&>*:not(:last-child)]:rounded-r-none [&>*:not(:first-child)]:-ml-px"
          : "flex-col [&>*:not(:first-child)]:rounded-t-none [&>*:not(:last-child)]:rounded-b-none [&>*:not(:first-child)]:-mt-px",
        className
      )}
      {...props}
    />
  );
}

export function Toolbar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      role="toolbar"
      data-slot="toolbar"
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card p-1.5 shadow-2xs",
        className
      )}
      {...props}
    />
  );
}

export function ToolbarGroup({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="toolbar-group"
      className={cn("flex flex-wrap items-center gap-1.5", className)}
      {...props}
    />
  );
}

export function ToolbarSeparator({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      className={cn("hidden sm:block h-5 w-px bg-border mx-1", className)}
      {...props}
    />
  );
}
