"use client";

import React from "react";
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { RecentInvoiceItem } from "./types";
import { BillEmptyIllustration } from "./empty-state-illustrations";

interface RecentInvoicesListProps {
  invoices: RecentInvoiceItem[];
  onSelectInvoice: (invoice: RecentInvoiceItem) => void;
}

export const RecentInvoicesList = React.memo(function RecentInvoicesList({
  invoices,
  onSelectInvoice,
}: RecentInvoicesListProps) {
  return (
    <Frame>
      <FrameHeader className="!flex-row items-center justify-between gap-3 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="size-4 text-primary shrink-0" />
          <div className="min-w-0">
            <FrameTitle>Últimas Notas Emitidas</FrameTitle>
            <FrameDescription className="truncate">
              Toque em uma nota para ver produção e líquido recebido
            </FrameDescription>
          </div>
        </div>
        <StatusBadge tone="slate" className="tabular-nums shrink-0">
          {invoices.length}
        </StatusBadge>
      </FrameHeader>

      <FramePanel className="overflow-hidden">
        {invoices.length === 0 ? (
          <EmptyState
            className="py-10"
            illustration={<BillEmptyIllustration className="w-28 h-28" />}
            title="Nenhuma nota emitida"
            description="Quando uma NFS-e for emitida com sua participação, ela aparecerá aqui."
          />
        ) : (
          <LinearList>
            {invoices.map((inv, idx) => (
              <LinearRow
                key={inv.id}
                interactive
                onClick={() => onSelectInvoice(inv)}
                style={
                  {
                    "--stagger-index": Math.min(idx, 10),
                  } as React.CSSProperties
                }
                className="t-row-press t-stagger-in !flex-row items-center justify-between gap-3 py-3.5 cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {inv.clientName}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-foreground/90">
                      NFS-e #{inv.invoiceNumber}
                    </span>
                    <span>·</span>
                    <span>{formatDate(inv.issueDate)}</span>
                  </div>
                </div>

                {/* Ícone de status em posição fixa à direita + seta com micro-interação */}
                <div className="flex items-center gap-2 shrink-0">
                  {inv.payoutStatus === "paid" ? (
                    <span
                      className="size-7 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center"
                      title="Repasse recebido"
                      aria-label="Repasse recebido"
                    >
                      <CheckCircle2 className="size-4" />
                    </span>
                  ) : inv.payoutStatus === "partially_paid" ? (
                    <span
                      className="size-7 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center"
                      title="Repasse parcial"
                      aria-label="Repasse parcial"
                    >
                      <Clock className="size-4" />
                    </span>
                  ) : (
                    <span
                      className="size-7 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center"
                      title="Aguardando repasse"
                      aria-label="Aguardando repasse"
                    >
                      <Clock className="size-4" />
                    </span>
                  )}
                  <ChevronRight className="t-chevron size-4 text-muted-foreground shrink-0" />
                </div>
              </LinearRow>
            ))}
          </LinearList>
        )}
      </FramePanel>
    </Frame>
  );
});
