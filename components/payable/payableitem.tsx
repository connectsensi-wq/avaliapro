"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearRow } from "@/components/coss/linear-list";
import {
  DollarSign,
  History,
  Lock,
  Calendar,
  Building2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import { AccountsPayable } from "@/src/types/payment";

type BadgeTone = "emerald" | "amber" | "rose" | "sky" | "slate";

export interface PayableCalculated {
  receivableStatus: "pending" | "partially_paid" | "paid";
  isAuthorizedForPayout: boolean;
  totalPaid: number;
  totalDiscount: number;
  remainingAmount: number;
}

interface PayableItemProps {
  acc: AccountsPayable;
  calculated: PayableCalculated;
  role: string;
  status: { label: string; tone: BadgeTone };
  onOpenPayment: (acc: AccountsPayable) => void;
  onOpenHistory: (acc: AccountsPayable) => void;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

function PayableItemComponent({
  acc,
  calculated,
  status,
  role,
  onOpenPayment,
  onOpenHistory,
  isSelected = false,
  onToggleSelect,
}: PayableItemProps) {
  const {
    receivableStatus,
    isAuthorizedForPayout,
    totalPaid,
    totalDiscount,
    remainingAmount,
  } = calculated;
  const hasReceivable = Boolean(acc.invoice?.accounts_receivable);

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
          {/* Linha 1: NFS-e + Profissional + Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="slate" className="tabular-nums">
              NFS-e #{acc.document}
            </StatusBadge>
            <span
              className="text-sm font-semibold text-foreground truncate"
              title={acc.professional_name}
            >
              {acc.professional_name}
            </span>
            <StatusBadge tone={status.tone} dot>
              {status.label}
            </StatusBadge>

            {hasReceivable && isAuthorizedForPayout && (
              <StatusBadge
                tone="emerald"
                title="Recebível do cliente já baixado — repasse autorizado para o profissional"
              >
                <CheckCircle2 className="size-3 mr-1" />
                {receivableStatus === "paid"
                  ? "Repasse Autorizado"
                  : "Receb. Parcial"}
              </StatusBadge>
            )}

            {hasReceivable &&
              !isAuthorizedForPayout &&
              acc.status !== "paid" &&
              acc.status !== "cancelled" && (
                <StatusBadge
                  tone="rose"
                  title="Aguardando baixa do Contas a Receber do cliente"
                >
                  <Clock className="size-3 mr-1" />
                  Aguard. Cliente
                </StatusBadge>
              )}
          </div>

          {/* Linha 2: Data + Tomador + Valores */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3 text-muted-foreground" />
              {formatDate(acc.due_date)}
            </span>
            {acc.client_name && (
              <span
                className="inline-flex items-center gap-1 truncate max-w-[220px]"
                title={acc.client_name}
              >
                <Building2 className="size-3 text-muted-foreground shrink-0" />
                <span className="truncate text-foreground/90 font-medium">
                  {acc.client_name}
                </span>
              </span>
            )}
            <span>
              Repasse:{" "}
              <strong className="text-foreground">
                R$ {toBRLDecimal(acc.amount.toFixed(2))}
              </strong>
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Pago: <strong>R$ {toBRLDecimal(totalPaid.toFixed(2))}</strong>
            </span>
            {totalDiscount > 0 && (
              <span className="text-sky-600 dark:text-sky-400">
                Desc:{" "}
                <strong>R$ {toBRLDecimal(totalDiscount.toFixed(2))}</strong>
              </span>
            )}
            <span
              className={
                remainingAmount > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
              }
            >
              Restante:{" "}
              <strong>R$ {toBRLDecimal(remainingAmount.toFixed(2))}</strong>
            </span>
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
          disabled={acc.status === "paid" || role !== "admin"}
          className="h-8 px-2.5 rounded-lg text-xs font-medium"
        >
          {acc.status === "paid" ? (
            <>
              <Lock className="size-3.5 mr-1.5" />
              Pago
            </>
          ) : (
            <>
              <DollarSign className="size-3.5 mr-1" />
              Pagar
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

export const PayableItem = React.memo(
  PayableItemComponent,
  (prev, next) => {
    return (
      prev.acc === next.acc &&
      prev.calculated === next.calculated &&
      prev.status === next.status &&
      prev.isSelected === next.isSelected &&
      prev.role === next.role
    );
  }
);
