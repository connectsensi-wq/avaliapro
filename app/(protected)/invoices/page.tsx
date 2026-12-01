"use client";

import InvoiceDetails from "@/components/invoices/invoicedetails";
import InvoiceFilters from "@/components/invoices/invoicefilters";
import InvoiceForm from "@/components/invoices/invoiceform";
import InvoiceItem from "@/components/invoices/invoiceitem";
import XmlImportModal from "@/components/invoices/xmlimportmodal";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/utils";
import { Client } from "@/src/types/client";
import { Company } from "@/src/types/company";
import { Service } from "@/src/types/entities";
import { Invoice } from "@/src/types/invoice";
import { Professional } from "@/src/types/professional";
import { AlertTriangle, ArrowDownFromLine, FileCode2, FileText, Loader2, Plus, ReceiptText, XCircle } from "lucide-react";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showXmlImport, setShowXmlImport] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [emittingInvoiceId, setEmittingInvoiceId] = useState<string | null>(null);
  const [cancellingInvoice, setCancellingInvoice] = useState<Invoice | null>(null);
  const [cancelReasonCode, setCancelReasonCode] = useState<string>("1");
  const [cancelReasonText, setCancelReasonText] = useState<string>("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [busyOverlay, setBusyOverlay] = useState<{
    active: boolean;
    title: string;
    subtitle?: string;
  }>({ active: false, title: "" });
  const isBlocking = busyOverlay.active || Boolean(emittingInvoiceId) || isCancelling;

  useEffect(() => {
    if (!isBlocking) return;
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEscape, { capture: true });
    return () => {
      window.removeEventListener("keydown", blockEscape, { capture: true });
    };
  }, [isBlocking]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [activeFilters, setActiveFilters] = useState<any>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const memoProfessionals = useMemo(() => professionals, [professionals]);
  const memoCompany = useMemo(() => company, [company]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");

      if (companyId) {
        setSelectedCompanyId(companyId);

        const [professionalsData, servicesData, companyData, invoicesData, clientsData] =
          await Promise.all([
            fetch(`/api/invoice/professionals?companyId=${companyId}`).then((res) => res.json()),
            fetch(`/api/services`).then((res) => res.json()),
            fetch(`/api/companies`).then((res) => res.json()),
            fetch(`/api/invoice?companyId=${companyId}`).then((res) => res.json()),
            fetch(`/api/invoice/clients?companyId=${companyId}`).then((res) => res.json()),
          ]);

        const companyFiltered = (companyData as Company[]).find((c) => c.id === companyId);

        const parseInvoiceNumber = (num?: string | null): bigint | null => {
          const clean = (num || "").trim();
          if (/^\d+$/.test(clean)) {
            return BigInt(clean);
          }
          return null;
        };

        const sortedInvoices = [...(invoicesData as Invoice[])].sort((a, b) => {
          const na = parseInvoiceNumber(a.invoice_number);
          const nb = parseInvoiceNumber(b.invoice_number);

          if (na !== null && nb !== null) {
            if (nb !== na) return nb > na ? 1 : -1;
          } else if (na === null && nb !== null) {
            // Mantém rascunhos (sem número oficial ainda) no topo para fácil acesso
            return -1;
          } else if (na !== null && nb === null) {
            return 1;
          }

          return new Date(b.issue_date).getTime() - new Date(a.issue_date).getTime();
        });

        setInvoices(sortedInvoices);
        setClients(clientsData as Client[]);
        setProfessionals(professionalsData as Professional[]);
        setServices(servicesData as Service[]);
        setCompany(companyFiltered as Company);
      } else {
        setInvoices([]);
        setClients([]);
        setProfessionals([]);
        setServices([]);
      }
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const applyFilter = useCallback((data: Invoice[], filters: any) => {
    let filtered = [...data];

    const toDateKey = (dateString: string) => {
      if (!dateString) return "";
      // Se já estiver no formato YYYY-MM-DD (input type="date"), usa direto sem deslocamento de fuso
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return dateString;
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return "";
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, "0");
      const day = String(d.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    if (filters.invoice_number) {
      filtered = filtered.filter((invoice) =>
        invoice.invoice_number?.toLowerCase().includes(filters.invoice_number.toLowerCase())
      );
    }

    if (filters.client_name) {
      filtered = filtered.filter((invoice) =>
        invoice?.client?.name.toLowerCase().includes(filters.client_name.toLowerCase())
      );
    }

    if (filters.start_date) {
      const start = toDateKey(filters.start_date);
      filtered = filtered.filter((invoice) => toDateKey(invoice.issue_date) >= start);
    }

    if (filters.end_date) {
      const end = toDateKey(filters.end_date);
      filtered = filtered.filter((invoice) => toDateKey(invoice.issue_date) <= end);
    }

    if (filters.status && filters.status !== "all") {
      filtered = filtered.filter((invoice) => invoice.status === filters.status);
    }

    if (filters.total_amount) {
      filtered = filtered.filter((invoice) => invoice.total_amount === filters.total_amount);
    }

    return filtered;
  }, []);

  const filteredInvoices = useMemo(() => {
    if (!activeFilters) return invoices;
    return applyFilter(invoices, activeFilters);
  }, [invoices, activeFilters, applyFilter]);

  const handleFilter = useCallback(
    (filters: any) => {
      setActiveFilters(filters);
    },
    [setActiveFilters]
  );

  const handleSave = async (invoiceData: Partial<Invoice>) => {
    try {
      const dataToSave = {
        ...invoiceData,
        companyId: selectedCompanyId,
      };

      const res = editingInvoice
        ? await fetch(`/api/invoice/${editingInvoice.id}`, {
            method: "PUT",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          })
        : await fetch(`/api/invoice`, {
            method: "POST",
            body: JSON.stringify(dataToSave),
            headers: { "Content-Type": "application/json" },
          });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || "Erro ao salvar nota fiscal");
      }

      await loadData();

      const fiscalResult = payload?.fiscal_result;
      if (fiscalResult) {
        if (fiscalResult.fiscalStatus === "authorized") {
          toast.success(
            `NFS-e #${fiscalResult.nfseNumber} autorizada pela Prefeitura! Contas a Receber e Pagar geradas.`
          );
        } else if (fiscalResult.fiscalStatus === "rejected") {
          toast.error(
            `Nota salva como REJEITADA (sem gerar AR/AP): ${fiscalResult.rejectionMessage || "Verifique os dados e clique em Reenviar."}`,
            { duration: 9000 }
          );
        } else if (fiscalResult.fiscalStatus === "draft") {
          toast.success("Rascunho salvo com sucesso (sem gerar AR/AP).");
        }
      } else {
        toast.success(
          `Nota Fiscal de serviço ${editingInvoice ? "atualizada" : "salva"} com sucesso!`
        );
      }

      setShowForm(false);
      setEditingInvoice(null);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || "Erro ao salvar nota fiscal.");
    }
  };

  const handleEmitInvoice = useCallback(
    async (invoice: Invoice) => {
      setEmittingInvoiceId(invoice.id);
      setBusyOverlay({
        active: true,
        title: "Transmitindo NFS-e à Prefeitura...",
        subtitle:
          "Aguarde a autorização. Não feche ou recarregue esta página para evitar duplicidades.",
      });
      try {
        const res = await fetch(`/api/invoice/${invoice.id}/emit`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Erro ao transmitir NFS-e à Prefeitura.");
        }

        await loadData();

        if (data.fiscalStatus === "authorized") {
          toast.success(
            `NFS-e #${data.nfseNumber} autorizada pela Prefeitura! Contas a Receber e Pagar geradas.`
          );
        } else {
          toast.error(
            `Rejeitada pela Prefeitura: ${data.rejectionMessage || "Verifique os dados e tente novamente."}`,
            { duration: 9000 }
          );
        }
      } catch (err: any) {
        console.error(err);
        toast.error(err?.message || "Erro ao emitir NFS-e.");
      } finally {
        setEmittingInvoiceId(null);
        setBusyOverlay({ active: false, title: "" });
      }
    },
    [loadData]
  );

  const handleOpenCancelModal = useCallback((invoice: Invoice) => {
    setCancellingInvoice(invoice);
    setCancelReasonCode("1");
    setCancelReasonText("");
  }, []);

  const handleConfirmCancel = async () => {
    if (!cancellingInvoice) return;
    if (cancelReasonText.trim().length < 5) {
      toast.error("Informe uma justificativa de cancelamento (mínimo 5 caracteres).");
      return;
    }

    setIsCancelling(true);
    try {
      const res = await fetch(`/api/invoice/${cancellingInvoice.id}/cancel-nfse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCode: cancelReasonCode,
          reasonText: cancelReasonText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Erro ao cancelar NFS-e.");
      }

      toast.success(data.message || "NFS-e cancelada com sucesso!");
      setCancellingInvoice(null);
      setCancelReasonText("");
      await loadData();
    } catch (err: any) {
      console.error("Erro ao cancelar NFS-e:", err);
      toast.error(err?.message || "Erro ao cancelar NFS-e.");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleView = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/invoice/${id}`);
      if (!res.ok) throw new Error("Erro ao buscar invoice");
      const data: Invoice = await res.json();
      setSelectedInvoice(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const handleNew = () => {
    setEditingInvoice(null);
    setShowForm(true);
  };

  if (!selectedCompanyId && !isLoading) {
    return (
      <div className="p-8">
        <Alert className="bg-card border-border text-foreground rounded-2xl">
          <AlertDescription className="text-xs font-semibold text-muted-foreground">
            Por favor, selecione uma empresa no menu lateral para gerenciar as notas fiscais.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const handleEdit = useCallback((invoice: Invoice) => {
    setEditingInvoice(invoice);
    setShowForm(true);
  }, []);

  const handleDeleteInvoice = async () => {
    if (!deletingInvoice) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/invoice/${deletingInvoice.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir nota fiscal");

      toast.success("Nota fiscal e suas dependências excluídas com sucesso!");
      setInvoices((prev) => prev.filter((inv) => inv.id !== deletingInvoice.id));
      setDeletingInvoice(null);
      await loadData();
    } catch (err: any) {
      console.error("Erro ao excluir nota fiscal:", err);
      toast.error(err.message || "Erro ao excluir nota fiscal.");
    } finally {
      setIsDeleting(false);
    }
  };

  const exportToCSV = () => {
    if (!filteredInvoices.length) {
      toast.error("Nenhuma nota fiscal para exportar");
      return;
    }

    const headers = [
      "Número da NFS-e",
      "Cliente",
      "Data de Emissão",
      "Valor Total (R$)",
      "Status",
      "Iss",
      "Iss Retido?",
      "Pis Retido",
      "Cofins Retido",
      "Irpj Retido",
      "Csll Retido",
      "Inss Retido",
      "Outras Retenções",
      "Número Nfs-e Substituída",
      "Provém de um RPS",
      "Data do RPS",
      "Número do RPS",
      "Natureza da Operação",
      "Cód. Serviço",
      "Local do Serviço",
    ];

    const rows = filteredInvoices.map((inv) => [
      inv.invoice_number || "",
      inv.client?.name || "",
      formatDate(inv.issue_date),
      inv.total_amount?.toFixed(2)?.replace(".", ",") || "0,00",
      inv.status || "",
      inv.iss_amount.toFixed(2)?.replace(".", ",") || "0,00",
      inv.tax_retained || "",
      inv.retentions?.pis_pasep.toFixed(2)?.replace(".", ",") || "0,00",
      inv.retentions?.cofins.toFixed(2)?.replace(".", ",") || "0,00",
      inv.retentions?.irpj.toFixed(2)?.replace(".", ",") || "0,00",
      inv.retentions?.csll.toFixed(2)?.replace(".", ",") || "0,00",
      inv.retentions?.inss.toFixed(2)?.replace(".", ",") || "0,00",
      inv.retentions?.other_retentions.toFixed(2)?.replace(".", ",") || "0,00",
      inv.substitute_number || "",
      inv.from_rps || "",
      inv.rps_date || "",
      inv.rps_number || "",
      inv.operation_nature,
      inv.service_code,
      inv.service_location,
    ]);

    const csvContent = [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "notas_fiscais.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10 font-sans text-foreground">
      {/* Executive Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[var(--banner-from)] via-[var(--banner-via)] to-[var(--banner-to)] border border-[var(--banner-border)] px-6 py-5 rounded-2xl shadow-md">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sidebar-primary/10 border border-sidebar-primary/20 text-sidebar-primary text-[11px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-sidebar-primary animate-pulse" />
              Faturamento & NFS-e Hospitalar
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-sidebar-primary" />
              Notas Fiscais de Serviço (NFS-e)
            </h1>
            <p className="text-muted-foreground text-xs md:text-sm">
              Gerencie a emissão, retenções tributárias e acompanhamento de NFS-e da empresa
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() => setShowXmlImport(true)}
              disabled={!selectedCompanyId}
              className="bg-emerald-700/90 hover:bg-emerald-700 text-white hover:scale-105 transition-all duration-200 border-border rounded-xl text-xs font-semibold"
            >
              <FileCode2 className="w-4 h-4 mr-2" />
              Importar XML
            </Button>
            <Button
              onClick={exportToCSV}
              className="bg-cyan-800/80 hover:bg-cyan-800 text-white hover:scale-105 transition-all duration-200 border-border rounded-xl text-xs font-semibold"
            >
              <ArrowDownFromLine className="w-4 h-4 mr-2" />
              Exportar CSV
            </Button>
            <Button
              onClick={handleNew}
              disabled={!selectedCompanyId}
              className="bg-sidebar-primary hover:bg-sidebar-primary/90 text-primary-foreground font-bold px-5 py-2.5 rounded-xl shadow-md transition-all duration-200 hover:scale-105 border-none text-xs"
            >
              <Plus className="w-4 h-4 mr-2 stroke-[3]" />
              Emitir NFS-e
            </Button>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <InvoiceFilters onFilter={handleFilter} />

      {/* Cabeçalho da Lista & Contador */}
      <div className="flex items-center justify-between px-1 pt-1">
        <h2 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" /> Histórico de Notas Fiscais
        </h2>
        <span className="text-xs font-semibold text-muted-foreground bg-secondary border border-border px-3 py-1.5 rounded-xl font-mono flex justify-end">
          Exibindo: <strong className="text-primary font-bold">{filteredInvoices.length}</strong> nota(s)
        </span>
      </div>

      {/* Lista de Cards Individualizados de Notas Fiscais */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground text-xs font-medium bg-card border border-none shadow-xl rounded-2xl">
            <div className="animate-pulse flex flex-col items-center justify-center gap-2 text-sm font-semibold">
              <ReceiptText className="w-15 h-15 text-primary" />
              Carregando os movimentos de NFS-e...
            </div>
          </div>
        ) : filteredInvoices.length > 0 ? (
          filteredInvoices.map((invoice) => (
            <InvoiceItem
              key={invoice.id}
              invoice={invoice}
              professionals={memoProfessionals}
              company={memoCompany}
              isEmitting={emittingInvoiceId === invoice.id}
              onEdit={handleEdit}
              onEmit={handleEmitInvoice}
              onCancel={handleOpenCancelModal}
              onDelete={setDeletingInvoice}
            />
          ))
        ) : (
          <div className="p-12 text-center text-muted-foreground bg-card border border-border rounded-2xl p-6">
            <FileText className="h-12 w-12 text-primary opacity-70 mx-auto mb-3" />
            <h3 className="text-base font-bold text-foreground">Nenhuma nota fiscal encontrada</h3>
            <p className="text-xs text-muted-foreground mt-1">Ajuste os filtros ou emita uma nova nota fiscal.</p>
          </div>
        )}
      </div>

      {/* Modal de Importação de XML */}
      <XmlImportModal
        open={showXmlImport}
        onOpenChange={setShowXmlImport}
        companyId={selectedCompanyId}
        companyName={company?.name || company?.fantasy_name || undefined}
        onImported={loadData}
      />

      {/* Form Dialog */}
      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (isBlocking) return;
          if (!open) {
            setShowForm(false);
            setEditingInvoice(null);
          }
        }}
      >
        <DialogContent
          onEscapeKeyDown={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          className="sm:max-w-6xl max-h-[90vh] flex flex-col bg-card border-none text-foreground shadow-2xl rounded-2xl overflow-hidden p-5 sm:p-6"
        >
          <DialogHeader className="border-b border-border pb-3 shrink-0">
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              {editingInvoice ? "Editar Nota Fiscal" : "Nova Nota Fiscal"}
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto pr-1 flex-1 custom-scrollbar">
            <InvoiceForm
              invoice={editingInvoice}
              clients={clients}
              professionals={professionals}
              services={services}
              onSave={handleSave}
              onBusyChange={setBusyOverlay}
              onCancel={() => {
                if (isBlocking) return;
                setShowForm(false);
                setEditingInvoice(null);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog open={!!selectedInvoice} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col bg-card border-none shadow-xl text-foreground shadow-2xl rounded-2xl overflow-hidden p-5 sm:p-6">
          <DialogHeader className="border-b border-border pb-3 shrink-0">
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Detalhes da Nota Fiscal
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto pr-1 flex-1 custom-scrollbar">
            {selectedInvoice && (
              <InvoiceDetails
                invoice={selectedInvoice}
                clients={clients}
                professionals={professionals}
                services={services}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert */}
      <AlertDialog
        open={!!deletingInvoice}
        onOpenChange={(open) => {
          if (!open) setDeletingInvoice(null);
        }}
      >
        <AlertDialogContent className="bg-card border-border text-foreground rounded-2xl max-w-md p-6 shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Excluir Nota Fiscal
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground pt-1.5 leading-relaxed">
              Tem certeza que deseja excluir o rascunho da NFS-e #
              <strong className="text-foreground"> {deletingInvoice?.invoice_number}</strong>?
              <br /><br />
              Apenas rascunhos ou notas rejeitadas (sem envio autorizado) podem ser excluídos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-end pt-3">
            <AlertDialogCancel
              disabled={isDeleting}
              onClick={() => setDeletingInvoice(null)}
              className="bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs font-semibold"
            >
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteInvoice}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-xl text-xs font-bold border-none"
            >
              {isDeleting ? "Excluindo..." : "Confirmar Exclusão"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel NFS-e Modal */}
      <Dialog
        open={!!cancellingInvoice}
        onOpenChange={(open) => {
          if (!open && !isBlocking) {
            setCancellingInvoice(null);
            setCancelReasonText("");
          }
        }}
      >
        <DialogContent
          onEscapeKeyDown={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (isBlocking) e.preventDefault();
          }}
          className="sm:max-w-lg bg-card border-border text-foreground rounded-2xl p-6 shadow-2xl"
        >
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Cancelar NFS-e #{cancellingInvoice?.invoice_number}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-xs text-destructive leading-relaxed">
              <strong>Atenção:</strong>{" "}
              {cancellingInvoice?.fiscal_status === "authorized"
                ? "Esta ação transmitirá o cancelamento oficial da NFS-e à Prefeitura e excluirá automaticamente os títulos em aberto no Contas a Receber e Contas a Pagar."
                : "Esta ação marcará a nota como cancelada e excluirá automaticamente os títulos em aberto no Contas a Receber e Contas a Pagar."}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Motivo do Cancelamento *
              </Label>
              <Select value={cancelReasonCode} onValueChange={setCancelReasonCode}>
                <SelectTrigger className="bg-background border-border text-foreground rounded-xl text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  <SelectItem value="1" className="text-xs">
                    1 — Erro na emissão
                  </SelectItem>
                  <SelectItem value="2" className="text-xs">
                    2 — Serviço não prestado
                  </SelectItem>
                  <SelectItem value="4" className="text-xs">
                    4 — Duplicidade da nota
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Justificativa *
              </Label>
              <Textarea
                rows={3}
                value={cancelReasonText}
                onChange={(e) => setCancelReasonText(e.target.value)}
                placeholder="Descreva o motivo do cancelamento (mínimo 5 caracteres)..."
                className="bg-background border-border text-foreground rounded-xl text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isCancelling}
                onClick={() => {
                  setCancellingInvoice(null);
                  setCancelReasonText("");
                }}
                className="bg-secondary hover:bg-secondary/80 text-foreground border-border rounded-xl text-xs font-semibold"
              >
                Voltar
              </Button>
              <Button
                type="button"
                disabled={isCancelling}
                onClick={handleConfirmCancel}
                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-xl text-xs font-bold border-none"
              >
                {isCancelling ? "Cancelando NFS-e..." : "Confirmar Cancelamento"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Overlay Bloqueante Full-Screen via Portal no document.body (sempre acima de qualquer Dialog/Modal) */}
      {isBlocking &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 select-none pointer-events-auto"
            role="alertdialog"
            aria-modal="true"
            aria-busy="true"
          >
            <div className="bg-slate-950/90 border border-emerald-500/30 rounded-2xl px-8 py-6 shadow-2xl flex flex-col items-center text-center gap-3 max-w-md">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
              <p className="text-sm sm:text-base font-bold text-white">
                {busyOverlay.title ||
                  (isCancelling
                    ? "Cancelando NFS-e na Prefeitura..."
                    : "Processando operação...")}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {busyOverlay.subtitle ||
                  "Aguarde a conclusão. Não feche ou recarregue esta tela."}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
