"use client";

import React from "react";
import { AccountsReceivable } from "@/src/types/payment";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import {
  DollarSign,
  History,
  Lock,
  Building2,
  Calendar,
  FileText,
  AlertTriangle,
} from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import { getReceivableSummary } from "@/lib/receivable-utils";
import { Checkbox } from "../ui/checkbox";

interface Props {
  acc: AccountsReceivable;
  status: { label: string; color: string };
  onOpenPayment: (acc: AccountsReceivable) => void;
  onOpenHistory: (acc: AccountsReceivable) => void;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

function ReceivableItemComponent({
  acc,
  status,
  onOpenPayment,
  onOpenHistory,
  isSelected = false,
  onToggleSelect,
}: Props) {
  const summary = getReceivableSummary(acc);

  return (
    <Card
      className={`bg-card py-0 border transition-all duration-200 rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl hover:-translate-y-0.5 ${
        isSelected ? "border-primary/60 ring-2 ring-primary/20 bg-card/95" : "border-border/40"
      }`}
    >
      <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Checkbox de seleção */}
        <div className="flex items-center self-start sm:self-center pt-1 sm:pt-0">
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => {
              if (acc.id) onToggleSelect?.(acc.id);
            }}
            aria-label={`Selecionar conta #${acc.document}`}
            className="data-[state=checked]:bg-sidebar-primary data-[state=checked]:border-sidebar-primary border-muted-foreground/40 rounded-md h-5 w-5 cursor-pointer"
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
              <span className="inline-flex items-center gap-1 font-bold text-primary bg-secondary px-2 py-0.5 rounded border border-border">
                <FileText className="w-3.5 h-3.5" /> NFS-e #{acc.document}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Emissão: {formatDate(acc.due_date)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {summary.hasRetentionDivergence && (
                <Badge
                  className="bg-amber-500/15 text-amber-600 border-amber-500/30 border px-2.5 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1"
                  title={`Retenção destacada na NFS-e: R$ ${toBRLDecimal(
                    summary.highlightedRetentions.total.toFixed(2)
                  )} | Retenção efetiva nas baixas: R$ ${toBRLDecimal(
                    summary.effectiveRetentions.total.toFixed(2)
                  )}`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  Divergência Retenção
                </Badge>
              )}

              <Badge className={`${status.color} border px-3 py-0.5 rounded-full text-[11px] font-semibold`}>
                {status.label}
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <h3 className="font-bold text-foreground text-sm sm:text-base flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              {acc.client_name}
            </h3>
          </div>

          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 font-mono">
            <div>
              Bruto NF:{" "}
              <strong className="text-foreground font-bold">
                R$ {toBRLDecimal(summary.grossTotal.toFixed(2))}
              </strong>
            </div>
            <span className="text-border">|</span>
            <div className="text-emerald-500">
              Recebido (Banco):{" "}
              <strong>R$ {toBRLDecimal(summary.totalPaidBank.toFixed(2))}</strong>
            </div>
            <span className="text-border">|</span>
            <div className="text-orange-500">
              Retenções Efetivas:{" "}
              <strong>R$ {toBRLDecimal(summary.effectiveRetentions.total.toFixed(2))}</strong>
            </div>
            {summary.totalDiscount > 0 && (
              <>
                <span className="text-border">|</span>
                <div className="text-sky-400">
                  Descontos:{" "}
                  <strong>R$ {toBRLDecimal(summary.totalDiscount.toFixed(2))}</strong>
                </div>
              </>
            )}
            <span className="text-border">|</span>
            <div className="text-rose-400">
              Saldo Bruto:{" "}
              <strong>R$ {toBRLDecimal(summary.remainingGross.toFixed(2))}</strong>
            </div>
            {summary.remainingGross > 0 && summary.highlightedRetentions.total > 0 && (
              <>
                <span className="text-border">|</span>
                <div className="text-muted-foreground text-[11px]">
                  Líq. Previsto:{" "}
                  <strong className="text-foreground">
                    R$ {toBRLDecimal(summary.expectedNet.toFixed(2))}
                  </strong>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-row sm:flex-col items-center sm:items-stretch gap-2.5 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
          <Button
            onClick={() => onOpenPayment(acc)}
            disabled={acc.status === "paid"}
            className={
              acc.status === "paid"
                ? "h-10 bg-secondary text-muted-foreground border border-border cursor-not-allowed rounded-xl text-xs sm:text-sm font-semibold flex-1 sm:w-28"
                : "h-10 bg-sidebar-primary hover:bg-cyan-800 text-primary-foreground hover:text-white font-bold rounded-xl text-xs sm:text-sm shadow-md border-none flex-1 sm:w-28"
            }
          >
            {acc.status === "paid" ? (
              <>
                <Lock className="w-4 h-4 mr-1.5" /> Recebido
              </>
            ) : (
              <>
                <DollarSign className="w-4 h-4 mr-1.5 stroke-[3]" /> Receber
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={() => onOpenHistory(acc)}
            className="h-10 bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs sm:text-sm font-semibold flex-1 sm:w-28"
          >
            <History className="w-4 h-4 mr-1.5" />
            Histórico
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

const ReceivableItem = React.memo(ReceivableItemComponent, (prev, next) => {
  return (
    prev.acc === next.acc &&
    prev.status === next.status &&
    prev.isSelected === next.isSelected
  );
});

export default ReceivableItem;
