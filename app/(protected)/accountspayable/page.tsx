"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useDeferredValue,
} from "react";
import { PaymentForm } from "@/components/payable/paymentform";
import { HistoryDialog } from "@/components/payable/historydialog";
import {
  PayableCalculated,
  PayableItem,
} from "@/components/payable/payableitem";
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
import { StatusBadge } from "@/components/coss/status-badge";
import { EmptyState, LinearList } from "@/components/coss/linear-list";
import {
  Search,
  RotateCcw,
  ArrowDownFromLine,
  Banknote,
  CheckCheck,
  Trash2,
  AlertTriangle,
  Loader2,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Building2,
  CheckCircle2,
} from "lucide-react";
import { format } from "date-fns";
import { AccountsPayable } from "@/src/types/payment";
import { AccountsPayableStatus } from "@/src/types/enums";
import { formatDate, round2, toBRLDecimal } from "@/lib/utils";
import { useRole } from "@/hooks/useRole";
import { toast } from "sonner";

type StatusFilter = "all" | "authorized" | "waiting_client" | "partial" | "paid";
type BadgeTone = "emerald" | "amber" | "rose" | "sky" | "slate";

const STATUS_CONFIG: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pendente", tone: "amber" },
  partially_paid: { label: "Parcialmente Pago", tone: "sky" },
  paid: { label: "Pago", tone: "emerald" },
  overdue: { label: "Vencido", tone: "rose" },
  cancelled: { label: "Cancelado", tone: "slate" },
};

function toIsoDate(d: Date) {
  return d.toISOString().split("T")[0];
}

function computePayableCalculated(acc: AccountsPayable): PayableCalculated {
  const totalPaid = round2(
    (acc.installments || []).reduce((sum, i) => sum + Number(i.amount_paid || 0), 0)
  );
  const totalDiscount = round2(
    (acc.installments || []).reduce((sum, i) => sum + Number(i.discount || 0), 0)
  );
  const remainingAmount = round2(
    Math.max(0, Number(acc.amount || 0) - totalPaid - totalDiscount)
  );

  const receivable = acc.invoice?.accounts_receivable as any;
  let receivableStatus: "pending" | "partially_paid" | "paid" = "pending";

  if (receivable) {
    if (receivable.status === "paid") {
      receivableStatus = "paid";
    } else if (receivable.status === "partially_paid") {
      receivableStatus = "partially_paid";
    } else if ((receivable.installments?.length ?? 0) > 0) {
      const recSettled = (receivable.installments || []).reduce(
        (sum: number, inst: any) =>
          sum +
          Number(
            inst.retention?.gross_settled ??
              Number(inst.amount_paid || 0) + Number(inst.discount || 0)
          ),
        0
      );
      if (recSettled >= Number(receivable.amount || 0) - 0.01) {
        receivableStatus = "paid";
      } else if (recSettled > 0) {
        receivableStatus = "partially_paid";
      }
    }
  }

  const isAuthorizedForPayout =
    acc.status !== "paid" &&
    acc.status !== "cancelled" &&
    (receivableStatus === "paid" || receivableStatus === "partially_paid");

  return {
    receivableStatus,
    isAuthorizedForPayout,
    totalPaid,
    totalDiscount,
    remainingAmount,
  };
}

export default function AccountsPayablePage() {
  const [payables, setPayables] = useState<AccountsPayable[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedPayable, setSelectedPayable] =
    useState<AccountsPayable | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Filtros
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [inputValue, setInputValue] = useState("");
  const deferredSearch = useDeferredValue(inputValue);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const role = useRole();

  // Paginação independente para cada lista
  const [pageSize, setPageSize] = useState(50);
  const [authPage, setAuthPage] = useState(1);
  const [otherPage, setOtherPage] = useState(1);

  // Seleção múltipla e ações em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBatchPayDialog, setShowBatchPayDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [batchPaymentDate, setBatchPaymentDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [batchObservations, setBatchObservations] = useState("");
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);

  const loadPayable = useCallback(async (start?: string, end?: string) => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId");
      setSelectedCompanyId(companyId);

      if (!companyId) {
        setPayables([]);
        setIsLoading(false);
        return;
      }

      const params = new URLSearchParams({ companyId });
      if (start) params.set("startDate", start);
      if (end) params.set("endDate", end);

      const res = await fetch(`/api/accountspayable?${params.toString()}`);
      if (!res.ok) throw new Error("Erro ao carregar contas a pagar.");
      const data = await res.json();

      const resPayables: AccountsPayable[] = Array.isArray(data?.accounts)
        ? data.accounts
        : [];

      const enriched: AccountsPayable[] = resPayables.map((r) => ({
        ...r,
        professional_name:
          r.professional?.name || "Profissional não encontrado",
        client_name: r.invoice?.client?.name || "Cliente não encontrado",
      }));

      setPayables(enriched);
    } catch (err) {
      console.error("Erro ao carregar contas a pagar:", err);
      toast.error("Erro ao carregar contas a pagar.");
      setPayables([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayable(startDate, endDate);
  }, [loadPayable, startDate, endDate]);

  // Pré-processamento único
  const processedPayables = useMemo(() => {
    return payables.map((acc) => {
      const dateStr =
        typeof acc.due_date === "string"
          ? acc.due_date.split("T")[0]
          : new Date(acc.due_date).toISOString().split("T")[0];
      const calculated = computePayableCalculated(acc);
      const status = STATUS_CONFIG[acc.status] || {
        label: "Desconhecido",
        tone: "slate" as BadgeTone,
      };

      return {
        acc,
        calculated,
        status,
        _search: [
          acc.professional_name,
          acc.document,
          acc.client_name,
          status.label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        _amountStr: acc.amount.toFixed(2),
        _dateStr: dateStr,
      };
    });
  }, [payables]);

  // Base filtrada por busca de texto e período (sem o filtro de status)
  const contextFilteredPayables = useMemo(() => {
    const term = deferredSearch.toLowerCase().trim();
    const normalizedAmountTerm = term.replace(",", ".");

    return processedPayables.filter((item) => {
      const matchesSearch =
        !term ||
        item._search.includes(term) ||
        item._amountStr.includes(normalizedAmountTerm);

      const matchesDate =
        (!startDate || item._dateStr >= startDate) &&
        (!endDate || item._dateStr <= endDate);

      return matchesSearch && matchesDate;
    });
  }, [processedPayables, deferredSearch, startDate, endDate]);

  // Contadores para filtros considerando todo o contexto (texto + período)
  const counts = useMemo(() => {
    let authorized = 0;
    let waitingClient = 0;
    let partial = 0;
    let paid = 0;

    for (const item of contextFilteredPayables) {
      if (item.calculated.isAuthorizedForPayout) authorized += 1;
      else if (item.acc.status !== "paid" && item.acc.status !== "cancelled")
        waitingClient += 1;

      if (item.acc.status === "partially_paid") partial += 1;
      if (item.acc.status === "paid") paid += 1;
    }

    return {
      all: contextFilteredPayables.length,
      authorized,
      waitingClient,
      partial,
      paid,
    };
  }, [contextFilteredPayables]);

  const filteredItems = useMemo(() => {
    return contextFilteredPayables.filter((item) => {
      if (
        statusFilter === "authorized" &&
        !item.calculated.isAuthorizedForPayout
      )
        return false;
      if (
        statusFilter === "waiting_client" &&
        (item.calculated.isAuthorizedForPayout ||
          item.acc.status === "paid" ||
          item.acc.status === "cancelled")
      )
        return false;
      if (
        statusFilter === "partial" &&
        item.acc.status !== "partially_paid"
      )
        return false;
      if (statusFilter === "paid" && item.acc.status !== "paid") return false;

      return true;
    });
  }, [contextFilteredPayables, statusFilter]);

  // Separação em duas listas: Autorizados (recebidos do cliente e pendentes de repasse) vs Demais
  const authorizedItems = useMemo(
    () =>
      filteredItems.filter((item) => item.calculated.isAuthorizedForPayout),
    [filteredItems]
  );

  const otherItems = useMemo(
    () =>
      filteredItems.filter((item) => !item.calculated.isAuthorizedForPayout),
    [filteredItems]
  );

  // Resetar páginas ao alterar filtros
  useEffect(() => {
    setAuthPage(1);
    setOtherPage(1);
  }, [deferredSearch, statusFilter, startDate, endDate, pageSize]);

  // KPIs
  const kpis = useMemo(() => {
    let totalAmount = 0;
    let authorizedAmount = 0;
    let totalPaid = 0;
    let waitingClientAmount = 0;

    for (const item of filteredItems) {
      totalAmount += item.acc.amount;
      totalPaid += item.calculated.totalPaid;
      if (item.calculated.isAuthorizedForPayout) {
        authorizedAmount += item.calculated.remainingAmount;
      } else if (item.acc.status !== "paid" && item.acc.status !== "cancelled") {
        waitingClientAmount += item.calculated.remainingAmount;
      }
    }

    return {
      totalAmount: round2(totalAmount),
      authorizedAmount: round2(authorizedAmount),
      totalPaid: round2(totalPaid),
      waitingClientAmount: round2(waitingClientAmount),
    };
  }, [filteredItems]);

  // Paginação da Lista 1 (Autorizados)
  const authTotalPages = Math.max(
    1,
    Math.ceil(authorizedItems.length / pageSize)
  );
  const safeAuthPage = Math.min(authPage, authTotalPages);
  const paginatedAuthItems = useMemo(() => {
    const startIdx = (safeAuthPage - 1) * pageSize;
    return authorizedItems.slice(startIdx, startIdx + pageSize);
  }, [authorizedItems, safeAuthPage, pageSize]);

  // Paginação da Lista 2 (Demais)
  const otherTotalPages = Math.max(
    1,
    Math.ceil(otherItems.length / pageSize)
  );
  const safeOtherPage = Math.min(otherPage, otherTotalPages);
  const paginatedOtherItems = useMemo(() => {
    const startIdx = (safeOtherPage - 1) * pageSize;
    return otherItems.slice(startIdx, startIdx + pageSize);
  }, [otherItems, safeOtherPage, pageSize]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const authPageIds = useMemo(
    () =>
      paginatedAuthItems
        .map((i) => i.acc.id)
        .filter((id): id is string => Boolean(id)),
    [paginatedAuthItems]
  );
  const allAuthPageSelected =
    authPageIds.length > 0 && authPageIds.every((id) => selectedIdSet.has(id));

  const otherPageIds = useMemo(
    () =>
      paginatedOtherItems
        .map((i) => i.acc.id)
        .filter((id): id is string => Boolean(id)),
    [paginatedOtherItems]
  );
  const allOtherPageSelected =
    otherPageIds.length > 0 &&
    otherPageIds.every((id) => selectedIdSet.has(id));

  const toggleIds = (ids: string[], allSelected: boolean) => {
    if (allSelected) {
      const idSet = new Set(ids);
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleOpenPayment = useCallback((payable: AccountsPayable) => {
    setSelectedPayable(payable);
    setShowPaymentForm(true);
  }, []);

  const handleOpenHistory = useCallback((payable: AccountsPayable) => {
    setSelectedPayable(payable);
    setShowHistory(true);
  }, []);

  const handleSavePayment = async (paymentData: Omit<any, "id">) => {
    const res = await fetch(`/api/accountspayable`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(paymentData),
    });
    const createdInstallment = await res.json();
    if (!res.ok) {
      throw new Error(
        createdInstallment?.error || "Erro ao registrar pagamento"
      );
    }

    setPayables((prev) =>
      prev.map((p) => {
        if (p.id !== paymentData.accounts_payable_id) return p;

        const updatedInstallments = [
          ...(p.installments || []),
          createdInstallment,
        ];
        const totalPaid = round2(
          updatedInstallments.reduce((sum, i) => sum + i.amount_paid, 0)
        );
        const totalDiscount = round2(
          updatedInstallments.reduce((sum, i) => sum + (i.discount || 0), 0)
        );

        let newStatus: AccountsPayableStatus = p.status;
        if (totalPaid <= 0.009) newStatus = "pending";
        else if (totalPaid + totalDiscount < round2(p.amount - 0.01))
          newStatus = "partially_paid";
        else newStatus = "paid";

        return {
          ...p,
          installments: updatedInstallments,
          status: newStatus,
        };
      })
    );

    toast.success("Repasse registrado com sucesso!");
    setShowPaymentForm(false);
    setSelectedPayable(null);
  };

  const handleInstallmentDelete = async (installmentId: string) => {
    try {
      const res = await fetch(
        `/api/accountspayable/installments/${installmentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Erro ao excluir parcela");

      setPayables((prev) =>
        prev.map((p) => {
          if (!p.installments?.some((i) => i.id === installmentId)) return p;

          const updatedInstallments = p.installments.filter(
            (i) => i.id !== installmentId
          );
          const totalPaid = round2(
            updatedInstallments.reduce((sum, i) => sum + i.amount_paid, 0)
          );
          const totalDiscount = round2(
            updatedInstallments.reduce((sum, i) => sum + (i.discount || 0), 0)
          );

          let newStatus: AccountsPayableStatus = p.status;
          if (totalPaid <= 0.009) newStatus = "pending";
          else if (totalPaid + totalDiscount < round2(p.amount - 0.01))
            newStatus = "partially_paid";
          else newStatus = "paid";

          return {
            ...p,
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

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const selectedPayables = useMemo(
    () => payables.filter((p) => Boolean(p.id && selectedIdSet.has(p.id))),
    [payables, selectedIdSet]
  );

  const totalSelectedAmount = useMemo(
    () => round2(selectedPayables.reduce((sum, p) => sum + p.amount, 0)),
    [selectedPayables]
  );

  const handleOpenBatchPay = () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedPayables.some(
      (p) =>
        p.status !== "pending" ||
        (p.installments && p.installments.length > 0)
    );
    if (hasInvalid) {
      toast.error("Selecione apenas Contas em aberto.");
      return;
    }
    setShowBatchPayDialog(true);
  };

  const handleOpenBatchDelete = () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedPayables.some(
      (p) =>
        p.status !== "paid" || !p.installments || p.installments.length === 0
    );
    if (hasInvalid) {
      toast.error("Você está tentando excluir contas que não possuem baixas.");
      return;
    }
    setShowDeleteDialog(true);
  };

  const handleConfirmBatchPay = async () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedPayables.some(
      (p) =>
        p.status !== "pending" ||
        (p.installments && p.installments.length > 0)
    );
    if (hasInvalid) {
      toast.error("Selecione apenas Contas em aberto.");
      setShowBatchPayDialog(false);
      return;
    }

    setIsBatchProcessing(true);
    try {
      const res = await fetch("/api/accountspayable/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pay",
          ids: selectedIds,
          payment_date: batchPaymentDate,
          observations: batchObservations,
        }),
      });

      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Erro ao baixar contas em lote");

      toast.success(`${data.count} conta(s) a pagar baixada(s) com sucesso!`);
      setShowBatchPayDialog(false);
      setSelectedIds([]);
      await loadPayable(startDate, endDate);
    } catch (err: any) {
      console.error("Erro ao baixar em lote:", err);
      toast.error(err.message || "Falha na baixa em lote");
    } finally {
      setIsBatchProcessing(false);
    }
  };

  const handleConfirmDeleteInstallments = async () => {
    if (selectedIds.length === 0) return;
    const hasInvalid = selectedPayables.some(
      (p) =>
        p.status !== "paid" || !p.installments || p.installments.length === 0
    );
    if (hasInvalid) {
      toast.error("Você está tentando excluir contas que não possuem baixas.");
      setShowDeleteDialog(false);
      return;
    }

    setIsBatchProcessing(true);
    try {
      const res = await fetch("/api/accountspayable/batch", {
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
        `Baixas de ${selectedIds.length} conta(s) a pagar excluídas com sucesso!`
      );
      setShowDeleteDialog(false);
      setSelectedIds([]);
      await loadPayable(startDate, endDate);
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

    const sanitizeCsv = (v?: string | null) =>
      String(v || "")
        .replace(/[;\r\n]+/g, " ")
        .trim();

    const headers = [
      "Profissional",
      "Documento (NFS-e)",
      "Data de Emissao",
      "Status da Conta",
      "Repasse Autorizado",
      "Parcela N",
      "Data de Baixa (Parcela)",
      "Valor Pago (R$)",
      "Desconto (R$)",
      "Observações",
      "Tomador do Serviço",
    ];

    const rows = filteredItems.flatMap(({ acc, calculated, status }) => {
      const authLabel = calculated.isAuthorizedForPayout ? "Sim" : "Não";

      if (!acc.installments || acc.installments.length === 0) {
        return [
          [
            sanitizeCsv(acc.professional_name),
            sanitizeCsv(acc.document),
            formatDate(acc.due_date),
            status.label,
            authLabel,
            "",
            "",
            toBRLDecimal(acc.amount.toFixed(2)),
            "",
            "",
            sanitizeCsv(acc.client_name),
          ].join(";"),
        ];
      }

      return acc.installments.map((inst, index) =>
        [
          sanitizeCsv(acc.professional_name),
          sanitizeCsv(acc.document),
          formatDate(acc.due_date),
          status.label,
          authLabel,
          index + 1,
          formatDate(inst.payment_date),
          toBRLDecimal(inst.amount_paid?.toFixed(2) || "0.00"),
          toBRLDecimal((inst.discount || 0).toFixed(2)),
          sanitizeCsv(inst.observations),
          sanitizeCsv(acc.client_name),
        ].join(";")
      );
    });

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `Contas_a_Pagar_${format(new Date(), "ddMMyyyy")}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedPayableRemaining = useMemo(() => {
    if (!selectedPayable) return 0;
    return computePayableCalculated(selectedPayable).remainingAmount;
  }, [selectedPayable]);

  if (!selectedCompanyId && !isLoading) {
    return (
      <div className="py-10">
        <Frame>
          <FramePanel>
            <EmptyState
              icon={<Building2 className="size-5" />}
              title="Nenhuma empresa selecionada"
              description="Selecione uma empresa na barra superior para gerenciar as contas a pagar."
            />
          </FramePanel>
        </Frame>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Financeiro & Repasses"
        title="Contas a Pagar"
        description="Gerencie repasses aos profissionais, separando automaticamente os títulos já recebidos do cliente (autorizados para repasse)."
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

      {/* KPIs em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-border">
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Total no Período
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
                R$ {toBRLDecimal(kpis.totalAmount.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Autorizados p/ Repasse ({authorizedItems.length})
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(kpis.authorizedAmount.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Já Repassado
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-foreground tabular-nums">
                R$ {toBRLDecimal(kpis.totalPaid.toFixed(2))}
              </p>
            </div>
            <div className="p-4 space-y-1">
              <span className="text-xs text-muted-foreground">
                Aguardando Cliente
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                R$ {toBRLDecimal(kpis.waitingClientAmount.toFixed(2))}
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
              placeholder="Buscar por profissional, tomador, documento NFS-e ou valor..."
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
              Todos ({counts.all})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "authorized" ? "default" : "outline"}
              onClick={() => setStatusFilter("authorized")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Autorizados ({counts.authorized})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={
                statusFilter === "waiting_client" ? "default" : "outline"
              }
              onClick={() => setStatusFilter("waiting_client")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Aguard. Cliente ({counts.waitingClient})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "partial" ? "default" : "outline"}
              onClick={() => setStatusFilter("partial")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Parcial ({counts.partial})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={statusFilter === "paid" ? "default" : "outline"}
              onClick={() => setStatusFilter("paid")}
              className="h-8 text-xs font-medium tabular-nums"
            >
              Pagos ({counts.paid})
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
              Total:{" "}
              <strong className="text-foreground">
                R$ {toBRLDecimal(totalSelectedAmount.toFixed(2))}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              size="sm"
              onClick={handleOpenBatchPay}
              disabled={role !== "admin"}
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-semibold h-8"
            >
              <CheckCheck className="size-3.5 mr-1.5" />
              Baixar Selecionadas ({selectedIds.length})
            </Button>

            <Button
              variant="destructive"
              size="sm"
              onClick={handleOpenBatchDelete}
              disabled={role !== "admin"}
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

      {/* LISTA 1: Repasses Autorizados (Cliente já pagou, repasse pendente) */}
      {(statusFilter === "all" ||
        statusFilter === "authorized" ||
        statusFilter === "partial") && (
        <Frame className="border-primary/30">
          <FrameHeader>
            <div className="flex items-center gap-3">
              {authPageIds.length > 0 && (
                <Checkbox
                  checked={allAuthPageSelected}
                  onCheckedChange={() =>
                    toggleIds(authPageIds, allAuthPageSelected)
                  }
                  aria-label="Selecionar página de repasses autorizados"
                  className="cursor-pointer"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-primary" />
                  <FrameTitle>
                    Repasses Autorizados (Recebidos do Cliente)
                  </FrameTitle>
                  <StatusBadge tone="emerald" className="tabular-nums">
                    {authorizedItems.length}
                  </StatusBadge>
                </div>
                <FrameDescription>
                  Títulos cujo Contas a Receber já teve baixa e estão liberados para repasse ao profissional
                </FrameDescription>
              </div>
            </div>

            {authorizedItems.length > 0 && (
              <span className="text-xs font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(kpis.authorizedAmount.toFixed(2))}
              </span>
            )}
          </FrameHeader>

          <FramePanel className="overflow-hidden">
            {isLoading ? (
              <div className="divide-y divide-border">
                {Array.from({ length: 3 }).map((_, i) => (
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
            ) : paginatedAuthItems.length === 0 ? (
              <EmptyState
                className="py-8"
                icon={<CheckCircle2 className="size-5 text-primary" />}
                title="Nenhum repasse pendente autorizado"
                description="Todos os títulos já recebidos de clientes foram repassados ou não há novas baixas no período."
              />
            ) : (
              <LinearList>
                {paginatedAuthItems.map(({ acc, calculated, status }) => (
                  <PayableItem
                    key={acc.id}
                    acc={acc}
                    calculated={calculated}
                    status={status}
                    role={role}
                    onOpenPayment={handleOpenPayment}
                    onOpenHistory={handleOpenHistory}
                    isSelected={Boolean(acc.id && selectedIdSet.has(acc.id))}
                    onToggleSelect={handleToggleSelect}
                  />
                ))}
              </LinearList>
            )}
          </FramePanel>

          {!isLoading && authorizedItems.length > 0 && (
            <FrameFooter className="flex-wrap gap-3">
              <span className="tabular-nums">
                Página{" "}
                <strong className="text-foreground">{safeAuthPage}</strong> de{" "}
                <strong className="text-foreground">{authTotalPages}</strong> (
                {authorizedItems.length} autorizado(s))
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeAuthPage <= 1}
                  onClick={() => setAuthPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-lg text-xs"
                >
                  <ChevronLeft className="size-3.5 mr-1" />
                  Anterior
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeAuthPage >= authTotalPages}
                  onClick={() =>
                    setAuthPage((p) => Math.min(authTotalPages, p + 1))
                  }
                  className="h-7 px-2.5 rounded-lg text-xs"
                >
                  Próxima
                  <ChevronRight className="size-3.5 ml-1" />
                </Button>
              </div>
            </FrameFooter>
          )}
        </Frame>
      )}

      {/* LISTA 2: Demais Contas a Pagar (Aguardando Cliente ou Já Pagas) */}
      {statusFilter !== "authorized" && (
        <Frame>
          <FrameHeader>
            <div className="flex items-center gap-3">
              {otherPageIds.length > 0 && (
                <Checkbox
                  checked={allOtherPageSelected}
                  onCheckedChange={() =>
                    toggleIds(otherPageIds, allOtherPageSelected)
                  }
                  aria-label="Selecionar página de demais contas a pagar"
                  className="cursor-pointer"
                />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <FrameTitle>
                    Demais Contas a Pagar (Aguardando Cliente / Concluídas)
                  </FrameTitle>
                  <StatusBadge tone="slate" className="tabular-nums">
                    {otherItems.length}
                  </StatusBadge>
                </div>
                <FrameDescription>
                  Repasses ainda aguardando liquidação do tomador ou já pagos ao profissional
                </FrameDescription>
              </div>
            </div>
          </FrameHeader>

          <FramePanel className="overflow-hidden">
            {isLoading ? (
              <div className="divide-y divide-border">
                {Array.from({ length: 5 }).map((_, i) => (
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
            ) : paginatedOtherItems.length === 0 ? (
              <EmptyState
                className="py-10"
                icon={<Banknote className="size-5" />}
                title="Nenhuma conta encontrada nesta lista"
                description="Ajuste os filtros de período, busca ou status."
              />
            ) : (
              <LinearList>
                {paginatedOtherItems.map(({ acc, calculated, status }) => (
                  <PayableItem
                    key={acc.id}
                    acc={acc}
                    calculated={calculated}
                    status={status}
                    role={role}
                    onOpenPayment={handleOpenPayment}
                    onOpenHistory={handleOpenHistory}
                    isSelected={Boolean(acc.id && selectedIdSet.has(acc.id))}
                    onToggleSelect={handleToggleSelect}
                  />
                ))}
              </LinearList>
            )}
          </FramePanel>

          {!isLoading && otherItems.length > 0 && (
            <FrameFooter className="flex-wrap gap-3">
              <span className="tabular-nums">
                Página{" "}
                <strong className="text-foreground">{safeOtherPage}</strong> de{" "}
                <strong className="text-foreground">{otherTotalPages}</strong> (
                {otherItems.length} registro(s))
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeOtherPage <= 1}
                  onClick={() => setOtherPage((p) => Math.max(1, p - 1))}
                  className="h-7 px-2.5 rounded-lg text-xs"
                >
                  <ChevronLeft className="size-3.5 mr-1" />
                  Anterior
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safeOtherPage >= otherTotalPages}
                  onClick={() =>
                    setOtherPage((p) => Math.min(otherTotalPages, p + 1))
                  }
                  className="h-7 px-2.5 rounded-lg text-xs"
                >
                  Próxima
                  <ChevronRight className="size-3.5 ml-1" />
                </Button>
              </div>
            </FrameFooter>
          )}
        </Frame>
      )}

      {/* Dialog de Confirmação de Baixa em Lote */}
      <Dialog open={showBatchPayDialog} onOpenChange={setShowBatchPayDialog}>
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <CheckCheck className="size-4 text-primary" />
              Baixar Contas em Lote
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Você está prestes a registrar o pagamento integral das contas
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
              <div className="flex justify-between border-t border-border pt-1.5">
                <span className="font-semibold text-foreground">
                  Valor Total a Repassar:
                </span>
                <strong className="text-primary font-semibold text-sm">
                  R$ {toBRLDecimal(totalSelectedAmount.toFixed(2))}
                </strong>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-muted-foreground" /> Data
                do Pagamento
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
                placeholder="Ex: Repasse em lote..."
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
              {selectedIds.length} conta(s) a pagar selecionada(s)? As contas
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

      {/* Sheet Lateral de Pagamento Individual */}
      <Sheet
        open={showPaymentForm && !!selectedPayable}
        onOpenChange={(open) => {
          if (!open) setShowPaymentForm(false);
        }}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl p-0 flex flex-col bg-background border-l border-border"
        >
          <SheetHeader className="px-6 py-4 border-b border-border bg-muted/40 shrink-0">
            <SheetTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <div className="size-7 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center">
                <Banknote className="size-3.5" />
              </div>
              Registrar Repasse — NF #{selectedPayable?.document}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {selectedPayable?.professional_name} · {selectedPayable?.client_name}
            </SheetDescription>
          </SheetHeader>

          {selectedPayable && (
            <PaymentForm
              payable={selectedPayable}
              remainingAmount={selectedPayableRemaining}
              onSave={handleSavePayment}
              onCancel={() => setShowPaymentForm(false)}
            />
          )}
        </SheetContent>
      </Sheet>

      {/* Sheet Lateral de Histórico */}
      {showHistory && selectedPayable && (
        <HistoryDialog
          payable={selectedPayable}
          installments={selectedPayable.installments || []}
          onCancel={() => setShowHistory(false)}
          onDelete={handleInstallmentDelete}
          role={role}
        />
      )}
    </div>
  );
}
