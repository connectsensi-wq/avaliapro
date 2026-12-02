"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Target,
  TrendingUp,
  UserCheck,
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
import {
  Group,
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from "@/components/coss/group";
import { PageHeader } from "@/components/coss/page-header";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { round2, toBRLDecimal } from "@/lib/utils";
import { getReceivableSummary } from "@/lib/receivable-utils";

const MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

type ScopeMode = "company" | "consolidated";
type MetricMode = "both" | "revenue" | "admin_fee";
type AgingBracket = "all" | "30" | "60" | "90" | "120";

const fmtCurrency = (v?: number) =>
  `R$ ${toBRLDecimal(round2(Number(v || 0)).toFixed(2))}`;

const formatUTCShortDate = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(
    d.getUTCMonth() + 1
  ).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

export default function AnalyticsPage() {
  const [rawData, setRawData] = useState<any>(null);
  const [companyName, setCompanyName] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getUTCFullYear()
  );
  const [scope, setScope] = useState<ScopeMode>("company");
  const [metric, setMetric] = useState<MetricMode>("both");
  const [agingBracket, setAgingBracket] = useState<AgingBracket>("all");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const companyId = localStorage.getItem("selectedCompanyId") || "";
      const res = await fetch(`/api/dashboard?companyId=${companyId}`);
      if (!res.ok) throw new Error("Falha ao carregar analytics");
      const data = await res.json();
      setRawData(data);

      const current =
        data.companies?.find((c: any) => c.id === companyId) ??
        data.companies?.[0];
      setCompanyName(current?.fantasy_name || current?.name || "Empresa Ativa");
    } catch (err) {
      console.error("Erro ao carregar Analytics:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Anos disponíveis
  const availableYears = useMemo(() => {
    if (!rawData) return [new Date().getUTCFullYear()];
    const years = new Set<number>();
    const allInvs = [
      ...(rawData.invoices || []),
      ...(rawData.consolidatedInvoices || []),
    ];
    for (const inv of allInvs) {
      if (!inv.issue_date) continue;
      const y = new Date(inv.issue_date).getUTCFullYear();
      if (!isNaN(y)) years.add(y);
    }
    const sorted = Array.from(years).sort((a, b) => b - a);
    return sorted.length > 0 ? sorted : [new Date().getUTCFullYear()];
  }, [rawData]);

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(selectedYear)) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  // Série Mensal (Receita × Taxa Adm — Empresa Ativa ou Consolidado)
  const monthlySeries = useMemo(() => {
    const rows = MONTHS.map((month) => ({
      month,
      receita: 0,
      taxaAdmin: 0,
    }));
    if (!rawData) return rows;

    const invList =
      scope === "company"
        ? rawData.invoices || []
        : rawData.consolidatedInvoices || [];
    const payList =
      scope === "company"
        ? rawData.payables || []
        : rawData.consolidatedPayables || [];

    for (const inv of invList) {
      if (!inv.issue_date) continue;
      const d = new Date(inv.issue_date);
      if (isNaN(d.getTime()) || d.getUTCFullYear() !== selectedYear) continue;
      rows[d.getUTCMonth()].receita = round2(
        rows[d.getUTCMonth()].receita +
          Number(inv.total_amount || inv.base_amount || 0)
      );
    }

    for (const p of payList) {
      if (!p.due_date) continue;
      const d = new Date(p.due_date);
      if (isNaN(d.getTime()) || d.getUTCFullYear() !== selectedYear) continue;
      rows[d.getUTCMonth()].taxaAdmin = round2(
        rows[d.getUTCMonth()].taxaAdmin + Number(p.admin_fee_amount || 0)
      );
    }

    return rows;
  }, [rawData, scope, selectedYear]);

  const annualTotals = useMemo(() => {
    const revenue = round2(
      monthlySeries.reduce((sum, m) => sum + m.receita, 0)
    );
    const adminFee = round2(
      monthlySeries.reduce((sum, m) => sum + m.taxaAdmin, 0)
    );
    const activeMonths = monthlySeries.filter((m) => m.receita > 0).length || 1;
    return {
      revenue,
      adminFee,
      avgMonthly: round2(revenue / activeMonths),
      marginPct: revenue > 0 ? round2((adminFee / revenue) * 100) : 0,
    };
  }, [monthlySeries]);

  // Meta Mensal (Mês Corrente × Mês Anterior × Média 6 Meses)
  const goalStats = useMemo(() => {
    const fin = rawData?.financialData;
    const current = Number(fin?.monthlyRevenue || 0);
    const prev = Number(fin?.previousMonthRevenue || 0);
    const avg6 = Number(fin?.avgLast6MonthsRevenue || 0);
    const pctVsPrev =
      prev > 0 ? Math.round((current / prev) * 100) : current > 0 ? 100 : 0;
    const pctVsAvg6 =
      avg6 > 0 ? Math.round((current / avg6) * 100) : current > 0 ? 100 : 0;
    return { current, prev, avg6, pctVsPrev, pctVsAvg6 };
  }, [rawData]);

  // Aging de Inadimplência (faixas 30 / 60 / 90 / 120+)
  const agingData = useMemo(() => {
    const receivables = rawData?.receivables || [];
    const now = new Date();
    const todayNoon = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0
    );

    const items: Array<{
      id: string;
      document: string;
      clientName: string;
      dueDate: string;
      daysOverdue: number;
      bracket: "30" | "60" | "90" | "120";
      amount: number;
    }> = [];

    for (const r of receivables) {
      if (
        r.status !== "pending" &&
        r.status !== "overdue" &&
        r.status !== "partially_paid"
      ) {
        continue;
      }
      const summary = getReceivableSummary(r);
      if (!r.due_date || summary.remainingGross <= 0.01) continue;

      const d = new Date(r.due_date);
      const dueEnd = new Date(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        23,
        59,
        59
      );
      if (dueEnd.getTime() >= now.getTime()) continue;

      const dueNoon = new Date(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        12,
        0,
        0
      );
      const daysOverdue = Math.max(
        1,
        Math.floor(
          (todayNoon.getTime() - dueNoon.getTime()) / (1000 * 60 * 60 * 24)
        )
      );
      const bracket: "30" | "60" | "90" | "120" =
        daysOverdue > 90
          ? "120"
          : daysOverdue > 60
            ? "90"
            : daysOverdue > 30
              ? "60"
              : "30";

      items.push({
        id: r.id,
        document: r.document || r.invoice?.invoice_number || "-",
        clientName:
          r.client?.name ||
          r.invoice?.client?.name ||
          "Cliente não informado",
        dueDate: d.toISOString(),
        daysOverdue,
        bracket,
        amount: summary.remainingGross,
      });
    }

    items.sort((a, b) => b.daysOverdue - a.daysOverdue);

    const sumBy = (b: "30" | "60" | "90" | "120") => {
      const list = items.filter((i) => i.bracket === b);
      return {
        count: list.length,
        amount: round2(list.reduce((s, i) => s + i.amount, 0)),
      };
    };

    return {
      all: items,
      totalAmount: round2(items.reduce((s, i) => s + i.amount, 0)),
      b30: sumBy("30"),
      b60: sumBy("60"),
      b90: sumBy("90"),
      b120: sumBy("120"),
    };
  }, [rawData]);

  const filteredAging = useMemo(() => {
    if (agingBracket === "all") return agingData.all;
    return agingData.all.filter((i) => i.bracket === agingBracket);
  }, [agingData, agingBracket]);

  // Ranking Top Clientes (ano selecionado, empresa ativa)
  const topClients = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; total: number; count: number }
    >();
    let yearTotal = 0;

    for (const inv of rawData?.invoices || []) {
      if (!inv.issue_date) continue;
      const d = new Date(inv.issue_date);
      if (isNaN(d.getTime()) || d.getUTCFullYear() !== selectedYear) continue;

      const val = Number(inv.total_amount || inv.base_amount || 0);
      yearTotal = round2(yearTotal + val);
      const id = inv.client?.id || inv.client_id || "unknown";
      const name = inv.client?.name || "Cliente não informado";
      const prev = map.get(id) || { id, name, total: 0, count: 0 };
      prev.total = round2(prev.total + val);
      prev.count += 1;
      map.set(id, prev);
    }

    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
      .map((item) => ({
        ...item,
        share: yearTotal > 0 ? round2((item.total / yearTotal) * 100) : 0,
      }));
  }, [rawData, selectedYear]);

  // Ranking Top Profissionais (maior repasse no ano selecionado)
  const topProfessionals = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; net: number; gross: number; count: number }
    >();
    let yearNet = 0;

    for (const p of rawData?.payables || []) {
      if (!p.due_date) continue;
      const d = new Date(p.due_date);
      if (isNaN(d.getTime()) || d.getUTCFullYear() !== selectedYear) continue;

      const net = Number(p.amount || 0);
      const gross = Number(p.gross_amount || net);
      yearNet = round2(yearNet + net);
      const id = p.professional?.id || p.professional_id || "unknown";
      const name = p.professional?.name || "Profissional não informado";
      const prev = map.get(id) || { id, name, net: 0, gross: 0, count: 0 };
      prev.net = round2(prev.net + net);
      prev.gross = round2(prev.gross + gross);
      prev.count += 1;
      map.set(id, prev);
    }

    return Array.from(map.values())
      .sort((a, b) => b.net - a.net)
      .slice(0, 8)
      .map((item) => ({
        ...item,
        share: yearNet > 0 ? round2((item.net / yearNet) * 100) : 0,
      }));
  }, [rawData, selectedYear]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 w-72 bg-muted rounded-lg" />
        <div className="h-12 bg-muted/70 rounded-xl" />
        <div className="h-96 bg-muted/70 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-muted/70 rounded-2xl" />
          <div className="h-80 bg-muted/70 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Inteligência Financeira"
        title={`Analytics · ${scope === "company" ? companyName : "Todas as Empresas"}`}
        description="Evolução mensal de receita e taxas, comparativos de meta, aging de inadimplência e rankings."
        actions={
          <>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-lg border-border bg-card hover:bg-muted text-xs font-medium"
            >
              <Link href="/admin">
                <ArrowLeft className="size-3.5 mr-1.5" />
                Voltar ao Painel
              </Link>
            </Button>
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
          </>
        }
      />

      {/* Toolbar Global de Filtros */}
      <Toolbar className="justify-between">
        <ToolbarGroup>
          {/* Seletor de Ano */}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 h-8 text-xs">
            <Calendar className="size-3.5 text-primary" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent font-medium text-foreground focus:outline-none cursor-pointer tabular-nums"
            >
              {availableYears.map((y) => (
                <option key={y} value={y} className="bg-popover text-popover-foreground">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <ToolbarSeparator />

          {/* Escopo: Empresa Ativa vs Consolidado */}
          <Group>
            <Button
              type="button"
              size="sm"
              variant={scope === "company" ? "default" : "outline"}
              onClick={() => setScope("company")}
              className="h-8 rounded-lg text-xs"
            >
              Empresa Ativa
            </Button>
            <Button
              type="button"
              size="sm"
              variant={scope === "consolidated" ? "default" : "outline"}
              onClick={() => setScope("consolidated")}
              className="h-8 rounded-lg text-xs"
            >
              Consolidado (Todas)
            </Button>
          </Group>
        </ToolbarGroup>

        {/* Séries do Gráfico */}
        <Group>
          <Button
            type="button"
            size="sm"
            variant={metric === "both" ? "default" : "outline"}
            onClick={() => setMetric("both")}
            className="h-8 rounded-lg text-xs"
          >
            Receita + Taxa
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "revenue" ? "default" : "outline"}
            onClick={() => setMetric("revenue")}
            className="h-8 rounded-lg text-xs"
          >
            Receita
          </Button>
          <Button
            type="button"
            size="sm"
            variant={metric === "admin_fee" ? "default" : "outline"}
            onClick={() => setMetric("admin_fee")}
            className="h-8 rounded-lg text-xs"
          >
            Taxa Adm.
          </Button>
        </Group>
      </Toolbar>

      {/* Bloco 1: Gráfico Principal (Receita × Taxa Administrativa) + Bloco 2: Meta Mensal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <Frame className="lg:col-span-2">
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <BarChart3 className="size-4 text-primary" />
                Evolução Mensal ({selectedYear})
              </FrameTitle>
              <FrameDescription>
                {scope === "company"
                  ? `Faturamento autorizado e taxas administrativas de ${companyName}`
                  : "Visão consolidada de todas as empresas cadastradas"}
              </FrameDescription>
            </div>
            <div className="flex items-center gap-2 tabular-nums text-xs">
              <StatusBadge tone="emerald">
                Fat: {fmtCurrency(annualTotals.revenue)}
              </StatusBadge>
              <StatusBadge tone="sky">
                Taxa: {fmtCurrency(annualTotals.adminFee)}
              </StatusBadge>
            </div>
          </FrameHeader>

          <FramePanel className="p-4 pt-5 flex-1">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={monthlySeries}
                barCategoryGap="20%"
                barGap={4}
                margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v >= 1000 ? `R$${(v / 1000).toFixed(0)}k` : `R$${v}`
                  }
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                  formatter={(value: any, name: any) => [
                    fmtCurrency(Number(value)),
                    name,
                  ]}
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "10px",
                    color: "var(--popover-foreground)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {(metric === "both" || metric === "revenue") && (
                  <Bar
                    dataKey="receita"
                    name={`Receita ${selectedYear}`}
                    fill="var(--chart-1)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                )}
                {(metric === "both" || metric === "admin_fee") && (
                  <Bar
                    dataKey="taxaAdmin"
                    name={`Taxa Adm. ${selectedYear}`}
                    fill="var(--chart-2)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </FramePanel>

          <FrameFooter className="tabular-nums">
            <span>Média mensal ativa: {fmtCurrency(annualTotals.avgMonthly)}</span>
            <span>Taxa adm. média: {annualTotals.marginPct.toFixed(2)}%</span>
          </FrameFooter>
        </Frame>

        {/* Bloco 2: Meta Mensal & Comparativos */}
        <Frame>
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                Meta & Comparativos
              </FrameTitle>
              <FrameDescription>
                Mês corrente frente ao mês anterior e à média 6m
              </FrameDescription>
            </div>
          </FrameHeader>

          <FramePanel className="p-5 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">
                Faturamento do Mês Atual
              </span>
              <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {fmtCurrency(goalStats.current)}
              </p>
            </div>

            {/* Progresso vs Mês Anterior */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">vs. Mês Anterior</span>
                <StatusBadge
                  tone={goalStats.pctVsPrev >= 100 ? "emerald" : "amber"}
                  className="tabular-nums"
                >
                  {goalStats.pctVsPrev >= 100 ? (
                    <ArrowUpRight className="size-3" />
                  ) : (
                    <ArrowDownRight className="size-3" />
                  )}
                  {goalStats.pctVsPrev}%
                </StatusBadge>
              </div>
              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.min(100, goalStats.pctVsPrev)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                Meta (mês anterior): {fmtCurrency(goalStats.prev)}
              </p>
            </div>

            {/* Progresso vs Média 6 Meses */}
            <div className="space-y-2 pt-3 border-t border-border">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">vs. Média 6 Meses</span>
                <StatusBadge
                  tone={goalStats.pctVsAvg6 >= 100 ? "emerald" : "sky"}
                  className="tabular-nums"
                >
                  {goalStats.pctVsAvg6}%
                </StatusBadge>
              </div>
              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all duration-500"
                  style={{ width: `${Math.min(100, goalStats.pctVsAvg6)}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                Média últimos 6 meses: {fmtCurrency(goalStats.avg6)}
              </p>
            </div>
          </FramePanel>
        </Frame>
      </div>

      {/* Bloco 3: Rankings (Top Clientes & Top Profissionais) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Top Clientes */}
        <Frame>
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                Top Clientes ({selectedYear})
              </FrameTitle>
              <FrameDescription>
                Maior faturamento bruto autorizado na empresa ativa
              </FrameDescription>
            </div>
          </FrameHeader>
          <FramePanel className="overflow-hidden">
            {topClients.length > 0 ? (
              <LinearList>
                {topClients.map((client, idx) => (
                  <LinearRow key={client.id} interactive={false}>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground truncate">
                          <span className="text-xs text-muted-foreground tabular-nums mr-2">
                            #{idx + 1}
                          </span>
                          {client.name}
                        </span>
                        <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">
                          {fmtCurrency(client.total)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.max(4, client.share)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {client.share.toFixed(1)}% · {client.count} NF(s)
                        </span>
                      </div>
                    </div>
                  </LinearRow>
                ))}
              </LinearList>
            ) : (
              <EmptyState
                icon={<TrendingUp className="size-5" />}
                title={`Sem faturamento em ${selectedYear}`}
                description="Selecione outro ano no filtro superior para visualizar o ranking."
              />
            )}
          </FramePanel>
        </Frame>

        {/* Top Profissionais */}
        <Frame>
          <FrameHeader>
            <div>
              <FrameTitle className="flex items-center gap-2">
                <UserCheck className="size-4 text-primary" />
                Top Profissionais ({selectedYear})
              </FrameTitle>
              <FrameDescription>
                Maior volume de repasse líquido gerado no ano selecionado
              </FrameDescription>
            </div>
          </FrameHeader>
          <FramePanel className="overflow-hidden">
            {topProfessionals.length > 0 ? (
              <LinearList>
                {topProfessionals.map((prof, idx) => (
                  <LinearRow key={prof.id} interactive={false}>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground truncate">
                          <span className="text-xs text-muted-foreground tabular-nums mr-2">
                            #{idx + 1}
                          </span>
                          {prof.name}
                        </span>
                        <span className="text-sm font-semibold text-foreground tabular-nums shrink-0">
                          {fmtCurrency(prof.net)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${Math.max(4, prof.share)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                          {prof.share.toFixed(1)}% · {prof.count} repasse(s)
                        </span>
                      </div>
                    </div>
                  </LinearRow>
                ))}
              </LinearList>
            ) : (
              <EmptyState
                icon={<UserCheck className="size-5" />}
                title={`Sem repasses em ${selectedYear}`}
                description="Selecione outro ano no filtro superior para visualizar o ranking."
              />
            )}
          </FramePanel>
        </Frame>
      </div>

      {/* Bloco 4: Aging de Inadimplência Completo */}
      <Frame>
        <FrameHeader>
          <div>
            <FrameTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-amber-500" />
              Aging de Inadimplência (Contas a Receber Vencidas)
            </FrameTitle>
            <FrameDescription>
              Clique em uma faixa para filtrar o detalhamento por cliente
            </FrameDescription>
          </div>
          <StatusBadge tone={agingData.totalAmount > 0 ? "rose" : "emerald"} className="tabular-nums">
            Total Vencido: {fmtCurrency(agingData.totalAmount)} ({agingData.all.length})
          </StatusBadge>
        </FrameHeader>

        {/* 4 Faixas clicáveis */}
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
            {(
              [
                { id: "30" as const, label: "1 a 30 dias", data: agingData.b30, tone: "sky" as const },
                { id: "60" as const, label: "31 a 60 dias", data: agingData.b60, tone: "amber" as const },
                { id: "90" as const, label: "61 a 90 dias", data: agingData.b90, tone: "rose" as const },
                { id: "120" as const, label: "Acima de 90 dias", data: agingData.b120, tone: "rose" as const },
              ]
            ).map((b) => {
              const active = agingBracket === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setAgingBracket(active ? "all" : b.id)}
                  className={`p-4 text-left transition-colors ${
                    active ? "bg-accent/70" : "hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {b.label}
                    </span>
                    <StatusBadge tone={b.tone} className="tabular-nums">
                      {b.data.count}
                    </StatusBadge>
                  </div>
                  <p className="text-lg font-semibold text-foreground tabular-nums mt-1.5">
                    {fmtCurrency(b.data.amount)}
                  </p>
                </button>
              );
            })}
          </div>
        </FramePanel>

        {/* Lista Detalhada de Títulos Vencidos */}
        <FramePanel className="overflow-hidden">
          {filteredAging.length > 0 ? (
            <div className="max-h-96 overflow-y-auto">
              <LinearList>
                {filteredAging.map((item) => (
                  <LinearRow key={item.id}>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-foreground truncate">
                        {item.clientName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                        <span>NFS-e #{item.document}</span>
                        <span>·</span>
                        <span>Emissão {formatUTCShortDate(item.dueDate)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <StatusBadge
                        tone={
                          item.bracket === "120" || item.bracket === "90"
                            ? "rose"
                            : item.bracket === "60"
                              ? "amber"
                              : "sky"
                        }
                        className="tabular-nums"
                      >
                        {item.daysOverdue} dias em atraso
                      </StatusBadge>
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {fmtCurrency(item.amount)}
                      </span>
                    </div>
                  </LinearRow>
                ))}
              </LinearList>
            </div>
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="size-5 text-emerald-500" />}
              title="Nenhum título vencido nesta faixa"
              description="Todas as contas para o filtro selecionado estão em dia ou liquidadas."
            />
          )}
        </FramePanel>
      </Frame>
    </div>
  );
}
