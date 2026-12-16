import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Lista em linhas estilo Linear (densidade confortável, 2 linhas de contexto)
 * pensada para viver dentro de <FramePanel>.
 */
export function LinearList({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="linear-list"
      className={cn("divide-y divide-border/80", className)}
      {...props}
    />
  );
}

export function LinearRow({
  className,
  interactive = true,
  ...props
}: React.ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div
      data-slot="linear-row"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3.5 transition-colors",
        interactive && "hover:bg-muted/45",
        className
      )}
      {...props}
    />
  );
}

export function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  illustration?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center px-6 py-10 gap-2",
        className
      )}
    >
      {illustration ? (
        <div className="mb-1 flex items-center justify-center">
          {illustration}
        </div>
      ) : (
        icon && (
          <div className="size-10 rounded-xl bg-muted border border-border flex items-center justify-center text-muted-foreground mb-1">
            {icon}
          </div>
        )
      )}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && (
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
