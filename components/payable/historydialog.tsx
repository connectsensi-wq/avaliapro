"use client";

import React, { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Frame,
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
  AccountsPayable,
  PaymentPayableInstallment,
} from "@/src/types/payment";
import { Button } from "@/components/ui/button";
import { Trash2, History, Calendar, Banknote } from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";

interface HistoryDialogProps {
  payable: AccountsPayable;
  installments: PaymentPayableInstallment[];
  onCancel: () => void;
  onDelete?: (id: string) => Promise<void> | void;
  role: string;
}

export function HistoryDialog({
  payable,
  installments,
  onCancel,
  onDelete,
  role,
}: HistoryDialogProps) {
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const handleDelete = async (installmentId: string) => {
    if (isDeleting) return;
    const confirmed = confirm("Tem certeza que deseja excluir esta parcela?");
    if (!confirmed) return;

    setIsDeleting(installmentId);
    try {
      if (onDelete) await onDelete(installmentId);
      onCancel();
    } catch (err) {
      console.error("Erro ao excluir parcela:", err);
      alert("Ocorreu um erro ao excluir a parcela. Tente novamente.");
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <Sheet
      open={true}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl p-0 flex flex-col bg-background border-l border-border"
      >
        <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
          <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
            <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
              <History className="size-3.5" />
            </div>
            Histórico — NFS-e #{payable.document}
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground tabular-nums">
            {payable.professional_name} · Bruto:{" "}
            <strong className="text-foreground">
              R$ {toBRLDecimal((payable.gross_amount || 0).toFixed(2))}
            </strong>{" "}
            · Repasse:{" "}
            <strong className="text-primary">
              R$ {toBRLDecimal(payable.amount.toFixed(2))}
            </strong>
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <Frame>
            <FrameHeader className="py-2.5">
              <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
                Parcelas Registradas ({installments.length})
              </FrameTitle>
            </FrameHeader>
            <FramePanel className="overflow-hidden">
              {installments.length > 0 ? (
                <LinearList>
                  {installments.map((inst) => (
                    <LinearRow
                      key={inst.id}
                      interactive={false}
                      className="items-start py-3.5"
                    >
                      <div className="space-y-1.5 text-xs text-muted-foreground flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-foreground font-semibold tabular-nums">
                          <Calendar className="size-3.5 text-primary" />
                          <span>Baixado em {formatDate(inst.payment_date)}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 tabular-nums">
                          <span className="text-sm font-semibold text-primary">
                            R$ {toBRLDecimal(inst.amount_paid.toFixed(2))}
                          </span>
                          {Number(inst.discount) > 0 && (
                            <StatusBadge tone="amber">
                              Desconto: R${" "}
                              {toBRLDecimal(inst.discount?.toFixed(2))}
                            </StatusBadge>
                          )}
                        </div>

                        {inst.observations && (
                          <p className="text-muted-foreground text-[11px] bg-muted/50 px-2.5 py-1.5 rounded-lg border border-border">
                            <strong className="text-foreground">Obs:</strong>{" "}
                            {inst.observations}
                          </p>
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(inst.id)}
                        disabled={isDeleting === inst.id || role !== "admin"}
                        className="h-8 px-2.5 rounded-lg text-xs text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                      >
                        {isDeleting === inst.id ? (
                          "Excluindo..."
                        ) : (
                          <>
                            <Trash2 className="size-3.5 mr-1" />
                            Excluir
                          </>
                        )}
                      </Button>
                    </LinearRow>
                  ))}
                </LinearList>
              ) : (
                <EmptyState
                  className="py-10"
                  icon={<Banknote className="size-5" />}
                  title="Nenhum pagamento registrado"
                  description="Este repasse ainda não possui baixas registradas."
                />
              )}
            </FramePanel>
          </Frame>
        </div>

        <div className="px-6 py-4 border-t border-border bg-muted/40 flex justify-end shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCancel}
            className="h-9 px-4 rounded-lg text-xs font-medium"
          >
            Fechar
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
