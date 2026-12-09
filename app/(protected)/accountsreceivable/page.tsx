"use client";

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useDeferredValue,
} from "react";
import ReceivableForm from "@/components/receivable/receivableform";
import HistoryDialog from "@/components/receivable/historydialog";
import ReceivableItem from "@/components/receivable/receivableitem";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import {
  Search,
  RotateCcw,
  ArrowDownFromLine,
  Wallet,
  CheckCheck,
  Trash2,
  AlertTriangle,
  Loader2,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Building2,
} from "lucide-react";
import { format } from "date-fns";
import { AccountsReceivable } from "@/src/types/payment";
import { AccountsReceivableStatus } from "@/src/types/enums";
import { formatDate, round2, toBRLDecimal } from "@/lib/utils";
import {
  getInstallmentGrossSettled,
  getReceivableSummary,
} from "@/lib/receivable-utils";
import { toast } from "sonner";

type StatusFilter =
  | "all"
  | "pending"
  | "partially_paid"
  | "paid"
  | "divergence";

type BadgeTone = "emerald" | "amber" | "rose" | "sky" | "slate";

const STATUS_CONFIG: Record<
  string,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: "Pendente", tone: "amber" },
  partially_paid: { label: "Parcialmente Pago", tone: "sky" },
  paid: { label: "Pago", tone: "emerald" },
  overdue: { label: "Vencido", tone: "rose" },
  cancelled: { label: "Cancelado", tone: "slate" },
};

function toIsoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

export default function AccountsReceivablePage() {
  const [receivables, setReceivable] = useState<AccountsReceivable[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedReceivable, setSelectedReceivable] =
    useState<AccountsReceivable | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Filtros
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [inputValue, setInputValue] = useState("");
  const deferredSearch = useDeferredValue(inputValue);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // Paginação
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Seleção múltipla e ações em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBatchPayDialog, setShowBatchPayDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [batchPaymentDate, setBatchPaymentDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [batchObservations, setBatchObservations] = useState("");
  const [batchIgnoreRetentions, setBatchIgnoreRetentions] = useState(false);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  const loadReceivable = useCallback(async (start?: string, end?: string) => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      setSelectedCompanyId(companyId);

      if (!companyId) {
        setReceivable([]);
        setIsLoading(false);
        return;
      }

      const params = new URLSearchParams({ companyId });
      if (start) params.set("startDate", start);
      if (end) params.set("endDate", end);

      const res = await fetch(`/api/accountsreceivable?${params.toString()}`);
      if (!res.ok) throw new Error("Erro ao carregar contas a receber.");
      const data = await res.json();

      const receivablesWithName: AccountsReceivable[] = (
        Array.isArray(data) ? data : []
      ).map((r: any) => ({
        ...r,
        client_name: r.client?.name || r.client_name || "Cliente não encontrado",
      }));

      setReceivable(receivablesWithName);
    } catch (error) {
      console.error("Erro ao carregar contas a receber:", error);
      toast.error("Erro ao carregar contas a receber.");
      setReceivable([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReceivable(startDate, endDate);
  }, [loadReceivable, startDate, endDate]);

  // Pré-processamento único (evita recalcular summary a cada render)
  const processedAccounts = useMemo(() => {
    return receivables.map((acc) => {
      const dateStr =
        typeof acc.due_date === "string"
          ? acc.due_date.split("T")[0]
          : new Date(acc.due_date).toISOString().split("T")[0];
      const summary = getReceivableSummary(acc);
      const status = STATUS_CONFIG[acc.status] || {
        label: "Desconhecido",
        tone: "slate" as BadgeTone,
      };

      const effectiveNet =
        acc.status === "paid" && summary.totalPaidBank > 0
          ? summary.totalPaidBank
          : summary.expectedNet;

      return {
        acc,
        summary,
        status,
        _search: [acc.client_name, acc.document, status.label]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        _netAmountStr:
          effectiveNet !== summary.expectedNet
            ? `${effectiveNet.toFixed(2)} ${summary.expectedNet.toFixed(2)}`
            : effectiveNet.toFixed(2),
        _dateStr: dateStr,
      };
    });
  }, [receivables]);

  // Base filtrada por busca de texto e período (sem o filtro de status)
  const contextFilteredAccounts = useMemo(() => {
    const term = deferredSearch.toLowerCase().trim();
    const cleanedMoneyTerm = term
      .replace(/^r\$\s*/i, "")
      .replace(/\s+/g, "");
    const normalizedAmountTerm = cleanedMoneyTerm.includes(",")
      ? cleanedMoneyTerm.replace(/\./g, "").replace(",", ".")
      : cleanedMoneyTerm;

    return processedAccounts.filter((item) => {
      const matchesSearch =
        !term ||
        item._search.includes(term) ||
        (normalizedAmountTerm.length > 0 &&
          item._netAmountStr.includes(normalizedAmountTerm));

      const matchesDate =
        (!startDate || item._dateStr >= startDate) &&
        (!endDate || item._dateStr <= endDate);

      return matchesSearch && matchesDate;
    });
  }, [processedAccounts, deferredSearch, startDate, endDate]);

  // Contadores por status considerando todo o contexto de filtro (texto + período)
  const statusCounts = useMemo(() => {
    let pending = 0;
    let partial = 0;
    let paid = 0;
    let divergence = 0;
    for (const item of contextFilteredAccounts) {
      if (item.acc.status === "pending" || item.acc.status === "overdue")
        pending += 1;
      else if (item.acc.status === "partially_paid") partial += 1;
      else if (item.acc.status === "paid") paid += 1;
      if (item.summary.hasRetentionDivergence) divergence += 1;
    }
    return {
      all: contextFilteredAccounts.length,
      pending,
      partial,
      paid,
      divergence,
    };
  }, [contextFilteredAccounts]);

  const filteredItems = useMemo(() => {
    return contextFilteredAccounts.filter((item) => {
      if (
        statusFilter === "pending" &&
        item.acc.status !== "pending" &&
        item.acc.status !== "overdue"
      )
        return false;
      if (
        statusFilter === "partially_paid" &&
        item.acc.status !== "partially_paid"
      )
        return false;
      if (statusFilter === "paid" && item.acc.status !== "paid") return false;
      if (
        statusFilter === "divergence" &&
        !item.summary.hasRetentionDivergence
      )
        return false;

      return true;
    });
  }, [contextFilteredAccounts, statusFilter]);

  // Resetar para página 1 quando filtros mudam
  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, startDate, endDate, pageSize]);

  // KPIs calculados sobre todos os itens filtrados
  const kpis = useMemo(() => {
    let totalGross = 0;
    let totalPaidBank = 0;
    let totalRetentions = 0;
    let totalRemaining = 0;

    for (const item of filteredItems) {
      totalGross += item.summary.grossTotal;
      totalPaidBank += item.summary.totalPaidBank;
      totalRetentions += item.summary.effectiveRetentions.total;
      totalRemaining += item.summary.remainingGross;
    }

    return {
      totalGross: round2(totalGross),
      totalPaidBank: round2(totalPaidBank),
      totalRetentions: round2(totalRetentions),
      totalRemaining: round2(totalRemaining),
    };
  }, [filteredItems]);

  // Paginação
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return filteredItems.slice(startIdx, startIdx + pageSize);
  }, [filteredItems, safePage, pageSize]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const pageIds = useMemo(
    () =>
      paginatedItems
        .map((i) => i.acc.id)
        .filter((id): id is string => Boolean(id)),
    [paginatedItems]
  );

  const allOnPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIdSet.has(id));

  const handleToggleSelectPage = () => {
    if (allOnPageSelected) {
      const pageSet = new Set(pageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleOpenPayment = useCallback((receivable: AccountsReceivable) => {
    setSelectedReceivable(receivable);
    setShowPaymentForm(true);
  }, []);

  const handleOpenHistory = useCallback((receivable: AccountsReceivable) => {
    setSelectedReceivable(receivable);
    setShowHistory(true);
  }, []);

  const handleSavePayment = async (paymentData: Omit<any, "id">) => {
    const res = await fetch(`/api/accountsreceivable`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(paymentData),
    });
    const createdInstallment = await res.json();
    if (!res.ok) {
      throw new Error(
        createdInstallment?.error || "Erro ao registrar recebimento"
      );
    }

    setReceivable((prev) =>
      prev.map((r) => {
        if (r.id !== paymentData.accounts_receivable_id) return r;

        const updatedInstallments = [
          ...(r.installments || []),
          createdInstallment,
        ];
        const totalGrossSettled = round2(
          updatedInstallments.reduce(
            (sum, i) => sum + getInstallmentGrossSettled(i),
            0
          )
        );
        let newStatus = r.status;

        if (totalGrossSettled <= 0.009) newStatus = "pending";
        else if (totalGrossSettled < round2(r.amount - 0.01))
          newStatus = "partially_paid";
        else newStatus = "paid";

        return {
          ...r,
          installments: updatedInstallments,
          status: newStatus,
        };
      })
    );

    toast.success("Recebimento registrado com sucesso!");
    setShowPaymentForm(false);
    setSelectedReceivable(null);
  };

  const handleInstallmentDelete = async (installmentId: string) => {
    try {
      const res = await fetch(
        `/api/accountsreceivable/installments/${installmentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Erro ao deletar parcela");

      setReceivable((prev) =>
        prev.map((r) => {
          if (!r.installments?.some((i) => i.id === installmentId)) return r;

          const updatedInstallments = r.installments.filter(
            (i) => i.id !== installmentId
          );
          const totalGrossSettled = round2(
            updatedInstallments.reduce(
              (sum, i) => sum + getInstallmentGrossSettled(i),
              0
            )
          );
          let newStatus: AccountsReceivableStatus = "pending";

          if (totalGrossSettled <= 0.009) newStatus = "pending";
          else if (totalGrossSettled < round2(r.amount - 0.01))
            newStatus = "partially_paid";
          else newStatus = "paid";

          return {
            ...r,
            installments: updatedInstallments,
            status: newStatus,
          };
        })
      );
      toast.success("Parcela excluída com sucesso!");
    } catch (error) {
      console.error("Erro ao deletar pagamento:", error);
      toast.error("Erro ao excluir parcela.");
    }
  };

  const handleClear = () => {
    setInputValue("");
    setStartDate("");
    setEndDate("");
    setStatusFilter("all");
  };

  const applyPeriodPreset = (monthsBack: number) => {
    const now = new Date();
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1)
    );
    setStartDate(toIsoDate(start));
    setEndDate(toIsoDate(now));
  };

  // Seleção múltipla
  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const selectedReceivables = useMemo(
    () =>
      processedAccounts.filter((item) =>
        Boolean(item.acc.id && selectedIdSet.has(item.acc.id))
      ),
    [processedAccounts, selectedIdSet]
  );

  const totalSelectedAmount = useMemo(
    () =>
      round2(
        selectedReceivables.reduce((sum, item) => sum + item.acc.amount, 0)
      ),
    [selectedReceivables]
  );

  const batchSummary = useMemo(() => {
    const gross = round2(
      selectedReceivables.reduce(
        (sum, item) => sum + item.summary.grossTotal,
        0
      )
    );
    const highlightedRetentions = round2(
      selectedReceivables.reduce(
        (sum, item) => sum + item.summary.highlightedRetentions.total,
        0
      )
    );
    const appliedRetentions = batchIgnoreRetentions ? 0 : highlightedRetentions;
    const netBank = round2(Math.max(0, gross - appliedRetentions));
    return { gross, highlightedRetentions, appliedRetentions, netBank };
  }, [selectedReceivables, batchIgnoreRetentions]);

  const handleOpenBatchPay = () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedReceivables.some(
      ({ acc }) =>
        acc.status !== "pending" ||
        (acc.installments && acc.installments.length > 0)
    );
    if (hasInvalid) {
      toast.error("Selecione apenas Contas em aberto.");
      return;
    }
    setBatchIgnoreRetentions(false);
    setShowBatchPayDialog(true);
  };

  const handleOpenBatchDelete = () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedReceivables.some(
      ({ acc }) =>
        acc.status !== "paid" ||
        !acc.installments ||
        acc.installments.length === 0
    );
    if (hasInvalid) {
      toast.error("Você está tentando excluir contas que não possuem baixas.");
      return;
    }
    setShowDeleteDialog(true);
  };

  const handleConfirmBatchPay = async () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedReceivables.some(
      ({ acc }) =>
        acc.status !== "pending" ||
        (acc.installments && acc.installments.length > 0)
    );
    if (hasInvalid) {
      toast.error("Selecione apenas Contas em aberto.");
      setShowBatchPayDialog(false);
      return;
    }

    setIsBatchProcessing(true);
    try {
      const res = await fetch("/api/accountsreceivable/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          ids: selectedIds,
          payment_date: batchPaymentDate,
          observations: batchObservations,
          ignore_retentions: batchIgnoreRetentions,
        }),
      });

      const data = await res.json();
      if (!res.ok)
        throw new Error(
          data.error || "Erro ao baixar contas a receber em lote"
        );

      toast.success(
        `${data.count} conta(s) a receber baixada(s) com sucesso!`
      );
      setShowBatchPayDialog(false);
      setSelectedIds([]);
      await loadReceivable(startDate, endDate);
    } catch (err: any) {
      console.error("Erro ao baixar em lote:", err);
      toast.error(err.message || "Falha na baixa em lote");
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleConfirmDeleteInstallments = async () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedReceivables.some(
      ({ acc }) =>
        acc.status !== "paid" ||
        !acc.installments ||
        acc.installments.length === 0
    );
    if (hasInvalid) {
      toast.error("Você está tentando excluir contas que não possuem baixas.");
      setShowDeleteDialog(false);
      return;
    }

    setIsBatchProcessing(true);
    try {
      const res = await fetch("/api/accountsreceivable/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_installments",
          ids: selectedIds,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao excluir baixas");

      toast.success(
        `Baixas de ${selectedIds.length} conta(s) a receber excluídas com sucesso!`
      );
      setShowDeleteDialog(false);
      setSelectedIds([]);
      await loadReceivable(startDate, endDate);
    } catch (err: any) {
      console.error("Erro ao excluir baixas:", err);
      toast.error(err.message || "Falha ao excluir baixas");
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const exportToCSV = () => {
    if (filteredItems.length === 0) {
      toast.error("Não há registros para exportar.");
      return;
    }

    const fmtMoney = (v?: number | null) =>
      toBRLDecimal(round2(Number(v || 0)).toFixed(2));
    const sanitizeCsv = (v?: string | null) =>
      String(v || "")
        .replace(/[;\r\n]+/g, " ")
        .trim();

    const headers = [
      "Cliente",
      "Documento (NFS-e)",
      "Data de Emissão",
      "Status da Conta",
      "Valor Bruto NF (R$)",
      "Retenções Destacadas NF (R$)",
      "Líquido Previsto (R$)",
      "Parcela Nº",
      "Data de Baixa",
      "Valor Recebido no Banco (R$)",
      "IRRF Retido (R$)",
      "PIS Retido (R$)",
      "COFINS Retido (R$)",
      "CSLL Retido (R$)",
      "INSS Retido (R$)",
      "ISS Retido (R$)",
      "Outras Retenções (R$)",
      "Total Retido Efetivo (R$)",
      "Desconto (R$)",
      "Bruto Quitado (R$)",
      "Saldo Bruto em Aberto (R$)",
      "Divergência Retenção",
      "Observações",
    ];

    const rows = filteredItems.flatMap(({ acc, summary, status }) => {
      const divergenceLabel = summary.hasRetentionDivergence ? "Sim" : "Não";

      if (!acc.installments || acc.installments.length === 0) {
        return [
          [
            sanitizeCsv(acc.client_name),
            sanitizeCsv(acc.document),
            formatDate(acc.due_date),
            status.label,
            fmtMoney(summary.grossTotal),
            fmtMoney(summary.highlightedRetentions.total),
            fmtMoney(summary.expectedNet),
            "",
            "",
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(0),
            fmtMoney(summary.remainingGross),
            divergenceLabel,
            "",
          ].join(";"),
        ];
      }

      return acc.installments.map((inst, index) => {
        const ret = inst.retention;
        const grossSettled = getInstallmentGrossSettled(inst);
        return [
          sanitizeCsv(acc.client_name),
          sanitizeCsv(acc.document),
          formatDate(acc.due_date),
          status.label,
          fmtMoney(summary.grossTotal),
          fmtMoney(summary.highlightedRetentions.total),
          fmtMoney(summary.expectedNet),
          index + 1,
          formatDate(inst.payment_date),
          fmtMoney(inst.amount_paid),
          fmtMoney(ret?.irrf),
          fmtMoney(ret?.pis),
          fmtMoney(ret?.cofins),
          fmtMoney(ret?.csll),
          fmtMoney(ret?.inss),
          fmtMoney(ret?.iss),
          fmtMoney(ret?.other),
          fmtMoney(ret?.total_retentions),
          fmtMoney(inst.discount),
          fmtMoney(grossSettled),
          fmtMoney(summary.remainingGross),
          divergenceLabel,
          sanitizeCsv(inst.observations),
        ].join(";");
      });
    });

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `Contas_a_Receber_${format(new Date(), "ddMMyyyy")}.csv`
    );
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
              description="Selecione uma empresa na barra superior para gerenciar as contas a receber."
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  const startIndex =
    filteredItems.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(safePage * pageSize, filteredItems.length);

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Financeiro & Repasses"
        title="Contas a Receber"
        description="Acompanhe a liquidação de NFS-e pelo valor bruto, retenções efetivas praticadas pelos tomadores e baixas em lote."
        actions={
          <Button
            onClick={exportToCSV}
            variant="outline"
            size="sm"
            className="h-9 rounded-lg text-xs font-medium"
          >
            <ArrowDownFromLine className="size-4 mr-1.5 text-primary" />
            Exportar CSV
          </Button>
        }
      />

      {/* Resumo Financeiro em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Bruto no Período
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
                R$ {toBRLDecimal(kpis.totalGross.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Recebido no Banco
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(kpis.totalPaidBank.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Retenções Efetivas
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                R$ {toBRLDecimal(kpis.totalRetentions.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Saldo Bruto em Aberto
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                R$ {toBRLDecimal(kpis.totalRemaining.toFixed(2))}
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
              placeholder="Buscar por cliente, documento NFS-e, valor líquido ou status..."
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
                onChange={(e) => setStartDate(e.target.value)}
                className="w-36 h-8 bg-background border-border rounded-lg text-xs tabular-nums"
              />
              <span className="text-xs text-muted-foreground">até</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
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
              variant={statusFilter === "all" ? "default" : "outline"}
              onClick={() => setStatusFilter("all")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Todos ({statusCounts.all})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "pending" ? "default" : "outline"}
              onClick={() => setStatusFilter("pending")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Em Aberto ({statusCounts.pending})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                statusFilter === "partially_paid" ? "default" : "outline"
              }
              onClick={() => setStatusFilter("partially_paid")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Parcial ({statusCounts.partial})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "paid" ? "default" : "outline"}
              onClick={() => setStatusFilter("paid")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Pagos ({statusCounts.paid})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "divergence" ? "default" : "outline"}
              onClick={() => setStatusFilter("divergence")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Divergência ({statusCounts.divergence})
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

      {/* Barra de Ações em Lote */}
      {selectedIds.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card border border-primary/30 p-3.5 rounded-xl shadow-sm">
          <div className="flex items-center gap-2 text-xs sm:text-sm tabular-nums">
            <span className="font-semibold text-foreground">
              {selectedIds.length} conta(s) selecionada(s)
            </span>
            <span className="text-border">|</span>
            <span className="text-muted-foreground">
              Total Bruto:{" "}
              <strong className="text-foreground">
                R$ {toBRLDecimal(totalSelectedAmount.toFixed(2))}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              size="sm"
              onClick={handleOpenBatchPay}
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-semibold h-8"
            >
              <CheckCheck className="size-3.5 mr-1.5" />
              Baixar Selecionadas ({selectedIds.length})
            </Button>

            <Button
              variant="destructive"
              size="sm"
              onClick={handleOpenBatchDelete}
              className="rounded-lg text-xs font-semibold h-8"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Excluir Baixas ({selectedIds.length})
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearSelection}
              className="text-muted-foreground hover:text-foreground rounded-lg text-xs h-8"
            >
              Limpar Seleção
            </Button>
          </div>
        </div>
      )}

      {/* Lista Paginada em Frame */}
      <Frame>
        <FrameHeader>
          <div className="flex items-center gap-3">
            {pageIds.length > 0 && (
              <Checkbox
                checked={allOnPageSelected}
                onCheckedChange={handleToggleSelectPage}
                aria-label="Selecionar todos desta página"
                className="cursor-pointer"
              />
            )}
            <div>
              <FrameTitle>Títulos a Receber</FrameTitle>
              <FrameDescription>
                Selecione títulos em aberto para baixa em lote ou clique em Receber para registrar retenções efetivas
              </FrameDescription>
            </div>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            Exibindo{" "}
            <strong className="text-foreground">
              {startIndex}–{endIndex}
            </strong>{" "}
            de <strong className="text-foreground">{filteredItems.length}</strong>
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
                    <div className="size-4 rounded bg-muted" />
                    <div className="space-y-2 flex-1 max-w-lg">
                      <div className="h-4 w-1/2 bg-muted rounded" />
                      <div className="h-3 w-3/4 bg-muted rounded" />
                    </div>
                  </div>
                  <div className="h-8 w-36 bg-muted rounded-lg" />
                </div>
              ))}
            </div>
          ) : paginatedItems.length === 0 ? (
            <EmptyState
              icon={<Wallet className="size-5" />}
              title="Nenhuma conta a receber encontrada"
              description="Ajuste o período, os filtros de status ou emita uma nova NFS-e."
            />
          ) : (
            <LinearList>
              {paginatedItems.map(({ acc, summary, status }) => (
                <ReceivableItem
                  key={acc.id}
                  acc={acc}
                  summary={summary}
                  status={status}
                  onOpenPayment={handleOpenPayment}
                  onOpenHistory={handleOpenHistory}
                  isSelected={Boolean(acc.id && selectedIdSet.has(acc.id))}
                  onToggleSelect={handleToggleSelect}
                />
              ))}
            </LinearList>
          )}
        </FramePanel>

        {!isLoading && filteredItems.length > 0 && (
          <FrameFooter className="flex-wrap gap-3">
            <span className="tabular-nums">
              Página <strong className="text-foreground">{safePage}</strong> de{" "}
              <strong className="text-foreground">{totalPages}</strong> (
              {filteredItems.length} registro(s))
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

      {/* Dialog de Confirmação de Baixa em Lote */}
      <Dialog open={showBatchPayDialog} onOpenChange={setShowBatchPayDialog}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <CheckCheck className="size-4 text-primary" />
              Baixar Contas em Lote
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Você está prestes a registrar o recebimento integral das contas
              selecionadas. Uma parcela com o valor total será criada para cada
              uma.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3.5 rounded-xl bg-muted/50 border border-border text-xs space-y-1.5 tabular-nums">
              <div className="flex justify-between text-muted-foreground">
                <span>Contas selecionadas:</span>
                <strong className="text-foreground">
                  {selectedIds.length}
                </strong>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Total Bruto (NFS-e):</span>
                <strong className="text-foreground">
                  R$ {toBRLDecimal(batchSummary.gross.toFixed(2))}
                </strong>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Retenções Aplicadas:</span>
                <strong className="text-amber-600 dark:text-amber-400">
                  - R$ {toBRLDecimal(batchSummary.appliedRetentions.toFixed(2))}
                </strong>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5">
                <span className="font-semibold text-foreground">
                  Líquido Previsto (Banco):
                </span>
                <strong className="text-primary font-semibold text-sm">
                  R$ {toBRLDecimal(batchSummary.netBank.toFixed(2))}
                </strong>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-muted/30 border border-border">
              <Checkbox
                id="batchIgnoreRetentions"
                checked={batchIgnoreRetentions}
                onCheckedChange={(checked) =>
                  setBatchIgnoreRetentions(Boolean(checked))
                }
                className="mt-0.5"
              />
              <label
                htmlFor="batchIgnoreRetentions"
                className="text-xs leading-snug cursor-pointer select-none"
              >
                <span className="font-semibold text-foreground block">
                  Sem retenções (tomador pagou o bruto integral)
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Zera as retenções efetivas deste lote e registra o valor bruto
                  integral como recebido no banco.
                </span>
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-muted-foreground" /> Data
                do Recebimento
              </label>
              <Input
                type="date"
                value={batchPaymentDate}
                onChange={(e) => setBatchPaymentDate(e.target.value)}
                className="h-9 border-border rounded-lg text-xs tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Observações (Opcional)
              </label>
              <Input
                placeholder="Ex: Baixa completa em lote..."
                value={batchObservations}
                onChange={(e) => setBatchObservations(e.target.value)}
                className="h-9 border-border rounded-lg text-xs"
              />
            </div>
          </div>

          <DialogFooter className="flex gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBatchPayDialog(false)}
              disabled={isBatchProcessing}
              className="h-9 rounded-lg text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmBatchPay}
              disabled={isBatchProcessing}
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-semibold"
            >
              {isBatchProcessing ? (
                <>
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                  Processando...
                </>
              ) : (
                `Confirmar Baixa (${selectedIds.length})`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmação de Exclusão de Baixas */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-destructive flex items-center gap-2">
              <AlertTriangle className="size-4 text-destructive" />
              Excluir Baixas
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Tem certeza que deseja excluir todas as baixas (parcelas) das{" "}
              {selectedIds.length} conta(s) a receber selecionada(s)? As contas
              retornarão ao status Pendente.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex gap-2 sm:justify-end pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isBatchProcessing}
              className="h-9 rounded-lg text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmDeleteInstallments}
              disabled={isBatchProcessing}
              className="h-9 rounded-lg text-xs font-semibold"
            >
              {isBatchProcessing ? (
                <>
                  <Loader2 className="size-3.5 mr-1.5 animate-spin" />
                  Excluindo baixas...
                </>
              ) : (
                "Confirmar Exclusão de Baixas"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sheet Lateral de Registro de Recebimento */}
      <Sheet
        open={showPaymentForm && !!selectedReceivable}
        onOpenChange={(open) => {
          if (!open) setShowPaymentForm(false);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <Wallet className="size-3.5" />
              </div>
              Registrar Recebimento — NF #{selectedReceivable?.document}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {selectedReceivable?.client_name} · Informe o valor recebido no banco e as retenções efetivas praticadas.
            </SheetDescription>
          </SheetHeader>

          {selectedReceivable && (
            <ReceivableForm
              receivable={selectedReceivable}
              remainingAmount={
                getReceivableSummary(selectedReceivable).remainingGross
              }
              onSave={handleSavePayment}
              onCancel={() => setShowPaymentForm(false)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Sheet Lateral de Histórico */}
      {showHistory && selectedReceivable && (
        <HistoryDialog
          receivable={selectedReceivable}
          installments={selectedReceivable.installments || []}
          onCancel={() => setShowHistory(false)}
          onDelete={handleInstallmentDelete}
        />
      )}
    </div>
  );
}
