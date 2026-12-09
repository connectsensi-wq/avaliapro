"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useDeferredValue,
} from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import InvoiceItem from "@/components/invoices/invoiceitem";
import XmlImportModal from "@/components/invoices/xmlimportmodal";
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
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { Group, Toolbar, ToolbarGroup } from "@/components/coss/group";
import { PageHeader } from "@/components/coss/page-header";
import { EmptyState, LinearList } from "@/components/coss/linear-list";
import { formatDate, round2, toBRLDecimal } from "@/lib/utils";
import { Company } from "@/src/types/company";
import { Invoice } from "@/src/types/invoice";
import { Professional } from "@/src/types/professional";
import {
  AlertTriangle,
  ArrowDownFromLine,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

type FiscalFilter = "all" | "authorized" | "draft" | "rejected" | "cancelled";

function toIsoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

function toDateKey(dateString?: string | null) {
  if (!dateString) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return dateString;
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function InvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);

  // Filtros & Paginação
  const [inputValue, setInputValue] = useState("");
  const deferredSearch = useDeferredValue(inputValue);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [fiscalFilter, setFiscalFilter] = useState<FiscalFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Modais e estados fiscais
  const [showXmlImport, setShowXmlImport] = useState(false);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [emittingInvoiceId, setEmittingInvoiceId] = useState<string | null>(
    null
  );
  const [cancellingInvoice, setCancellingInvoice] = useState<Invoice | null>(
    null
  );
  const [cancelReasonCode, setCancelReasonCode] = useState<string>("1");
  const [cancelReasonText, setCancelReasonText] = useState<string>("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [busyOverlay, setBusyOverlay] = useState<{
    active: boolean;
    title: string;
    subtitle?: string;
  }>({ active: false, title: "" });

  const isBlocking =
    busyOverlay.active || Boolean(emittingInvoiceId) || isCancelling;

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

  // Carrega dados auxiliares (company + professionals) apenas 1 vez por empresa
  useEffect(() => {
    const companyId = localStorage.getItem("selectedCompanyId");
    if (!companyId) return;
    setSelectedCompanyId(companyId);

    Promise.all([
      fetch(`/api/invoice/professionals?companyId=${companyId}`).then((r) =>
        r.json()
      ),
      fetch(`/api/companies`).then((r) => r.json()),
    ])
      .then(([profData, compData]) => {
        setProfessionals(Array.isArray(profData) ? profData : []);
        const found = (Array.isArray(compData) ? compData : []).find(
          (c: Company) => c.id === companyId
        );
        setCompany(found || null);
      })
      .catch((err) => {
        console.error("Erro ao carregar dados auxiliares de NFS-e:", err);
      });
  }, []);

  const loadInvoices = useCallback(
    async (start?: string, end?: string, all?: boolean) => {
      setIsLoading(true);
      try {
        const companyId = localStorage.getItem("selectedCompanyId");
        setSelectedCompanyId(companyId);

        if (!companyId) {
          setInvoices([]);
          setIsLoading(false);
          return;
        }

        const params = new URLSearchParams({ companyId });
        if (all) {
          params.set("all", "true");
        } else {
          if (start) params.set("startDate", start);
          if (end) params.set("endDate", end);
        }

        const res = await fetch(`/api/invoice?${params.toString()}`);
        if (!res.ok) throw new Error("Erro ao carregar notas fiscais.");
        const invoicesData: Invoice[] = await res.json();

        const parseInvoiceNumber = (num?: string | null): bigint | null => {
          const clean = (num || "").trim();
          if (/^\d+$/.test(clean)) {
            return BigInt(clean);
          }
          return null;
        };

        const sortedInvoices = [
          ...(Array.isArray(invoicesData) ? invoicesData : []),
        ].sort((a, b) => {
          const na = parseInvoiceNumber(a.invoice_number);
          const nb = parseInvoiceNumber(b.invoice_number);

          if (na !== null && nb !== null) {
            if (nb !== na) return nb > na ? 1 : -1;
          } else if (na === null && nb !== null) {
            return -1;
          } else if (na !== null && nb === null) {
            return 1;
          }

          return (
            new Date(b.issue_date).getTime() - new Date(a.issue_date).getTime()
          );
        });

        setInvoices(sortedInvoices);
      } catch (error) {
        console.error("Erro ao carregar notas fiscais:", error);
        toast.error("Erro ao carregar notas fiscais.");
        setInvoices([]);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadInvoices(startDate, endDate, showAllHistory);
  }, [loadInvoices, startDate, endDate, showAllHistory]);

  // Pré-processamento de busca
  const processedInvoices = useMemo(() => {
    return invoices.map((inv) => {
      const profNames = (inv.service_items || [])
        .map((s) => s.professional_name)
        .filter(Boolean)
        .join(" ");
      return {
        inv,
        _search: [inv.invoice_number, inv.client?.name, profNames, inv.service_code]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        _amountStr: (inv.total_amount ?? 0).toFixed(2),
        _dateKey: toDateKey(inv.issue_date),
      };
    });
  }, [invoices]);

  // Base filtrada por busca de texto e período (sem o filtro de status fiscal)
  const contextFilteredInvoices = useMemo(() => {
    const term = deferredSearch.trim().toLowerCase();
    const normalizedAmount = term.replace(",", ".");

    return processedInvoices.filter(({ _search, _amountStr, _dateKey }) => {
      if (term && !_search.includes(term) && !_amountStr.includes(normalizedAmount)) {
        return false;
      }

      if (!showAllHistory) {
        if (startDate && _dateKey < startDate) return false;
        if (endDate && _dateKey > endDate) return false;
      }

      return true;
    });
  }, [processedInvoices, deferredSearch, startDate, endDate, showAllHistory]);

  // Contadores por categoria fiscal considerando todo o contexto de filtro (texto + período)
  const counts = useMemo(() => {
    let authorized = 0;
    let draft = 0;
    let rejected = 0;
    let cancelled = 0;

    for (const { inv } of contextFilteredInvoices) {
      if (inv.status === "cancelada" || inv.fiscal_status === "cancelled") {
        cancelled += 1;
      } else if (inv.fiscal_status === "draft") {
        draft += 1;
      } else if (inv.fiscal_status === "rejected") {
        rejected += 1;
      } else {
        authorized += 1;
      }
    }

    return {
      all: contextFilteredInvoices.length,
      authorized,
      draft,
      rejected,
      cancelled,
    };
  }, [contextFilteredInvoices]);

  const filteredInvoices = useMemo(() => {
    return contextFilteredInvoices
      .filter(({ inv }) => {
        const isCancelled =
          inv.status === "cancelada" || inv.fiscal_status === "cancelled";
        const isDraft = inv.fiscal_status === "draft";
        const isRejected = inv.fiscal_status === "rejected";
        const isAuthorized = !isCancelled && !isDraft && !isRejected;

        if (fiscalFilter === "authorized" && !isAuthorized) return false;
        if (fiscalFilter === "draft" && !isDraft) return false;
        if (fiscalFilter === "rejected" && !isRejected) return false;
        if (fiscalFilter === "cancelled" && !isCancelled) return false;

        return true;
      })
      .map((item) => item.inv);
  }, [contextFilteredInvoices, fiscalFilter]);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, fiscalFilter, startDate, endDate, showAllHistory, pageSize]);

  // KPIs
  const kpis = useMemo(() => {
    let validTotal = 0;
    let validCount = 0;
    let draftRejectedCount = 0;
    let cancelledCount = 0;

    for (const inv of filteredInvoices) {
      const isCancelled =
        inv.status === "cancelada" || inv.fiscal_status === "cancelled";
      const isDraftOrRejected =
        inv.fiscal_status === "draft" || inv.fiscal_status === "rejected";

      if (isCancelled) {
        cancelledCount += 1;
      } else if (isDraftOrRejected) {
        draftRejectedCount += 1;
      } else {
        validCount += 1;
        validTotal += Number(inv.total_amount || 0);
      }
    }

    return {
      validTotal: round2(validTotal),
      validCount,
      draftRejectedCount,
      cancelledCount,
    };
  }, [filteredInvoices]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedInvoices = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filteredInvoices.slice(startIdx, startIdx + pageSize);
  }, [filteredInvoices, safePage, pageSize]);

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
          throw new Error(
            data?.error || "Erro ao transmitir NFS-e à Prefeitura."
          );
        }

        await loadInvoices(startDate, endDate, showAllHistory);

        if (data.fiscalStatus === "authorized") {
          toast.success(
            `NFS-e #${data.nfseNumber} autorizada pela Prefeitura! Contas a Receber e Pagar geradas.`
          );
        } else {
          toast.error(
            `Rejeitada pela Prefeitura: ${
              data.rejectionMessage || "Verifique os dados e tente novamente."
            }`,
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
    [loadInvoices, startDate, endDate, showAllHistory]
  );

  const handleOpenCancelModal = useCallback((invoice: Invoice) => {
    setCancellingInvoice(invoice);
    setCancelReasonCode("1");
    setCancelReasonText("");
  }, []);

  const handleConfirmCancel = async () => {
    if (!cancellingInvoice) return;
    if (cancelReasonText.trim().length < 5) {
      toast.error(
        "Informe uma justificativa de cancelamento (mínimo 5 caracteres)."
      );
      return;
    }

    setIsCancelling(true);
    try {
      const res = await fetch(
        `/api/invoice/${cancellingInvoice.id}/cancel-nfse`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reasonCode: cancelReasonCode,
            reasonText: cancelReasonText.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Erro ao cancelar NFS-e.");
      }

      toast.success(data.message || "NFS-e cancelada com sucesso!");
      setCancellingInvoice(null);
      setCancelReasonText("");
      await loadInvoices(startDate, endDate, showAllHistory);
    } catch (err: any) {
      console.error("Erro ao cancelar NFS-e:", err);
      toast.error(err?.message || "Erro ao cancelar NFS-e.");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleEdit = useCallback(
    (invoice: Invoice) => {
      router.push(`/invoices/${invoice.id}/edit`);
    },
    [router]
  );

  const handleDeleteInvoice = async () => {
    if (!deletingInvoice) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/invoice/${deletingInvoice.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Erro ao excluir nota fiscal");

      toast.success("Nota fiscal e suas dependências excluídas com sucesso!");
      setInvoices((prev) =>
        prev.filter((inv) => inv.id !== deletingInvoice.id)
      );
      setDeletingInvoice(null);
      await loadInvoices(startDate, endDate, showAllHistory);
    } catch (err: any) {
      console.error("Erro ao excluir nota fiscal:", err);
      toast.error(err.message || "Erro ao excluir nota fiscal.");
    } finally {
      setIsDeleting(false);
    }
  };

  const applyPeriodPreset = (monthsBack: number) => {
    setShowAllHistory(false);
    const now = new Date();
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1)
    );
    setStartDate(toIsoDate(start));
    setEndDate(toIsoDate(now));
  };

  const handleClear = () => {
    setInputValue("");
    setStartDate("");
    setEndDate("");
    setShowAllHistory(false);
    setFiscalFilter("all");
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

    const csvContent = [
      headers.join(";"),
      ...rows.map((r) => r.join(";")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "notas_fiscais.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!selectedCompanyId && !isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel>
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="Nenhuma empresa selecionada"
              description="Selecione uma empresa na barra superior para gerenciar as notas fiscais."
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  const startIndex =
    filteredInvoices.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredInvoices.length);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Cadastros & Operacional"
        title="Notas Fiscais de Serviço (NFS-e)"
        description="Emita, importe XML, acompanhe autorizações na Prefeitura e gerencie retenções tributárias e rateio por profissional."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowXmlImport(true)}
              disabled={!selectedCompanyId}
              className="h-9 rounded-lg text-xs font-medium"
            >
              <FileCode2 className="size-4 mr-1.5 text-primary" />
              Importar XML
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="h-9 rounded-lg text-xs font-medium"
            >
              <ArrowDownFromLine className="size-4 mr-1.5 text-muted-foreground" />
              Exportar CSV
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => router.push("/invoices/new")}
              disabled={!selectedCompanyId}
              className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-4 text-xs shadow-2xs"
            >
              <Plus className="size-4 mr-1.5" />
              Emitir NFS-e
            </Button>
          </div>
        }
      />

      {/* KPIs em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Faturamento Válido (Período)
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
                R$ {toBRLDecimal(kpis.validTotal.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Autorizadas / Regulares
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-primary tabular-nums">
                {kpis.validCount}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Rascunhos / Rejeitadas
              </span>
              <p
                className={`text-xl sm:text-2xl font-semibold tabular-nums ${
                  kpis.draftRejectedCount > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground"
                }`}
              >
                {kpis.draftRejectedCount}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">Canceladas</span>
              <p className="text-xl sm:text-2xl font-semibold text-muted-foreground tabular-nums">
                {kpis.cancelledCount}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Toolbar de Busca, Período e Status */}
      <div className="space-y-3">
        <Toolbar className="justify-between">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nº NFS-e, cliente, profissional, serviço ou valor..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="pl-9 h-9 bg-background border-border text-foreground placeholder:text-muted-foreground rounded-lg text-xs"
            />
          </div>

          <ToolbarGroup>
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setShowAllHistory(false);
                  setStartDate(e.target.value);
                }}
                className="w-36 h-8 bg-background border-border rounded-lg text-xs tabular-nums"
              />
              <span className="text-xs text-muted-foreground">até</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setShowAllHistory(false);
                  setEndDate(e.target.value);
                }}
                className="w-36 h-8 bg-background border-border rounded-lg text-xs tabular-nums"
              />
            </div>

            <Group>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPeriodPreset(0)}
                className="h-8 text-xs"
              >
                Mês
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPeriodPreset(2)}
                className="h-8 text-xs"
              >
                3m
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPeriodPreset(4)}
                className="h-8 text-xs"
              >
                5m
              </Button>
              <Button
                type="button"
                variant={showAllHistory ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setShowAllHistory(true);
                }}
                className="h-8 text-xs"
              >
                Tudo
              </Button>
            </Group>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClear}
              className="h-8 text-xs"
            >
              <RotateCcw className="size-3.5 mr-1.5" />
              Limpar
            </Button>
          </ToolbarGroup>
        </Toolbar>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Group>
            <Button
              type="button"
              size="sm"
              variant={fiscalFilter === "all" ? "default" : "outline"}
              onClick={() => setFiscalFilter("all")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Todas ({counts.all})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={fiscalFilter === "authorized" ? "default" : "outline"}
              onClick={() => setFiscalFilter("authorized")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Autorizadas ({counts.authorized})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={fiscalFilter === "draft" ? "default" : "outline"}
              onClick={() => setFiscalFilter("draft")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Rascunhos ({counts.draft})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={fiscalFilter === "rejected" ? "default" : "outline"}
              onClick={() => setFiscalFilter("rejected")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Rejeitadas ({counts.rejected})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={fiscalFilter === "cancelled" ? "default" : "outline"}
              onClick={() => setFiscalFilter("cancelled")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Canceladas ({counts.cancelled})
            </Button>
          </Group>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Por página:</span>
            <Group>
              {[25, 50, 100].map((size) => (
                <Button
                  key={size}
                  type="button"
                  size="sm"
                  variant={pageSize === size ? "default" : "outline"}
                  onClick={() => setPageSize(size)}
                  className="h-7 px-2.5 text-xs tabular-nums"
                >
                  {size}
                </Button>
              ))}
            </Group>
          </div>
        </div>
      </div>

      {/* Lista Paginada em Frame */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle>Histórico de Notas Fiscais</FrameTitle>
            <FrameDescription>
              Ordenadas por número de NFS-e (mais recentes no topo, com rascunhos priorizados)
            </FrameDescription>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {startIndex}–{endIndex}
            </strong>{" "}
            de{" "}
            <strong className="text-foreground">
              {filteredInvoices.length}
            </strong>
          </span>
        </FrameHeader>

        <FramePanel className="overflow-hidden">
          {isLoading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="p-4 flex items-center justify-between gap-4 animate-pulse"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="size-8 rounded-lg bg-muted" />
                    <div className="space-y-2 flex-1 max-w-lg">
                      <div className="h-4 w-1/2 bg-muted rounded" />
                      <div className="h-3 w-3/4 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-20 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : paginatedInvoices.length === 0 ? (
            <EmptyState
              icon={<FileText className="size-5" />}
              title="Nenhuma nota fiscal encontrada"
              description="Ajuste o período, os filtros de status ou clique em Emitir NFS-e para criar uma nova nota."
              action={
                <Button
                  size="sm"
                  onClick={() => router.push("/invoices/new")}
                  className="h-8 rounded-lg bg-primary text-primary-foreground text-xs"
                >
                  <Plus className="size-3.5 mr-1.5" />
                  Emitir NFS-e
                </Button>
              }
            />
          ) : (
            <LinearList>
              {paginatedInvoices.map((invoice) => (
                <InvoiceItem
                  key={invoice.id}
                  invoice={invoice}
                  professionals={professionals}
                  company={company}
                  isEmitting={emittingInvoiceId === invoice.id}
                  onEdit={handleEdit}
                  onEmit={handleEmitInvoice}
                  onCancel={handleOpenCancelModal}
                  onDelete={setDeletingInvoice}
                />
              ))}
            </LinearList>
          )}
        </FramePanel>

        {!isLoading && filteredInvoices.length > 0 && (
          <FrameFooter className="flex-wrap gap-3">
            <span className="tabular-nums">
              Página <strong className="text-foreground">{safePage}</strong> de{" "}
              <strong className="text-foreground">{totalPages}</strong> (
              {filteredInvoices.length} nota(s))
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 px-2.5 rounded-lg text-xs"
              >
                <ChevronLeft className="size-3.5 mr-1" />
                Anterior
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 px-2.5 rounded-lg text-xs"
              >
                Próxima
                <ChevronRight className="size-3.5 ml-1" />
              </Button>
            </div>
          </FrameFooter>
        )}
      </Frame>

      {/* Modal de Cancelamento de NFS-e */}
      <Dialog
        open={!!cancellingInvoice}
        onOpenChange={(open) => {
          if (!open && !isCancelling) setCancellingInvoice(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-xl p-6">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="text-base font-semibold text-destructive flex items-center gap-2">
              <XCircle className="size-4" />
              Cancelar NFS-e #{cancellingInvoice?.invoice_number}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>
                Esta ação cancelará a NFS-e (inclusive na Prefeitura se emitida
                pelo sistema) e excluirá os lançamentos em aberto de Contas a
                Receber e Contas a Pagar vinculados.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Motivo do Cancelamento
              </Label>
              <Select
                value={cancelReasonCode}
                onValueChange={setCancelReasonCode}
              >
                <SelectTrigger className="h-9 bg-background border-border text-foreground rounded-lg text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-foreground">
                  <SelectItem value="1" className="text-xs">
                    1 — Erro na emissão
                  </SelectItem>
                  <SelectItem value="2" className="text-xs">
                    2 — Serviço não prestado
                  </SelectItem>
                  <SelectItem value="9" className="text-xs">
                    9 — Outros
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-foreground">
                Justificativa <span className="text-destructive">*</span>
              </Label>
              <Textarea
                value={cancelReasonText}
                onChange={(e) => setCancelReasonText(e.target.value)}
                placeholder="Descreva o motivo do cancelamento (mínimo 5 caracteres)..."
                className="bg-background border-border text-foreground rounded-lg text-xs min-h-[85px]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCancelling}
                onClick={() => setCancellingInvoice(null)}
                className="h-9 rounded-lg text-xs"
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isCancelling}
                onClick={handleConfirmCancel}
                className="h-9 rounded-lg text-xs font-semibold"
              >
                {isCancelling ? (
                  <>
                    <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                    Cancelando...
                  </>
                ) : (
                  "Confirmar Cancelamento"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de Importação de XML */}
      {selectedCompanyId && (
        <XmlImportModal
          open={showXmlImport}
          onOpenChange={setShowXmlImport}
          companyId={selectedCompanyId}
          companyName={company?.name}
          onImported={() => loadInvoices(startDate, endDate, showAllHistory)}
        />
      )}

      {/* Confirmação de Exclusão de Rascunho / Rejeitada */}
      <AlertDialog
        open={!!deletingInvoice}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingInvoice(null);
        }}
      >
        <AlertDialogContent className="bg-card border-border text-foreground rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-semibold text-destructive">
              Excluir Nota Fiscal #{deletingInvoice?.invoice_number}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Tem certeza que deseja excluir esta nota fiscal? Todos os itens de
              serviço, retenções e vínculos serão removidos permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel
              disabled={isDeleting}
              className="h-9 rounded-lg text-xs"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteInvoice}
              disabled={isDeleting}
              className="h-9 rounded-lg bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-semibold"
            >
              {isDeleting ? "Excluindo..." : "Confirmar Exclusão"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Portal Blocking Overlay durante transmissão/cancelamento */}
      {isBlocking &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            role="alertdialog"
            aria-modal="true"
          >
            <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl text-center space-y-3">
              <div className="mx-auto size-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Loader2 className="size-6 text-primary animate-spin" />
              </div>
              <h3 className="text-base font-semibold text-foreground">
                {busyOverlay.title || "Comunicando com a Prefeitura..."}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {busyOverlay.subtitle ||
                  "Aguarde a conclusão da operação. Não feche ou recarregue esta página."}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
