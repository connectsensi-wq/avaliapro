"use client";

import React from "react";
import { Invoice } from "@/src/types/invoice";
import { Professional } from "@/src/types/professional";
import { Company } from "@/src/types/company";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearRow } from "@/components/coss/linear-list";
import {
  Edit,
  Lock,
  UserCheck,
  Calendar,
  Trash2,
  Send,
  XCircle,
  FileDown,
  FileCode2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";
import { getReceivableSummary } from "@/lib/receivable-utils";
import InvoicePrintMulti from "./invoiceprint";

type BadgeTone = "emerald" | "amber" | "rose" | "sky" | "slate";

interface InvoiceItemProps {
  invoice: Invoice;
  professionals: Professional[];
  company: Company | null;
  isEmitting?: boolean;
  onEdit: (invoice: Invoice) => void;
  onEmit?: (invoice: Invoice) => void;
  onCancel?: (invoice: Invoice) => void;
  onDelete?: (invoice: Invoice) => void;
}

function getStatusBadge(invoice: Invoice): { label: string; tone: BadgeTone } {
  if (invoice.status === "cancelada" || invoice.fiscal_status === "cancelled") {
    return { label: "Cancelada", tone: "rose" };
  }
  if (invoice.fiscal_status === "authorized") {
    return { label: "Autorizada", tone: "emerald" };
  }
  if (invoice.fiscal_status === "rejected") {
    return { label: "Rejeitada", tone: "amber" };
  }
  if (invoice.fiscal_status === "draft") {
    return { label: "Rascunho", tone: "slate" };
  }
  if (invoice.status === "pendente_de_cancelamento") {
    return { label: "Pend. Cancelamento", tone: "amber" };
  }
  return { label: "Regular", tone: "emerald" };
}

function InvoiceItemComponent({
  invoice,
  professionals,
  company,
  isEmitting = false,
  onEdit,
  onEmit,
  onCancel,
  onDelete,
}: InvoiceItemProps) {
  const totalRetentions = invoice.total_retentions || 0;
  const baseAmount = invoice.base_amount || invoice.total_amount || 0;

  const isDraftOrRejected =
    invoice.fiscal_status === "draft" || invoice.fiscal_status === "rejected";
  const isCancelled =
    invoice.status === "cancelada" || invoice.fiscal_status === "cancelled";
  const isAuthorized = invoice.fiscal_status === "authorized";

  const hasPaymentsOrInstallments = Boolean(
    invoice.locked ||
      (invoice.accounts_receivable?.installments &&
        invoice.accounts_receivable.installments.length > 0) ||
      invoice.accounts_receivable?.status === "paid" ||
      invoice.accounts_receivable?.status === "partially_paid" ||
      invoice.accounts_payable?.some(
        (p) =>
          (p.installments && p.installments.length > 0) ||
          p.status === "paid" ||
          p.status === "partially_paid"
      )
  );

  const badge = getStatusBadge(invoice);
  const retentionSummary = invoice.accounts_receivable
    ? getReceivableSummary({
        amount: invoice.accounts_receivable.amount ?? invoice.total_amount ?? 0,
        status: invoice.accounts_receivable.status,
        invoice,
        installments: invoice.accounts_receivable.installments,
      })
    : null;

  return (
    <LinearRow interactive={false} className="items-start sm:items-center">
      {/* Lado Esquerdo - Informações da NFS-e */}
      <div className="flex items-start gap-3 min-w-0 flex-1 w-full">
        {/* Botão de Impressão Multi-Profissional */}
        <div
          className="size-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 mt-0.5 hover:bg-primary/90 transition-colors cursor-pointer"
          title="Imprimir recibo de rateio"
        >
          <InvoicePrintMulti
            invoice={invoice}
            professionals={professionals}
            company={company}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Linha 1: Número + Cliente + Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="slate" className="tabular-nums">
              NFS-e #{invoice.invoice_number}
            </StatusBadge>
            <span
              className="text-sm font-semibold text-foreground truncate"
              title={invoice.client?.name || "Cliente não informado"}
            >
              {invoice.client?.name || "Cliente não informado"}
            </span>
            <StatusBadge tone={badge.tone} dot>
              {badge.label}
            </StatusBadge>
            {invoice.locked && (
              <StatusBadge tone="rose">
                <Lock className="size-3 mr-1" />
                Bloqueada
              </StatusBadge>
            )}
            {retentionSummary?.hasRetentionDivergence && (
              <StatusBadge
                tone="amber"
                title={`Divergência de retenção na baixa — Destacada: R$ ${toBRLDecimal(
                  retentionSummary.highlightedRetentions.total.toFixed(2)
                )} | Efetiva: R$ ${toBRLDecimal(
                  retentionSummary.effectiveRetentions.total.toFixed(2)
                )}`}
              >
                <AlertTriangle className="size-3 mr-1" />
                Div. Retenção
              </StatusBadge>
            )}
          </div>

          {/* Alerta de Rejeição */}
          {invoice.fiscal_status === "rejected" &&
            invoice.rejection_message && (
              <div className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs">
                <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                <span className="break-words">
                  <strong>Rejeitada:</strong> {invoice.rejection_message}
                </span>
              </div>
            )}

          {/* Linha 2: Data, Serviço, Profissionais e Valores */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3 text-muted-foreground" />
              {formatDate(invoice.issue_date)}
            </span>
            {invoice.service_code && (
              <span>
                Serv: <strong className="text-foreground/90">{invoice.service_code}</strong>
              </span>
            )}
            {invoice.rps_number && (
              <span className="hidden lg:inline">
                RPS: <strong className="text-foreground/90">{invoice.rps_number}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <UserCheck className="size-3 text-primary" />
              <strong className="text-foreground/90">
                {invoice.service_items?.length || 0}
              </strong>{" "}
              prof.
            </span>
            <span>
              Base:{" "}
              <strong className="text-foreground/90">
                R$ {toBRLDecimal(baseAmount.toFixed(2))}
              </strong>
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              Retenções:{" "}
              <strong>R$ {toBRLDecimal(totalRetentions.toFixed(2))}</strong>
            </span>
            <span className="text-primary font-semibold">
              Total: R${" "}
              {invoice.total_amount != null
                ? toBRLDecimal(invoice.total_amount.toFixed(2))
                : "0,00"}
            </span>
          </div>
        </div>
      </div>

      {/* Lado Direito - Botões de Ação (grade fixa 2 colunas somente ícones) */}
      <div className="flex sm:flex-col items-center justify-end sm:justify-center shrink-0 w-full sm:w-[82px] pt-2 sm:pt-0 sm:pl-3 border-t sm:border-t-0 sm:border-l border-border">
        <div className="flex sm:grid sm:grid-cols-2 gap-1.5 justify-end w-full sm:w-[70px]">
          {/* 1ª Linha: Emitir/Reenviar (rascunho/rejeitada) ou DANFSe & XML */}
          {isDraftOrRejected && onEmit ? (
            <Button
              type="button"
              size="icon"
              disabled={isEmitting}
              onClick={() => onEmit(invoice)}
              className="sm:col-span-2 w-8 sm:w-full h-8 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg"
              title={
                invoice.fiscal_status === "rejected"
                  ? "Reenviar NFS-e à Prefeitura"
                  : "Emitir NFS-e na Prefeitura"
              }
              aria-label={
                invoice.fiscal_status === "rejected"
                  ? "Reenviar NFS-e"
                  : "Emitir NFS-e"
              }
            >
              {isEmitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
            </Button>
          ) : invoice.has_nfse_xml ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() =>
                  window.open(`/api/invoice/${invoice.id}/danfse`, "_blank")
                }
                className="w-8 h-8 rounded-lg border-border bg-background hover:bg-muted text-primary"
                title="Abrir DANFSe (PDF)"
                aria-label="Abrir DANFSe (PDF)"
              >
                <FileDown className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() =>
                  window.open(`/api/invoice/${invoice.id}/xml`, "_blank")
                }
                className="w-8 h-8 rounded-lg border-border bg-background hover:bg-muted text-primary"
                title="Baixar XML autorizado"
                aria-label="Baixar XML autorizado"
              >
                <FileCode2 className="size-3.5" />
              </Button>
            </>
          ) : null}

          {/* 2ª Linha: Editar & Excluir/Cancelar */}
          {!isCancelled && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => onEdit(invoice)}
              className="w-8 h-8 rounded-lg border-border bg-background hover:bg-muted text-foreground"
              title={
                isAuthorized
                  ? "Editar profissionais / rateio (aba Descrição)"
                  : "Editar nota fiscal"
              }
              aria-label="Editar nota fiscal"
            >
              <Edit className="size-3.5 text-primary" />
            </Button>
          )}

          {isDraftOrRejected && onDelete && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => onDelete(invoice)}
              className="w-8 h-8 rounded-lg border-border bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 text-destructive"
              title="Excluir rascunho/nota rejeitada"
              aria-label="Excluir nota fiscal"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}

          {!isDraftOrRejected && !isCancelled && onCancel && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={hasPaymentsOrInstallments}
              onClick={() => onCancel(invoice)}
              className={
                hasPaymentsOrInstallments
                  ? "w-8 h-8 rounded-lg border-border bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                  : "w-8 h-8 rounded-lg border-border bg-background hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 text-destructive"
              }
              title={
                hasPaymentsOrInstallments
                  ? "Esta nota possui baixas/pagamentos no financeiro e não pode ser cancelada"
                  : "Cancelar NFS-e e excluir Contas a Receber/Pagar"
              }
              aria-label="Cancelar NFS-e"
            >
              <XCircle className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </LinearRow>
  );
}

const InvoiceItem = React.memo(InvoiceItemComponent, (prev, next) => {
  return (
    prev.invoice.id === next.invoice.id &&
    prev.invoice.status === next.invoice.status &&
    prev.invoice.fiscal_status === next.invoice.fiscal_status &&
    prev.invoice.rejection_message === next.invoice.rejection_message &&
    prev.invoice.has_nfse_xml === next.invoice.has_nfse_xml &&
    prev.invoice.total_amount === next.invoice.total_amount &&
    prev.invoice.issue_date === next.invoice.issue_date &&
    prev.invoice.locked === next.invoice.locked &&
    prev.invoice.invoice_number === next.invoice.invoice_number &&
    prev.invoice.client?.name === next.invoice.client?.name &&
    prev.isEmitting === next.isEmitting &&
    prev.professionals === next.professionals &&
    prev.company === next.company &&
    prev.onDelete === next.onDelete &&
    prev.onCancel === next.onCancel &&
    prev.onEmit === next.onEmit &&
    prev.invoice.accounts_receivable === next.invoice.accounts_receivable &&
    prev.invoice.accounts_payable === next.invoice.accounts_payable &&
    prev.invoice.service_items === next.invoice.service_items
  );
});

export default InvoiceItem;
