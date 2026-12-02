"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Frame, FramePanel } from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import { Calendar, CheckCircle2, Clock } from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import { RecentInvoiceItem } from "./types";

interface InvoiceDetailModalProps {
  invoice: RecentInvoiceItem | null;
  onClose: () => void;
}

export function InvoiceDetailModal({
  invoice,
  onClose,
}: InvoiceDetailModalProps) {
  return (
    <Dialog
      open={!!invoice}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] max-w-sm bg-card border-border text-foreground rounded-2xl p-6">
        {invoice && (
          <div className="space-y-5">
            <DialogHeader className="text-center sm:text-center space-y-1.5">
              <div className="mx-auto">
                <StatusBadge tone="slate" className="tabular-nums">
                  NFS-e #{invoice.invoiceNumber}
                </StatusBadge>
              </div>
              <DialogTitle className="text-base font-semibold text-foreground text-center leading-snug pt-1">
                {invoice.clientName}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground text-center tabular-nums flex items-center justify-center gap-1.5">
                <Calendar className="size-3.5" />
                Emissão: {formatDate(invoice.issueDate)}
              </DialogDescription>
            </DialogHeader>

            <Frame>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  <LinearRow
                    interactive={false}
                    className="!flex-row items-center justify-between py-3"
                  >
                    <span className="text-xs text-muted-foreground">
                      Sua Produção na Nota
                    </span>
                    <strong className="text-sm font-semibold text-foreground tabular-nums">
                      R$ {toBRLDecimal(invoice.productionValue.toFixed(2))}
                    </strong>
                  </LinearRow>

                  {invoice.adminFeePercentage > 0 && (
                    <LinearRow
                      interactive={false}
                      className="!flex-row items-center justify-between py-2.5"
                    >
                      <span className="text-xs text-muted-foreground">
                        Taxa Admin ({invoice.adminFeePercentage}%)
                      </span>
                      <span className="text-xs font-medium text-muted-foreground tabular-nums">
                        - R$ {toBRLDecimal(invoice.adminFeeAmount.toFixed(2))}
                      </span>
                    </LinearRow>
                  )}

                  <LinearRow
                    interactive={false}
                    className="!flex-row items-center justify-between py-3.5 bg-muted/40"
                  >
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-foreground block">
                        Valor Líquido Recebido
                      </span>
                      {invoice.lastPaymentDate ? (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          Pago em {formatDate(invoice.lastPaymentDate)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          Previsto: R${" "}
                          {toBRLDecimal(invoice.netPayableAmount.toFixed(2))}
                        </span>
                      )}
                    </div>
                    <strong className="text-base font-semibold text-primary tabular-nums">
                      R$ {toBRLDecimal(invoice.netReceivedAmount.toFixed(2))}
                    </strong>
                  </LinearRow>
                </LinearList>
              </FramePanel>
            </Frame>

            <div className="flex items-center justify-center">
              {invoice.payoutStatus === "paid" ? (
                <StatusBadge tone="emerald" className="t-badge-pop">
                  <CheckCircle2 className="size-3 mr-1" />
                  Repasse concluído
                </StatusBadge>
              ) : invoice.payoutStatus === "partially_paid" ? (
                <StatusBadge tone="sky" className="t-badge-pop">
                  <Clock className="size-3 mr-1" />
                  Repasse parcial registrado
                </StatusBadge>
              ) : (
                <StatusBadge tone="amber" className="t-badge-pop">
                  <Clock className="size-3 mr-1" />
                  Aguardando repasse
                </StatusBadge>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="w-full h-9 rounded-xl text-xs font-medium"
            >
              Fechar
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
