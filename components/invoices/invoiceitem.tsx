"use client";

import React from "react";
import { Invoice } from "@/src/types/invoice";
import { Professional } from "@/src/types/professional";
import { Company } from "@/src/types/company";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Edit,
  Lock,
  UserCheck,
  Calendar,
  Building2,
  Receipt,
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

function getStatusBadge(invoice: Invoice) {
  if (invoice.status === "cancelada" || invoice.fiscal_status === "cancelled") {
    return {
      label: "Cancelada",
      className: "bg-red-500/15 text-red-500 border-red-500/30",
    };
  }
  if (invoice.fiscal_status === "authorized") {
    return {
      label: "Autorizada",
      className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    };
  }
  if (invoice.fiscal_status === "rejected") {
    return {
      label: "Rejeitada",
      className: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    };
  }
  if (invoice.fiscal_status === "draft") {
    return {
      label: "Rascunho",
      className: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    };
  }
  if (invoice.status === "pendente_de_cancelamento") {
    return {
      label: "Pendente Cancelamento",
      className: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    };
  }
  return {
    label: "Regular",
    className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  };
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
    <Card className="bg-card py-0 border-none hover:shadow-2xl hover:-translate-y-1 transition-all duration-200 rounded-2xl shadow-xl overflow-hidden">
      <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Lado Esquerdo - Informações da NFS-e */}
        <div className="flex-1 min-w-0 space-y-2.5 w-full">
          {/* Barra Superior com Número da Nota, Data e Status */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-300 pb-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground font-mono">
              <div className="w-8 h-8 rounded-full flex items-center justify-center bg-primary hover:bg-cyan-800 hover:cursor-pointer transition-all duration-200">
                <InvoicePrintMulti
                  invoice={invoice}
                  professionals={professionals}
                  company={company}
                />
              </div>
              <span className="inline-flex items-center gap-1 font-bold text-primary bg-secondary px-2.5 py-0.5 rounded border border-border">
                <Receipt className="w-3.5 h-3.5" /> NFS-e #{invoice.invoice_number}
              </span>

              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Emissão:{" "}
                {formatDate(invoice.issue_date)}
              </span>

              {invoice.service_code && (
                <span className="hidden md:inline-flex items-center gap-1 bg-secondary/60 px-2 py-0.5 rounded text-[11px]">
                  Cód: {invoice.service_code}
                </span>
              )}

              {invoice.rps_number && (
                <span className="hidden lg:inline-flex items-center gap-1 bg-secondary/60 px-2 py-0.5 rounded text-[11px]">
                  RPS: {invoice.rps_number}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {retentionSummary?.hasRetentionDivergence && (
                <Badge
                  className="bg-amber-500/15 text-amber-600 border-amber-500/30 border px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1"
                  title={`Divergência de retenção na baixa — Destacada: R$ ${toBRLDecimal(
                    retentionSummary.highlightedRetentions.total.toFixed(2)
                  )} | Efetiva: R$ ${toBRLDecimal(
                    retentionSummary.effectiveRetentions.total.toFixed(2)
                  )}`}
                >
                  <AlertTriangle className="w-3 h-3" /> Div. Retenção
                </Badge>
              )}

              {invoice.locked && (
                <Badge className="bg-rose-500/10 text-rose-400 border-rose-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Bloqueada
                </Badge>
              )}

              <Badge
                className={`${badge.className} border px-2.5 py-0.5 rounded-full text-[11px] font-semibold`}
              >
                {badge.label}
              </Badge>
            </div>
          </div>

          {/* Alerta de Rejeição */}
          {invoice.fiscal_status === "rejected" && invoice.rejection_message && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="font-bold">Rejeitada pela Prefeitura: </span>
                <span className="break-words">{invoice.rejection_message}</span>
              </div>
            </div>
          )}

          {/* Nome do Cliente & Descrição do Serviço */}
          <div className="space-y-1">
            <h3 className="font-bold text-foreground text-sm sm:text-base flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate">
                {invoice.client?.name || "Cliente não informado"}
              </span>
            </h3>

            {(invoice.observations || invoice.service_description) && (
              <p className="text-xs text-muted-foreground line-clamp-1 italic">
                {invoice.observations || invoice.service_description}
              </p>
            )}
          </div>

          {/* Detalhamento Financeiro */}
          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono">
            <div className="flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-primary" />
              <span>
                Profissionais:{" "}
                <strong className="text-foreground font-bold">
                  {invoice.service_items?.length || 0}
                </strong>
              </span>
            </div>
            <span className="text-border">|</span>
            <div>
              Base:{" "}
              <strong className="text-foreground">
                R$ {toBRLDecimal(baseAmount.toFixed(2))}
              </strong>
            </div>
            <span className="text-border">|</span>
            <div className="text-rose-400">
              Retenções:{" "}
              <strong>R$ {toBRLDecimal(totalRetentions.toFixed(2))}</strong>
            </div>
            <span className="text-border">|</span>
            <div className="text-primary font-bold">
              Valor Total:{" "}
              <strong className="text-primary text-sm font-extrabold">
                R${" "}
                {invoice.total_amount != null
                  ? toBRLDecimal(invoice.total_amount.toFixed(2))
                  : "0,00"}
              </strong>
            </div>
          </div>
        </div>

        {/* Lado Direito - Botões de Ação (largura padrão fixa em 2 colunas somente com ícones) */}
        <div className="flex sm:flex-col items-center justify-end sm:justify-center shrink-0 w-full sm:w-[88px] pt-3 sm:pt-0 sm:pl-3 border-t sm:border-t-0 sm:border-l border-border/60">
          <div className="flex sm:grid sm:grid-cols-2 gap-2 justify-end w-full sm:w-[76px]">
            {/* 1ª Linha: DANFSe & XML (ou Emitir/Reenviar para rascunho/rejeitada) */}
            {isDraftOrRejected && onEmit ? (
              <Button
                size="icon"
                disabled={isEmitting}
                onClick={() => onEmit(invoice)}
                className="sm:col-span-2 w-9 sm:w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white border-none rounded-xl"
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
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            ) : invoice.has_nfse_xml ? (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    window.open(`/api/invoice/${invoice.id}/danfse`, "_blank")
                  }
                  className="w-9 h-9 bg-secondary hover:bg-cyan-800 text-primary hover:text-white border-border rounded-xl"
                  title="Abrir DANFSe (PDF)"
                  aria-label="Abrir DANFSe (PDF)"
                >
                  <FileDown className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() =>
                    window.open(`/api/invoice/${invoice.id}/xml`, "_blank")
                  }
                  className="w-9 h-9 bg-secondary hover:bg-cyan-800 text-primary hover:text-white border-border rounded-xl"
                  title="Baixar XML autorizado"
                  aria-label="Baixar XML autorizado"
                >
                  <FileCode2 className="w-4 h-4" />
                </Button>
              </>
            ) : null}

            {/* 2ª Linha: Editar & Cancelar (ou Excluir para rascunho/rejeitada) */}
            {!isCancelled && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => onEdit(invoice)}
                className="w-9 h-9 bg-secondary hover:bg-cyan-800 text-primary hover:text-white border-border rounded-xl"
                title={
                  isAuthorized
                    ? "Editar profissionais / rateio (aba Descrição)"
                    : "Editar nota fiscal"
                }
                aria-label="Editar nota fiscal"
              >
                <Edit className="w-4 h-4" />
              </Button>
            )}

            {isDraftOrRejected && onDelete && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => onDelete(invoice)}
                className="w-9 h-9 bg-secondary hover:bg-destructive hover:text-white text-destructive border-border rounded-xl transition-colors"
                title="Excluir rascunho/nota rejeitada"
                aria-label="Excluir nota fiscal"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}

            {!isDraftOrRejected && !isCancelled && onCancel && (
              <Button
                variant="outline"
                size="icon"
                disabled={hasPaymentsOrInstallments}
                onClick={() => onCancel(invoice)}
                className={
                  hasPaymentsOrInstallments
                    ? "w-9 h-9 bg-secondary text-muted-foreground border-border cursor-not-allowed opacity-50 rounded-xl"
                    : "w-9 h-9 bg-secondary hover:bg-destructive hover:text-white text-destructive border-border rounded-xl transition-colors"
                }
                title={
                  hasPaymentsOrInstallments
                    ? "Esta nota possui baixas/pagamentos no financeiro e não pode ser cancelada"
                    : "Cancelar NFS-e e excluir Contas a Receber/Pagar"
                }
                aria-label="Cancelar NFS-e"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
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
