"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  RefreshCw,
  Receipt,
  TrendingUp,
  TrendingDown,
  Percent,
  AlertTriangle,
  FileWarning,
  ShieldAlert,
  CheckCircle2,
  Users,
  Stethoscope,
  Clock,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Frame,
  FrameDescription,
  FrameFooter,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { Toolbar, ToolbarGroup, ToolbarSeparator } from "@/components/coss/group";
import { PageHeader } from "@/components/coss/page-header";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { toBRLDecimal } from "@/lib/utils";

interface DashboardResponse {
  companies: Array<{ id: string; name: string; fantasy_name?: string | null }>;
  financialData: {
    totalReceivable: number;
    totalPayable: number;
    openPayablesCount: number;
    monthlyRevenue: number;
    previousMonthRevenue: number;
    avgLast6MonthsRevenue: number;
    revenueGrowthPercent: number;
    adminFees: number;
    overdueCount: number;
    overdueAmount: number;
    totalClients: number;
    totalProfessionals: number;
  };
  alerts: {
    draftInvoicesCount: number;
    rejectedInvoicesCount: number;
    retentionDivergenceCount: number;
    expiringCompanyCerts: Array<{ id: string; name: string; validTo: string }>;
    expiringProfCerts: Array<{ id: string; name: string; validTo: string }>;
    topOverdue: Array<{
      id: string;
      document: string;
      clientName: string;
      dueDate: string;
      daysOverdue: number;
      amount: number;
    }>;
  };
}

const fmtCurrency = (v?: number) =>
  `R$ ${toBRLDecimal(Number(v || 0).toFixed(2))}`;

const formatUTCShortDate = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(
    d.getUTCMonth() + 1
  ).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

export default function AdminDashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [selectedCompanyName, setSelectedCompanyName] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const savedCompanyId = localStorage.getItem("selectedCompanyId") || "";
      const res = await fetch(`/api/dashboard?companyId=${savedCompanyId}`);
      if (!res.ok) throw new Error("Falha ao carregar painel");
      const payload = (await res.json()) as DashboardResponse;

      setData(payload);
      const current =
        payload.companies?.find((c) => c.id === savedCompanyId) ??
        payload.companies?.[0];
      setSelectedCompanyName(
        current?.fantasy_name || current?.name || "Empresa Ativa"
      );
      setLastUpdated(format(new Date(), "HH:mm", { locale: ptBR }));
    } catch (error) {
      console.error("Erro ao carregar dados do Painel:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between items-end">
          <div className="space-y-2">
            <div className="h-3 w-28 bg-muted rounded" />
            <div className="h-7 w-64 bg-muted rounded" />
          </div>
          <div className="h-9 w-36 bg-muted rounded-lg" />
        </div>
        <div className="h-12 bg-muted/70 rounded-xl" />
        <div className="h-32 bg-muted/70 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-muted/70 rounded-2xl" />
          <div className="h-80 bg-muted/70 rounded-2xl" />
        </div>
      </div>
    );
  }

  const fin = data?.financialData;
  const alerts = data?.alerts;
  const growth = fin?.revenueGrowthPercent ?? 0;
  const isGrowthPositive = growth >= 0;
  const totalExpiringCerts =
    (alerts?.expiringCompanyCerts?.length ?? 0) +
    (alerts?.expiringProfCerts?.length ?? 0);

  return (
    <div className="space-y-6 pb-8">
      {/* Cabeçalho limpo estilo coss.com/ui */}
      <PageHeader
        eyebrow="Visão Executiva"
        title={`Painel · ${selectedCompanyName}`}
        description="Resumo financeiro do mês, atalhos operacionais e pendências que exigem ação imediata."
        actions={
          <>
            {lastUpdated && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums px-2.5 py-1.5 rounded-lg bg-card border border-border">
                <Clock className="size-3.5 text-primary" />
                {lastUpdated}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadData}
              className="h-9 rounded-lg border-border bg-card hover:bg-muted text-xs font-medium"
            >
              <RefreshCw className="size-3.5 mr-1.5" />
              Atualizar
            </Button>
            <Button
              asChild
              size="sm"
              className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-2xs"
            >
              <Link href="/analytics">
                <BarChart3 className="size-3.5 mr-1.5" />
                Ver Analytics
                <ArrowRight className="size-3.5 ml-1.5" />
              </Link>
            </Button>
          </>
        }
      />

      {/* Toolbar de Atalhos Rápidos */}
      <Toolbar className="justify-between">
        <ToolbarGroup>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-2">
            Atalhos
          </span>
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="h-8 rounded-lg text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Link href="/invoices">
              <Receipt className="size-3.5 mr-1.5 text-primary" />
              Notas Fiscais
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="h-8 rounded-lg text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Link href="/accountsreceivable">
              <TrendingUp className="size-3.5 mr-1.5 text-primary" />
              Contas a Receber
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="h-8 rounded-lg text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Link href="/accountspayable">
              <TrendingDown className="size-3.5 mr-1.5 text-primary" />
              Contas a Pagar
            </Link>
          </Button>
          <ToolbarSeparator />
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="h-8 rounded-lg text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
          >
            <Link href="/taxes">
              <Percent className="size-3.5 mr-1.5 text-primary" />
              Projeção de Impostos
            </Link>
          </Button>
        </ToolbarGroup>

        <div className="hidden md:flex items-center gap-4 px-2 text-xs text-muted-foreground tabular-nums">
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <Users className="size-3.5 text-primary" />
            <span>
              <strong className="text-foreground">{fin?.totalClients ?? 0}</strong>{" "}
              clientes
            </span>
          </Link>
          <Link
            href="/professionals"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <Stethoscope className="size-3.5 text-primary" />
            <span>
              <strong className="text-foreground">
                {fin?.totalProfessionals ?? 0}
              </strong>{" "}
              profissionais
            </span>
          </Link>
        </div>
      </Toolbar>

      {/* Frame Unificado: 4 Indicadores Financeiros Principais */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
            {/* KPI 1: Faturamento do Mês */}
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Faturamento do Mês
                </span>
                <StatusBadge
                  tone={isGrowthPositive ? "emerald" : "amber"}
                  className="tabular-nums"
                >
                  {isGrowthPositive ? (
                    <ArrowUpRight className="size-3" />
                  ) : (
                    <ArrowDownRight className="size-3" />
                  )}
                  {growth > 0 ? "+" : ""}
                  {growth.toFixed(1)}%
                </StatusBadge>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {fmtCurrency(fin?.monthlyRevenue)}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Mês anterior: {fmtCurrency(fin?.previousMonthRevenue)}
              </p>
            </div>

            {/* KPI 2: Contas a Receber em Aberto */}
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  A Receber (Saldo Bruto)
                </span>
                {(fin?.overdueCount ?? 0) > 0 ? (
                  <StatusBadge tone="rose" dot>
                    {fin?.overdueCount} vencido(s)
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="emerald" dot>
                    Em dia
                  </StatusBadge>
                )}
              </div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {fmtCurrency(fin?.totalReceivable)}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Vencidos: {fmtCurrency(fin?.overdueAmount)}
              </p>
            </div>

            {/* KPI 3: Contas a Pagar em Aberto */}
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Repasses a Pagar
                </span>
                <StatusBadge tone="slate">
                  {fin?.openPayablesCount ?? 0} em aberto
                </StatusBadge>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {fmtCurrency(fin?.totalPayable)}
              </p>
              <p className="text-xs text-muted-foreground">
                Líquido a repassar aos profissionais
              </p>
            </div>

            {/* KPI 4: Taxa Administrativa do Mês */}
            <div className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Taxa Administrativa (Mês)
                </span>
                <StatusBadge tone="emerald">Receita Líq.</StatusBadge>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-primary tabular-nums">
                {fmtCurrency(fin?.adminFees)}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Média fat. 6m: {fmtCurrency(fin?.avgLast6MonthsRevenue)}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Seção Principal em 2 Colunas: Atenção Financeira × Pendências Operacionais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Coluna 1: Títulos Vencidos (Lista estilo Linear) */}
        <Frame>
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <ShieldAlert className="size-4 text-rose-500" />
                Títulos Vencidos (Prioridade)
              </FrameTitle>
              <FrameDescription>
                Maiores atrasos em aberto no Contas a Receber
              </FrameDescription>
            </div>
            <Link
              href="/accountsreceivable"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              Abrir recebíveis <ArrowRight className="size-3" />
            </Link>
          </FrameHeader>

          <FramePanel className="overflow-hidden">
            {alerts?.topOverdue && alerts.topOverdue.length > 0 ? (
              <LinearList>
                {alerts.topOverdue.map((item) => {
                  const tone =
                    item.daysOverdue > 90
                      ? "rose"
                      : item.daysOverdue > 30
                        ? "amber"
                        : "sky";
                  return (
                    <LinearRow key={item.id}>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground truncate">
                            {item.clientName}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                          <span>NFS-e #{item.document}</span>
                          <span>·</span>
                          <span>Emissão {formatUTCShortDate(item.dueDate)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <StatusBadge tone={tone} className="tabular-nums">
                          {item.daysOverdue}d atraso
                        </StatusBadge>
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {fmtCurrency(item.amount)}
                        </span>
                      </div>
                    </LinearRow>
                  );
                })}
              </LinearList>
            ) : (
              <EmptyState
                icon={<CheckCircle2 className="size-5 text-emerald-500" />}
                title="Nenhum título vencido"
                description="Todos os recebíveis desta empresa estão em dia ou liquidados."
              />
            )}
          </FramePanel>

          <FrameFooter>
            <span>
              Total vencido:{" "}
              <strong className="text-foreground tabular-nums">
                {fmtCurrency(fin?.overdueAmount)}
              </strong>{" "}
              ({fin?.overdueCount ?? 0} títulos)
            </span>
            <Link
              href="/analytics"
              className="text-primary hover:underline font-medium"
            >
              Ver aging completo →
            </Link>
          </FrameFooter>
        </Frame>

        {/* Coluna 2: Pendências Operacionais & Fiscais (Lista estilo Linear) */}
        <Frame>
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-500" />
                Pendências Operacionais & Fiscais
              </FrameTitle>
              <FrameDescription>
                Itens que precisam de conferência para manter a apuração limpa
              </FrameDescription>
            </div>
          </FrameHeader>

          <FramePanel className="overflow-hidden">
            <LinearList>
              {/* Notas Rejeitadas */}
              <LinearRow>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground flex items-center gap-2">
                    <FileWarning className="size-4 text-rose-500 shrink-0" />
                    NFS-e rejeitadas pela Prefeitura
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Corrija e reenvie para gerar a nota e os títulos financeiros
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge
                    tone={
                      (alerts?.rejectedInvoicesCount ?? 0) > 0 ? "rose" : "emerald"
                    }
                    className="tabular-nums"
                  >
                    {alerts?.rejectedInvoicesCount ?? 0}
                  </StatusBadge>
                  <Link
                    href="/invoices"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Ver
                  </Link>
                </div>
              </LinearRow>

              {/* Notas em Rascunho */}
              <LinearRow>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground flex items-center gap-2">
                    <FileText className="size-4 text-muted-foreground shrink-0" />
                    Rascunhos aguardando emissão
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Rascunhos não entram no faturamento nem nos impostos até autorizar
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge
                    tone={
                      (alerts?.draftInvoicesCount ?? 0) > 0 ? "slate" : "emerald"
                    }
                    className="tabular-nums"
                  >
                    {alerts?.draftInvoicesCount ?? 0}
                  </StatusBadge>
                  <Link
                    href="/invoices"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Ver
                  </Link>
                </div>
              </LinearRow>

              {/* Divergências de Retenção */}
              <LinearRow>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground flex items-center gap-2">
                    <Percent className="size-4 text-amber-500 shrink-0" />
                    Divergências de retenção nas baixas
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Recebimentos onde o tomador reteve diferente do destacado na NFS-e
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge
                    tone={
                      (alerts?.retentionDivergenceCount ?? 0) > 0
                        ? "amber"
                        : "emerald"
                    }
                    className="tabular-nums"
                  >
                    {alerts?.retentionDivergenceCount ?? 0}
                  </StatusBadge>
                  <Link
                    href="/accountsreceivable"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Conferir
                  </Link>
                </div>
              </LinearRow>

              {/* Certificados Digitais a Vencer */}
              <LinearRow>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground flex items-center gap-2">
                    <ShieldAlert className="size-4 text-sky-500 shrink-0" />
                    Certificados digitais a vencer (30 dias)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {alerts?.expiringCompanyCerts?.length ?? 0} da empresa (A1) ·{" "}
                    {alerts?.expiringProfCerts?.length ?? 0} de profissionais
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <StatusBadge
                    tone={totalExpiringCerts > 0 ? "amber" : "emerald"}
                    className="tabular-nums"
                  >
                    {totalExpiringCerts}
                  </StatusBadge>
                  <Link
                    href={
                      (alerts?.expiringCompanyCerts?.length ?? 0) > 0
                        ? "/companies"
                        : "/professionals"
                    }
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Ver
                  </Link>
                </div>
              </LinearRow>
            </LinearList>
          </FramePanel>

          <FrameFooter>
            <span>Gráficos, metas e rankings detalhados estão na página dedicada.</span>
            <Link
              href="/analytics"
              className="text-primary hover:underline font-medium"
            >
              Ir para Analytics →
            </Link>
          </FrameFooter>
        </Frame>
      </div>
    </div>
  );
}
