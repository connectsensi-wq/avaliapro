"use client";

import React, { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { PageHeader } from "@/components/coss/page-header";
import { StatusBadge } from "@/components/coss/status-badge";
import {
  EmptyState,
  LinearList,
  LinearRow,
} from "@/components/coss/linear-list";
import { Calendar, Layers, FileText, Wallet } from "lucide-react";
import { formatDate, toBRLDecimal } from "@/lib/utils";

interface TaxProjectionProps {
  invoices: any[];
  installments: any[];
  companyName?: string;
}

const MONTH_NAMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const QUARTERS = [
  { value: "1", label: "1º Trimestre (Jan - Mar)", months: [1, 2, 3] },
  { value: "2", label: "2º Trimestre (Abr - Jun)", months: [4, 5, 6] },
  { value: "3", label: "3º Trimestre (Jul - Set)", months: [7, 8, 9] },
  { value: "4", label: "4º Trimestre (Out - Dez)", months: [10, 11, 12] },
];

const selectTriggerClass =
  "h-9 w-full max-w-full min-w-0 overflow-hidden bg-background border-border text-foreground rounded-lg text-xs [&>span]:truncate [&>span]:block [&>span]:text-left";
const inputClass =
  "h-9 bg-background border-border text-foreground rounded-lg text-xs tabular-nums text-right";
const labelClass = "text-xs font-medium text-foreground";

export default function TaxProjection({
  invoices,
  installments = [],
  companyName,
}: TaxProjectionProps) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedQuarter, setSelectedQuarter] = useState<string>(
    Math.ceil(currentMonth / 3).toString()
  );

  // Saldos credores acumulados de períodos anteriores
  const [prevPisCredit, setPrevPisCredit] = useState<number>(0);
  const [prevCofinsCredit, setPrevCofinsCredit] = useState<number>(0);
  const [prevIrpjCredit, setPrevIrpjCredit] = useState<number>(0);
  const [prevCsllCredit, setPrevCsllCredit] = useState<number>(0);

  const quarterMonths = useMemo(() => {
    const q = QUARTERS.find((item) => item.value === selectedQuarter);
    return q ? q.months : [1, 2, 3];
  }, [selectedQuarter]);

  // 1. REGIME DE CAIXA (Mês Selecionado — PIS & COFINS)
  const monthCashData = useMemo(() => {
    let grossCashReceived = 0;
    let pisRetained = 0;
    let cofinsRetained = 0;
    let irpjRetained = 0;
    let csllRetained = 0;
    const installmentsList: any[] = [];

    installments.forEach((inst: any) => {
      if (!inst.payment_date) return;
      const pDate = new Date(inst.payment_date);
      const pYear = pDate.getUTCFullYear();
      const pMonth = pDate.getUTCMonth() + 1;

      if (pYear === selectedYear && pMonth === selectedMonth) {
        const accRec = inst.accounts_receivable || {};
        const invoice = accRec.invoice || {};
        const effRet = inst.retention;
        const invRet = invoice.retentions || {};

        const amountPaid = Number(inst.amount_paid || 0);
        const grossSettled = effRet
          ? Number(effRet.gross_settled || 0)
          : Number(invoice.total_amount || accRec.amount || amountPaid || 0);

        const pisVal = effRet
          ? Number(effRet.pis || 0)
          : Number(invRet.pis_pasep || 0);
        const cofinsVal = effRet
          ? Number(effRet.cofins || 0)
          : Number(invRet.cofins || 0);
        const irpjVal = effRet
          ? Number(effRet.irrf || 0)
          : Number(invRet.irpj || 0);
        const csllVal = effRet
          ? Number(effRet.csll || 0)
          : Number(invRet.csll || 0);
        const totalRetVal = effRet
          ? Number(effRet.total_retentions || 0)
          : pisVal + cofinsVal + irpjVal + csllVal;

        grossCashReceived += grossSettled;
        pisRetained += pisVal;
        cofinsRetained += cofinsVal;
        irpjRetained += irpjVal;
        csllRetained += csllVal;

        installmentsList.push({
          id: inst.id,
          client_name:
            accRec.client?.name || invoice.client?.name || "Cliente N/A",
          document: accRec.document || invoice.invoice_number || "NFS-e N/A",
          payment_date: inst.payment_date,
          nfs_total_amount: grossSettled,
          amount_paid: amountPaid,
          total_retentions: totalRetVal,
          discount: inst.discount || 0,
        });
      }
    });

    return {
      grossCashReceived,
      pisRetained,
      cofinsRetained,
      irpjRetained,
      csllRetained,
      installmentsList,
    };
  }, [installments, selectedYear, selectedMonth]);

  // 2. REGIME DE CAIXA (Trimestre Selecionado — IRPJ & CSLL)
  const quarterCashData = useMemo(() => {
    let grossCashReceived = 0;
    let irpjRetained = 0;
    let csllRetained = 0;

    installments.forEach((inst: any) => {
      if (!inst.payment_date) return;
      const pDate = new Date(inst.payment_date);
      const pYear = pDate.getUTCFullYear();
      const pMonth = pDate.getUTCMonth() + 1;

      if (pYear === selectedYear && quarterMonths.includes(pMonth)) {
        const accRec = inst.accounts_receivable || {};
        const invoice = accRec.invoice || {};
        const effRet = inst.retention;
        const invRet = invoice.retentions || {};

        const grossSettled = effRet
          ? Number(effRet.gross_settled || 0)
          : Number(
              invoice.total_amount || accRec.amount || inst.amount_paid || 0
            );

        grossCashReceived += grossSettled;
        irpjRetained += effRet
          ? Number(effRet.irrf || 0)
          : Number(invRet.irpj || 0);
        csllRetained += effRet
          ? Number(effRet.csll || 0)
          : Number(invRet.csll || 0);
      }
    });

    return {
      grossCashReceived,
      irpjRetained,
      csllRetained,
    };
  }, [installments, selectedYear, quarterMonths]);

  // 3. REGIME DE COMPETÊNCIA (Mês Selecionado — ISS)
  const monthCompetenceData = useMemo(() => {
    let baseIssAmount = 0;
    let totalIssGross = 0;
    let issRetainedAmount = 0;
    let totalIssAmount = 0;
    const issuedInvoices: any[] = [];

    invoices.forEach((inv) => {
      if (!inv.issue_date) return;
      if (inv.status && inv.status !== "regular") return;
      if (inv.fiscal_status && inv.fiscal_status !== "authorized") return;

      const iDate = new Date(inv.issue_date);
      const iYear = iDate.getUTCFullYear();
      const iMonth = iDate.getUTCMonth() + 1;

      if (iYear === selectedYear && iMonth === selectedMonth) {
        const base = Number(inv.base_amount || inv.total_amount || 0);
        const rate = Number(inv.tax_rate || 2.0);
        const iss = inv.iss_amount
          ? Number(inv.iss_amount)
          : base * (rate / 100);
        const isRetained = Boolean(inv.tax_retained);

        baseIssAmount += base;
        totalIssGross += iss;
        if (isRetained) {
          issRetainedAmount += iss;
        } else {
          totalIssAmount += iss;
        }

        issuedInvoices.push({
          id: inv.id,
          invoice_number: inv.invoice_number,
          issue_date: inv.issue_date,
          client_name: inv.client?.name || "N/A",
          base_amount: base,
          tax_rate: rate,
          iss_amount: iss,
          tax_retained: isRetained,
        });
      }
    });

    return {
      baseIssAmount,
      totalIssGross,
      issRetainedAmount,
      totalIssAmount,
      issuedInvoices,
    };
  }, [invoices, selectedYear, selectedMonth]);

  // --- CÁLCULOS ---
  const pisCalculation = useMemo(() => {
    const base = monthCashData.grossCashReceived;
    const grossTax = base * 0.0065;
    const retained = monthCashData.pisRetained;
    const currentPeriodNet = grossTax - retained;
    const rawFinal = currentPeriodNet - prevPisCredit;
    const toPay = Math.max(0, rawFinal);
    const nextCredit = rawFinal < 0 ? Math.abs(rawFinal) : 0;
    return { base, grossTax, retained, currentPeriodNet, toPay, nextCredit };
  }, [monthCashData, prevPisCredit]);

  const cofinsCalculation = useMemo(() => {
    const base = monthCashData.grossCashReceived;
    const grossTax = base * 0.03;
    const retained = monthCashData.cofinsRetained;
    const currentPeriodNet = grossTax - retained;
    const rawFinal = currentPeriodNet - prevCofinsCredit;
    const toPay = Math.max(0, rawFinal);
    const nextCredit = rawFinal < 0 ? Math.abs(rawFinal) : 0;
    return { base, grossTax, retained, currentPeriodNet, toPay, nextCredit };
  }, [monthCashData, prevCofinsCredit]);

  const irpjCalculation = useMemo(() => {
    const base = quarterCashData.grossCashReceived;
    const baseUpTo12M = Math.min(base, 1200000);
    const baseExcess = Math.max(0, base - 1200000);
    const presumption = baseUpTo12M * 0.08 + baseExcess * 0.088;
    const basicTax = presumption * 0.15;
    const additionalBase = Math.max(0, presumption - 60000);
    const additionalTax = additionalBase * 0.1;
    const totalGrossTax = basicTax + additionalTax;
    const retained = quarterCashData.irpjRetained;
    const currentPeriodNet = totalGrossTax - retained;
    const rawFinal = currentPeriodNet - prevIrpjCredit;
    const toPay = Math.max(0, rawFinal);
    const nextCredit = rawFinal < 0 ? Math.abs(rawFinal) : 0;

    return {
      base,
      baseUpTo12M,
      baseExcess,
      presumption,
      basicTax,
      additionalBase,
      additionalTax,
      totalGrossTax,
      retained,
      currentPeriodNet,
      toPay,
      nextCredit,
    };
  }, [quarterCashData, prevIrpjCredit]);

  const csllCalculation = useMemo(() => {
    const base = quarterCashData.grossCashReceived;
    const baseUpTo12M = Math.min(base, 1200000);
    const baseExcess = Math.max(0, base - 1200000);
    const presumption = baseUpTo12M * 0.12 + baseExcess * 0.132;
    const grossTax = presumption * 0.09;
    const retained = quarterCashData.csllRetained;
    const currentPeriodNet = grossTax - retained;
    const rawFinal = currentPeriodNet - prevCsllCredit;
    const toPay = Math.max(0, rawFinal);
    const nextCredit = rawFinal < 0 ? Math.abs(rawFinal) : 0;

    return {
      base,
      baseUpTo12M,
      baseExcess,
      presumption,
      grossTax,
      retained,
      currentPeriodNet,
      toPay,
      nextCredit,
    };
  }, [quarterCashData, prevCsllCredit]);

  const issCalculation = useMemo(() => {
    const base = monthCompetenceData.baseIssAmount;
    const grossTax = monthCompetenceData.totalIssGross;
    const retained = monthCompetenceData.issRetainedAmount;
    const toPay = monthCompetenceData.totalIssAmount;
    return { base, grossTax, retained, toPay };
  }, [monthCompetenceData]);

  const grandTotalToPay = useMemo(
    () =>
      pisCalculation.toPay +
      cofinsCalculation.toPay +
      irpjCalculation.toPay +
      csllCalculation.toPay +
      issCalculation.toPay,
    [
      pisCalculation,
      cofinsCalculation,
      irpjCalculation,
      csllCalculation,
      issCalculation,
    ]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Lucro Presumido · Caixa & Competência"
        title="Projeção de Impostos"
        description="Apuração estimativa de PIS, COFINS, IRPJ, CSLL (regime de caixa com retenções efetivas) e ISS (competência)."
        actions={
          <div className="rounded-xl border border-border bg-card px-4 py-2.5 text-right shadow-2xs">
            <span className="text-[11px] text-muted-foreground block">
              Total Impostos a Recolher
            </span>
            <span className="text-xl font-semibold text-primary tabular-nums">
              R$ {toBRLDecimal(grandTotalToPay.toFixed(2))}
            </span>
          </div>
        }
      />

      {/* Filtros de Período & Saldos Credores Anteriores */}
      <Frame>
        <FrameHeader>
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-primary" />
            <div>
              <FrameTitle>Período de Apuração & Créditos Anteriores</FrameTitle>
              <FrameDescription>
                Selecione o mês/trimestre de referência e informe eventuais saldos credores acumulados
              </FrameDescription>
            </div>
          </div>
          <StatusBadge tone="emerald">
            {companyName || "Empresa Ativa"} · Lucro Presumido
          </StatusBadge>
        </FrameHeader>

        <FramePanel className="p-4 sm:p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5 min-w-0">
              <Label className={labelClass}>Ano de Referência</Label>
              <Select
                value={selectedYear.toString()}
                onValueChange={(val) => setSelectedYear(parseInt(val, 10))}
              >
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-popover-foreground">
                  {[
                    currentYear - 2,
                    currentYear - 1,
                    currentYear,
                    currentYear + 1,
                  ].map((yr) => (
                    <SelectItem
                      key={yr}
                      value={yr.toString()}
                      className="text-xs tabular-nums"
                    >
                      {yr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className={labelClass}>Mês (PIS, COFINS, ISS)</Label>
              <Select
                value={selectedMonth.toString()}
                onValueChange={(val) => setSelectedMonth(parseInt(val, 10))}
              >
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-popover-foreground">
                  {MONTH_NAMES.map((mName, idx) => (
                    <SelectItem
                      key={idx + 1}
                      value={(idx + 1).toString()}
                      className="text-xs"
                    >
                      {mName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5 min-w-0">
              <Label className={labelClass}>Trimestre (IRPJ & CSLL)</Label>
              <Select
                value={selectedQuarter}
                onValueChange={(val) => setSelectedQuarter(val)}
              >
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover border-border text-popover-foreground">
                  {QUARTERS.map((q) => (
                    <SelectItem key={q.value} value={q.value} className="text-xs">
                      {q.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-xl bg-muted/40 border border-border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Layers className="size-3.5 text-primary" />
                Saldo Credor do Período Anterior (Abatimentos)
              </span>
              <span className="text-[11px] text-muted-foreground">
                Informe créditos fiscais acumulados do período anterior, se houver
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Crédito PIS (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={prevPisCredit}
                  onChange={(e) =>
                    setPrevPisCredit(parseFloat(e.target.value) || 0)
                  }
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Crédito COFINS (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={prevCofinsCredit}
                  onChange={(e) =>
                    setPrevCofinsCredit(parseFloat(e.target.value) || 0)
                  }
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Crédito IRPJ (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={prevIrpjCredit}
                  onChange={(e) =>
                    setPrevIrpjCredit(parseFloat(e.target.value) || 0)
                  }
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Crédito CSLL (R$)
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={prevCsllCredit}
                  onChange={(e) =>
                    setPrevCsllCredit(parseFloat(e.target.value) || 0)
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Resumo Unificado dos 5 Impostos em Frame */}
      <Frame>
        <FramePanel className="overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 sm:divide-x divide-border">
            {/* PIS */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  PIS
                </span>
                <StatusBadge tone="emerald">0,65% · Caixa</StatusBadge>
              </div>
              <p className="text-xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(pisCalculation.toPay.toFixed(2))}
              </p>
              <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border tabular-nums">
                <div>
                  Base Mês: R$ {toBRLDecimal(pisCalculation.base.toFixed(2))}
                </div>
                <div>
                  Retido: R$ {toBRLDecimal(pisCalculation.retained.toFixed(2))}
                </div>
                {pisCalculation.nextCredit > 0 && (
                  <div className="text-amber-600 dark:text-amber-400 font-medium">
                    Crédito: R${" "}
                    {toBRLDecimal(pisCalculation.nextCredit.toFixed(2))}
                  </div>
                )}
              </div>
            </div>

            {/* COFINS */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  COFINS
                </span>
                <StatusBadge tone="sky">3,00% · Caixa</StatusBadge>
              </div>
              <p className="text-xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(cofinsCalculation.toPay.toFixed(2))}
              </p>
              <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border tabular-nums">
                <div>
                  Base Mês: R$ {toBRLDecimal(cofinsCalculation.base.toFixed(2))}
                </div>
                <div>
                  Retido: R${" "}
                  {toBRLDecimal(cofinsCalculation.retained.toFixed(2))}
                </div>
                {cofinsCalculation.nextCredit > 0 && (
                  <div className="text-amber-600 dark:text-amber-400 font-medium">
                    Crédito: R${" "}
                    {toBRLDecimal(cofinsCalculation.nextCredit.toFixed(2))}
                  </div>
                )}
              </div>
            </div>

            {/* IRPJ */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  IRPJ
                </span>
                <StatusBadge tone="slate">15% + 10%</StatusBadge>
              </div>
              <p className="text-xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(irpjCalculation.toPay.toFixed(2))}
              </p>
              <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border tabular-nums">
                <div>
                  Fat. Trim: R$ {toBRLDecimal(irpjCalculation.base.toFixed(2))}
                </div>
                <div>
                  Adic. IR: R${" "}
                  {toBRLDecimal(irpjCalculation.additionalTax.toFixed(2))}
                </div>
                {irpjCalculation.nextCredit > 0 && (
                  <div className="text-amber-600 dark:text-amber-400 font-medium">
                    Crédito: R${" "}
                    {toBRLDecimal(irpjCalculation.nextCredit.toFixed(2))}
                  </div>
                )}
              </div>
            </div>

            {/* CSLL */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  CSLL
                </span>
                <StatusBadge tone="slate">9% · Trim.</StatusBadge>
              </div>
              <p className="text-xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(csllCalculation.toPay.toFixed(2))}
              </p>
              <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border tabular-nums">
                <div>
                  Fat. Trim: R$ {toBRLDecimal(csllCalculation.base.toFixed(2))}
                </div>
                <div>
                  Retido: R$ {toBRLDecimal(csllCalculation.retained.toFixed(2))}
                </div>
                {csllCalculation.nextCredit > 0 && (
                  <div className="text-amber-600 dark:text-amber-400 font-medium">
                    Crédito: R${" "}
                    {toBRLDecimal(csllCalculation.nextCredit.toFixed(2))}
                  </div>
                )}
              </div>
            </div>

            {/* ISS */}
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  ISS
                </span>
                <StatusBadge tone="rose">2,00% · Comp.</StatusBadge>
              </div>
              <p className="text-xl font-semibold text-primary tabular-nums">
                R$ {toBRLDecimal(issCalculation.toPay.toFixed(2))}
              </p>
              <div className="text-[11px] text-muted-foreground space-y-0.5 pt-1 border-t border-border tabular-nums">
                <div>
                  Base Emit.: R$ {toBRLDecimal(issCalculation.base.toFixed(2))}
                </div>
                <div>
                  ISS Retido: R${" "}
                  {toBRLDecimal(issCalculation.retained.toFixed(2))}
                </div>
              </div>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Memórias de Cálculo & Detalhamento */}
      <Tabs defaultValue="pis_cofins" className="w-full space-y-4">
        <TabsList className="w-full grid grid-cols-2 lg:grid-cols-4 h-auto bg-muted/60 border border-border p-1 rounded-xl gap-1">
          <TabsTrigger
            value="pis_cofins"
            className="text-xs font-medium rounded-lg py-1.5"
          >
            PIS & COFINS (Caixa)
          </TabsTrigger>
          <TabsTrigger
            value="irpj_csll"
            className="text-xs font-medium rounded-lg py-1.5"
          >
            IRPJ & CSLL (Trimestral)
          </TabsTrigger>
          <TabsTrigger
            value="iss"
            className="text-xs font-medium rounded-lg py-1.5"
          >
            ISS (Competência)
          </TabsTrigger>
          <TabsTrigger
            value="records"
            className="text-xs font-medium rounded-lg py-1.5"
          >
            Detalhamento de Notas
          </TabsTrigger>
        </TabsList>

        {/* Aba 1: PIS & COFINS */}
        <TabsContent value="pis_cofins" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Memória PIS */}
            <Frame>
              <FrameHeader>
                <FrameTitle>Memória de Cálculo — PIS (Caixa)</FrameTitle>
                <StatusBadge tone="emerald">Alíquota 0,65%</StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) Base de Cálculo (NFS-e Recebidas no Mês)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(pisCalculation.base.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (=) PIS Apurado Bruto (0,65%)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(pisCalculation.grossTax.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Retenções Efetivas de PIS no Mês
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                      - R$ {toBRLDecimal(pisCalculation.retained.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Saldo Credor PIS Período Anterior
                    </span>
                    <strong className="text-sky-600 dark:text-sky-400 tabular-nums">
                      - R$ {toBRLDecimal(prevPisCredit.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow
                    interactive={false}
                    className="py-3 bg-muted/40 text-sm font-semibold"
                  >
                    <span className="text-foreground">
                      (=) PIS a Recolher no Mês
                    </span>
                    <strong className="text-primary tabular-nums">
                      R$ {toBRLDecimal(pisCalculation.toPay.toFixed(2))}
                    </strong>
                  </LinearRow>
                  {pisCalculation.nextCredit > 0 && (
                    <LinearRow
                      interactive={false}
                      className="py-2.5 bg-amber-500/10 text-xs font-medium text-amber-700 dark:text-amber-300"
                    >
                      <span>Saldo Credor p/ Próximo Mês</span>
                      <strong className="tabular-nums">
                        R$ {toBRLDecimal(pisCalculation.nextCredit.toFixed(2))}
                      </strong>
                    </LinearRow>
                  )}
                </LinearList>
              </FramePanel>
            </Frame>

            {/* Memória COFINS */}
            <Frame>
              <FrameHeader>
                <FrameTitle>Memória de Cálculo — COFINS (Caixa)</FrameTitle>
                <StatusBadge tone="sky">Alíquota 3,00%</StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) Base de Cálculo (NFS-e Recebidas no Mês)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(cofinsCalculation.base.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (=) COFINS Apurado Bruto (3,00%)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(cofinsCalculation.grossTax.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Retenções Efetivas de COFINS no Mês
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                      - R$ {toBRLDecimal(cofinsCalculation.retained.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Saldo Credor COFINS Período Anterior
                    </span>
                    <strong className="text-sky-600 dark:text-sky-400 tabular-nums">
                      - R$ {toBRLDecimal(prevCofinsCredit.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow
                    interactive={false}
                    className="py-3 bg-muted/40 text-sm font-semibold"
                  >
                    <span className="text-foreground">
                      (=) COFINS a Recolher no Mês
                    </span>
                    <strong className="text-primary tabular-nums">
                      R$ {toBRLDecimal(cofinsCalculation.toPay.toFixed(2))}
                    </strong>
                  </LinearRow>
                  {cofinsCalculation.nextCredit > 0 && (
                    <LinearRow
                      interactive={false}
                      className="py-2.5 bg-amber-500/10 text-xs font-medium text-amber-700 dark:text-amber-300"
                    >
                      <span>Saldo Credor p/ Próximo Mês</span>
                      <strong className="tabular-nums">
                        R${" "}
                        {toBRLDecimal(cofinsCalculation.nextCredit.toFixed(2))}
                      </strong>
                    </LinearRow>
                  )}
                </LinearList>
              </FramePanel>
            </Frame>
          </div>
        </TabsContent>

        {/* Aba 2: IRPJ & CSLL */}
        <TabsContent value="irpj_csll" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Memória IRPJ */}
            <Frame>
              <FrameHeader>
                <FrameTitle>Memória de Cálculo — IRPJ (Trimestral)</FrameTitle>
                <StatusBadge tone="slate">Presunção 8% / 8,8%</StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) Faturamento Bruto no Trimestre
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(irpjCalculation.base.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (=) Lucro Presumido IRPJ (8% até 1,2M + 8,8% exced.)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(irpjCalculation.presumption.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) IRPJ Normal (15% sobre a presunção)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(irpjCalculation.basicTax.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) Adicional IRPJ (10% sobre presunção &gt; R$ 60k)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R${" "}
                      {toBRLDecimal(irpjCalculation.additionalTax.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Retenções IRPJ no Trimestre
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                      - R$ {toBRLDecimal(irpjCalculation.retained.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Saldo Credor IRPJ Trimestre Anterior
                    </span>
                    <strong className="text-sky-600 dark:text-sky-400 tabular-nums">
                      - R$ {toBRLDecimal(prevIrpjCredit.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow
                    interactive={false}
                    className="py-3 bg-muted/40 text-sm font-semibold"
                  >
                    <span className="text-foreground">
                      (=) IRPJ a Recolher no Trimestre
                    </span>
                    <strong className="text-primary tabular-nums">
                      R$ {toBRLDecimal(irpjCalculation.toPay.toFixed(2))}
                    </strong>
                  </LinearRow>
                  {irpjCalculation.nextCredit > 0 && (
                    <LinearRow
                      interactive={false}
                      className="py-2.5 bg-amber-500/10 text-xs font-medium text-amber-700 dark:text-amber-300"
                    >
                      <span>Saldo Credor p/ Próximo Trimestre</span>
                      <strong className="tabular-nums">
                        R$ {toBRLDecimal(irpjCalculation.nextCredit.toFixed(2))}
                      </strong>
                    </LinearRow>
                  )}
                </LinearList>
              </FramePanel>
            </Frame>

            {/* Memória CSLL */}
            <Frame>
              <FrameHeader>
                <FrameTitle>Memória de Cálculo — CSLL (Trimestral)</FrameTitle>
                <StatusBadge tone="slate">Presunção 12% / 13,2%</StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                <LinearList>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (+) Faturamento Bruto no Trimestre
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(csllCalculation.base.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (=) Lucro Presumido CSLL (12% até 1,2M + 13,2% exced.)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(csllCalculation.presumption.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (=) CSLL Apurada (9% sobre a presunção)
                    </span>
                    <strong className="text-foreground tabular-nums">
                      R$ {toBRLDecimal(csllCalculation.grossTax.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Retenções CSLL no Trimestre
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                      - R$ {toBRLDecimal(csllCalculation.retained.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow interactive={false} className="py-2.5 text-xs">
                    <span className="text-muted-foreground">
                      (-) Saldo Credor CSLL Trimestre Anterior
                    </span>
                    <strong className="text-sky-600 dark:text-sky-400 tabular-nums">
                      - R$ {toBRLDecimal(prevCsllCredit.toFixed(2))}
                    </strong>
                  </LinearRow>
                  <LinearRow
                    interactive={false}
                    className="py-3 bg-muted/40 text-sm font-semibold"
                  >
                    <span className="text-foreground">
                      (=) CSLL a Recolher no Trimestre
                    </span>
                    <strong className="text-primary tabular-nums">
                      R$ {toBRLDecimal(csllCalculation.toPay.toFixed(2))}
                    </strong>
                  </LinearRow>
                  {csllCalculation.nextCredit > 0 && (
                    <LinearRow
                      interactive={false}
                      className="py-2.5 bg-amber-500/10 text-xs font-medium text-amber-700 dark:text-amber-300"
                    >
                      <span>Saldo Credor p/ Próximo Trimestre</span>
                      <strong className="tabular-nums">
                        R$ {toBRLDecimal(csllCalculation.nextCredit.toFixed(2))}
                      </strong>
                    </LinearRow>
                  )}
                </LinearList>
              </FramePanel>
            </Frame>
          </div>
        </TabsContent>

        {/* Aba 3: ISS */}
        <TabsContent value="iss" className="mt-0">
          <Frame className="max-w-2xl">
            <FrameHeader>
              <FrameTitle>
                Memória de Cálculo — ISS (Competência Mensal)
              </FrameTitle>
              <StatusBadge tone="rose">Alíquota Padrão 2,00%</StatusBadge>
            </FrameHeader>
            <FramePanel className="overflow-hidden">
              <LinearList>
                <LinearRow interactive={false} className="py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    (+) Base de Cálculo ISS (NFS-e Autorizadas no Mês)
                  </span>
                  <strong className="text-foreground tabular-nums">
                    R$ {toBRLDecimal(issCalculation.base.toFixed(2))}
                  </strong>
                </LinearRow>
                <LinearRow interactive={false} className="py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    (=) ISS Apurado Bruto
                  </span>
                  <strong className="text-foreground tabular-nums">
                    R$ {toBRLDecimal(issCalculation.grossTax.toFixed(2))}
                  </strong>
                </LinearRow>
                <LinearRow interactive={false} className="py-2.5 text-xs">
                  <span className="text-muted-foreground">
                    (-) ISS Retido na Fonte pelo Tomador
                  </span>
                  <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                    - R$ {toBRLDecimal(issCalculation.retained.toFixed(2))}
                  </strong>
                </LinearRow>
                <LinearRow
                  interactive={false}
                  className="py-3 bg-muted/40 text-sm font-semibold"
                >
                  <span className="text-foreground">
                    (=) ISS a Recolher no Mês
                  </span>
                  <strong className="text-primary tabular-nums">
                    R$ {toBRLDecimal(issCalculation.toPay.toFixed(2))}
                  </strong>
                </LinearRow>
              </LinearList>
            </FramePanel>
          </Frame>
        </TabsContent>

        {/* Aba 4: Detalhamento de Notas */}
        <TabsContent value="records" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Recebimentos no Mês (Caixa) */}
            <Frame>
              <FrameHeader>
                <FrameTitle>Recebimentos no Mês (Regime de Caixa)</FrameTitle>
                <StatusBadge tone="slate" className="tabular-nums">
                  {monthCashData.installmentsList.length} parcela(s)
                </StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                {monthCashData.installmentsList.length > 0 ? (
                  <div className="max-h-96 overflow-y-auto">
                    <LinearList>
                      {monthCashData.installmentsList.map((item, idx) => (
                        <LinearRow
                          key={item.id || idx}
                          interactive={false}
                          className="py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {item.client_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              NFS-e #{item.document} · Pagto:{" "}
                              {formatDate(item.payment_date)}
                            </p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-xs font-semibold text-primary">
                              R${" "}
                              {toBRLDecimal(item.nfs_total_amount.toFixed(2))}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Banco: R${" "}
                              {toBRLDecimal(item.amount_paid.toFixed(2))}
                            </p>
                          </div>
                        </LinearRow>
                      ))}
                    </LinearList>
                  </div>
                ) : (
                  <EmptyState
                    className="py-10"
                    icon={<Wallet className="size-4" />}
                    title="Sem recebimentos no mês"
                    description="Nenhuma parcela foi recebida neste período."
                  />
                )}
              </FramePanel>
            </Frame>

            {/* NFS-e Emitidas no Mês (Competência) */}
            <Frame>
              <FrameHeader>
                <FrameTitle>NFS-e Emitidas no Mês (Competência ISS)</FrameTitle>
                <StatusBadge tone="slate" className="tabular-nums">
                  {monthCompetenceData.issuedInvoices.length} nota(s)
                </StatusBadge>
              </FrameHeader>
              <FramePanel className="overflow-hidden">
                {monthCompetenceData.issuedInvoices.length > 0 ? (
                  <div className="max-h-96 overflow-y-auto">
                    <LinearList>
                      {monthCompetenceData.issuedInvoices.map((inv, idx) => (
                        <LinearRow
                          key={inv.id || idx}
                          interactive={false}
                          className="py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {inv.client_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              NFS-e #{inv.invoice_number} · Emissão:{" "}
                              {formatDate(inv.issue_date)}
                            </p>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-xs font-semibold text-foreground">
                              R$ {toBRLDecimal(inv.base_amount.toFixed(2))}
                            </p>
                            <p
                              className={`text-[11px] ${
                                inv.tax_retained
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              ISS ({inv.tax_rate}%): R${" "}
                              {toBRLDecimal(inv.iss_amount.toFixed(2))}
                              {inv.tax_retained ? " (Retido)" : ""}
                            </p>
                          </div>
                        </LinearRow>
                      ))}
                    </LinearList>
                  </div>
                ) : (
                  <EmptyState
                    className="py-10"
                    icon={<FileText className="size-4" />}
                    title="Sem notas emitidas no mês"
                    description="Nenhuma NFS-e autorizada encontrada neste período."
                  />
                )}
              </FramePanel>
            </Frame>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
