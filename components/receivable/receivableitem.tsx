"use client";

import React from "react";
import { AccountsReceivable } from "@/src/types/payment";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearRow } from "@/components/coss/linear-list";
import {
  DollarSign,
  History,
  Lock,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import { ReceivableSummary } from "@/lib/receivable-utils";

type BadgeTone = "emerald" | "amber" | "rose" | "sky" | "slate";

interface Props {
  acc: AccountsReceivable;
  summary: ReceivableSummary;
  status: { label: string; tone: BadgeTone };
  onOpenPayment: (acc: AccountsReceivable) => void;
  onOpenHistory: (acc: AccountsReceivable) => void;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

function ReceivableItemComponent({
  acc,
  summary,
  status,
  onOpenPayment,
  onOpenHistory,
  isSelected = false,
  onToggleSelect,
}: Props) {
  return (
    <LinearRow
      interactive={false}
      className={isSelected ? "bg-primary/5" : undefined}
    >
      {/* Checkbox + Conteúdo em 2 linhas */}
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="pt-1 shrink-0">
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => {
              if (acc.id) onToggleSelect?.(acc.id);
            }}
            aria-label={`Selecionar conta #${acc.document}`}
            className="cursor-pointer"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Linha 1: Cliente + NFS-e + Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="slate" className="tabular-nums">
              NFS-e #{acc.document}
            </StatusBadge>
            <span
              className="text-sm font-semibold text-foreground truncate"
              title={acc.client_name}
            >
              {acc.client_name}
            </span>
            <StatusBadge tone={status.tone} dot>
              {status.label}
            </StatusBadge>
            {summary.hasRetentionDivergence && (
              <StatusBadge
                tone="amber"
                title={`Retenção destacada na NFS-e: R$ ${toBRLDecimal(
                  summary.highlightedRetentions.total.toFixed(2)
                )} | Retenção efetiva nas baixas: R$ ${toBRLDecimal(
                  summary.effectiveRetentions.total.toFixed(2)
                )}`}
              >
                <AlertTriangle className="size-3 mr-1" />
                Divergência Retenção
              </StatusBadge>
            )}
          </div>

          {/* Linha 2: Data + Valores Financeiros */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3 text-muted-foreground" />
              {formatDate(acc.due_date)}
            </span>
            <span>
              Bruto:{" "}
              <strong className="text-foreground">
                R$ {toBRLDecimal(summary.grossTotal.toFixed(2))}
              </strong>
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Banco:{" "}
              <strong>R$ {toBRLDecimal(summary.totalPaidBank.toFixed(2))}</strong>
            </span>
            <span className="text-amber-600 dark:text-amber-400">
              Retenções:{" "}
              <strong>
                R$ {toBRLDecimal(summary.effectiveRetentions.total.toFixed(2))}
              </strong>
            </span>
            {summary.totalDiscount > 0 && (
              <span className="text-sky-600 dark:text-sky-400">
                Desc:{" "}
                <strong>
                  R$ {toBRLDecimal(summary.totalDiscount.toFixed(2))}
                </strong>
              </span>
            )}
            <span
              className={
                summary.remainingGross > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              }
            >
              Saldo:{" "}
              <strong>
                R$ {toBRLDecimal(summary.remainingGross.toFixed(2))}
              </strong>
            </span>
            {summary.remainingGross > 0 &&
              summary.highlightedRetentions.total > 0 && (
                <span>
                  Líq. Previsto:{" "}
                  <strong className="text-foreground">
                    R$ {toBRLDecimal(summary.expectedNet.toFixed(2))}
                  </strong>
                </span>
              )}
          </div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex items-center justify-end gap-1.5 shrink-0">
        <Button
          type="button"
          size="sm"
          variant={acc.status === "paid" ? "outline" : "default"}
          onClick={() => onOpenPayment(acc)}
          disabled={acc.status === "paid"}
          className="h-8 px-2.5 rounded-lg text-xs font-medium"
        >
          {acc.status === "paid" ? (
            <>
              <Lock className="size-3.5 mr-1.5" />
              Recebido
            </>
          ) : (
            <>
              <DollarSign className="size-3.5 mr-1" />
              Receber
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenHistory(acc)}
          className="h-8 px-2.5 rounded-lg text-xs border-border bg-background hover:bg-muted text-foreground"
        >
          <History className="size-3.5 mr-1.5 text-muted-foreground" />
          Histórico
        </Button>
      </div>
    </LinearRow>
  );
}

const ReceivableItem = React.memo(ReceivableItemComponent, (prev, next) => {
  return (
    prev.acc === next.acc &&
    prev.summary === next.summary &&
    prev.status === next.status &&
    prev.isSelected === next.isSelected
  );
});

export default ReceivableItem;
