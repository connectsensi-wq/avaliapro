"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { EmptyState } from "@/components/coss/linear-list";
import { BarChart3 } from "lucide-react";
import { toBRLDecimal } from "@/lib/utils";
import { MonthlyPoint } from "./types";
import { DashboardEmptyIllustration } from "./empty-state-illustrations";

interface ProductionChartProps {
  selectedYear: number;
  monthlyProduction: MonthlyPoint[];
  isUpdating?: boolean;
}

export const ProductionChart = React.memo(function ProductionChart({
  selectedYear,
  monthlyProduction,
  isUpdating = false,
}: ProductionChartProps) {
  const hasProduction = monthlyProduction.some(
    (point) => Number(point.production || 0) > 0
  );

  return (
    <Frame className="relative overflow-hidden">
      {isUpdating && (
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-0.5 bg-primary/15 overflow-hidden z-10"
        >
          <div className="t-progress-bar h-full w-1/3 bg-primary rounded-full" />
        </div>
      )}

      <FrameHeader className="!flex-row items-center justify-between py-3">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="size-4 text-primary shrink-0" />
          <div className="min-w-0">
            <FrameTitle>
              <span
                key={`chart-title-${selectedYear}`}
                className="t-value-swap inline-block"
              >
                Produção em {selectedYear}
              </span>
            </FrameTitle>
            <FrameDescription className="truncate">
              Sua participação mensal nas NFS-e emitidas
            </FrameDescription>
          </div>
        </div>
      </FrameHeader>

      <FramePanel className="p-3 sm:p-4">
        {!hasProduction ? (
          <div
            className={`transition-opacity duration-200 ${
              isUpdating ? "opacity-60" : "opacity-100"
            }`}
          >
            <EmptyState
              className="py-6"
              illustration={<DashboardEmptyIllustration className="w-28 h-28" />}
              title={`Sem produção em ${selectedYear}`}
              description="Assim que houver NFS-e emitida com sua participação neste ano, o gráfico mensal aparecerá aqui."
            />
          </div>
        ) : (
        <div
          className={`h-52 w-full transition-opacity duration-200 ${
            isUpdating ? "opacity-60" : "opacity-100"
          }`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyProduction}
              margin={{ top: 8, right: 4, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                tickFormatter={(v) =>
                  v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                }
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "var(--popover-foreground)",
                }}
                formatter={(value: any) => [
                  `R$ ${toBRLDecimal(Number(value || 0).toFixed(2))}`,
                  "Produção",
                ]}
              />
              <Bar
                dataKey="production"
                fill="var(--primary)"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
                isAnimationActive={true}
                animationDuration={420}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}
      </FramePanel>
    </Frame>
  );
});
