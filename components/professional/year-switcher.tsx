"use client";

import React, { useLayoutEffect, useRef, useState } from "react";

interface YearSwitcherProps {
  years: number[];
  selectedYear: number;
  onSelectYear: (year: number) => void;
  isUpdating?: boolean;
}

export function YearSwitcher({
  years,
  selectedYear,
  onSelectYear,
  isUpdating = false,
}: YearSwitcherProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  useLayoutEffect(() => {
    const activeBtn = buttonRefs.current[selectedYear];
    const container = containerRef.current;
    if (!activeBtn || !container) return;

    const updatePosition = () => {
      const btnRect = activeBtn.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      setIndicator({
        left: btnRect.left - containerRect.left,
        width: btnRect.width,
      });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [selectedYear, years]);

  if (!years || years.length === 0) return null;

  return (
    <div className="flex items-center justify-end w-full">
      <div
        ref={containerRef}
        role="tablist"
        aria-label="Selecionar ano de produção"
        className="relative inline-flex items-center rounded-xl bg-muted/70 border border-border p-1 shadow-2xs"
      >
        {/* Sliding pill indicator (Transitions.dev pattern) */}
        {indicator.width > 0 && (
          <span
            aria-hidden="true"
            className="t-pill-indicator absolute top-1 bottom-1 left-0 rounded-lg bg-primary shadow-2xs pointer-events-none"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        )}

        {years.map((yr) => {
          const isActive = yr === selectedYear;
          return (
            <button
              key={yr}
              ref={(el) => {
                buttonRefs.current[yr] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectYear(yr)}
              className={`relative z-10 h-7 px-3 rounded-lg text-xs font-medium tabular-nums transition-colors duration-200 cursor-pointer select-none ${
                isActive
                  ? "text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              } ${isUpdating && isActive ? "opacity-90" : ""}`}
            >
              {yr}
            </button>
          );
        })}
      </div>
    </div>
  );
}
