"use client";

import React from "react";
import { Frame, FramePanel } from "@/components/coss/frame";
import { toBRLDecimal } from "@/lib/utils";

interface ProductionSummaryProps {
  selectedYear: number;
  annualProduction: number;
  annualNetReceived: number;
  isUpdating?: boolean;
}

export function ProductionSummary({
  selectedYear,
  annualProduction,
  annualNetReceived,
  isUpdating = false,
}: ProductionSummaryProps) {
  return (
    <Frame className="relative overflow-hidden">
      {/* Barra de progresso sutil no topo durante atualização de ano */}
      {isUpdating && (
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-0.5 bg-primary/15 overflow-hidden z-10"
        >
          <div className="t-progress-bar h-full w-1/3 bg-primary rounded-full" />
        </div>
      )}

      <FramePanel className="overflow-hidden">
        <div
          className={`grid grid-cols-2 divide-x divide-border transition-opacity duration-200 ${
            isUpdating ? "opacity-65" : "opacity-100"
          }`}
        >
          <div className="p-3.5 space-y-0.5">
            <span className="text-[11px] text-muted-foreground block">
              Produção ({selectedYear})
            </span>
            <p
              key={`prod-${selectedYear}-${annualProduction}`}
              className="t-value-swap text-lg sm:text-xl font-semibold text-foreground tabular-nums"
            >
              R$ {toBRLDecimal(annualProduction.toFixed(2))}
            </p>
          </div>
          <div className="p-3.5 space-y-0.5">
            <span className="text-[11px] text-muted-foreground block">
              Líquido Recebido ({selectedYear})
            </span>
            <p
              key={`net-${selectedYear}-${annualNetReceived}`}
              className="t-value-swap text-lg sm:text-xl font-semibold text-primary tabular-nums"
            >
              R$ {toBRLDecimal(annualNetReceived.toFixed(2))}
            </p>
          </div>
        </div>
      </FramePanel>
    </Frame>
  );
}
