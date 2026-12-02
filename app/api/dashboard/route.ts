import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getReceivableSummary } from "@/lib/receivable-utils";

const round2 = (v: number): number =>
  Math.round((Number(v) + Number.EPSILON) * 100) / 100;

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const d = new Date(String(value));
  return isNaN(d.getTime()) ? null : d;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  let companyId = searchParams.get("companyId")?.trim() || "";

  try {
    const companies = await db.company.findMany({
      select: { id: true, name: true, fantasy_name: true, document: true },
    });

    if (!companyId) {
      companyId = companies[0]?.id || "";
    }

    if (!companyId) {
      return NextResponse.json({
        companies: [],
        activeCompanyId: null,
        financialData: {
          totalReceivable: 0,
          totalPayable: 0,
          openPayablesCount: 0,
          monthlyRevenue: 0,
          previousMonthRevenue: 0,
          avgLast6MonthsRevenue: 0,
          revenueGrowthPercent: 0,
          adminFees: 0,
          overdueCount: 0,
          overdueAmount: 0,
          pendingInvoices: 0,
          totalClients: 0,
          totalProfessionals: 0,
        },
        alerts: {
          draftInvoicesCount: 0,
          rejectedInvoicesCount: 0,
          retentionDivergenceCount: 0,
          expiringCompanyCerts: [],
          expiringProfCerts: [],
          topOverdue: [],
        },
        receivables: [],
        invoices: [],
        payables: [],
        consolidatedInvoices: [],
        consolidatedPayables: [],
      });
    }

    // Apenas NFS-e válidas: status "regular" e fiscal_status "authorized" (ou null para notas legadas históricas)
    const validInvoiceFilter = {
      status: "regular" as const,
      OR: [{ fiscal_status: "authorized" as const }, { fiscal_status: null }],
    };

    const [
      invoices,
      draftOrRejectedInvoices,
      receivables,
      payables,
      professionals,
      clients,
      companyCerts,
      consolidatedInvoices,
      consolidatedPayables,
    ] = await Promise.all([
      db.invoice.findMany({
        where: { companyId, ...validInvoiceFilter },
        select: {
          id: true,
          invoice_number: true,
          issue_date: true,
          base_amount: true,
          total_amount: true,
          client_id: true,
          client: { select: { id: true, name: true } },
        },
      }),
      db.invoice.findMany({
        where: {
          companyId,
          fiscal_status: { in: ["draft", "rejected"] },
          status: { not: "cancelada" },
        },
        select: {
          id: true,
          invoice_number: true,
          fiscal_status: true,
          total_amount: true,
          issue_date: true,
          rejection_message: true,
          client: { select: { name: true } },
        },
        orderBy: { created_at: "desc" },
      }),
      db.accountsReceivable.findMany({
        where: { companyId, status: { not: "cancelled" } },
        include: {
          installments: { include: { retention: true } },
          client: { select: { id: true, name: true, fantasy_name: true } },
          invoice: {
            select: {
              id: true,
              invoice_number: true,
              total_amount: true,
              base_amount: true,
              tax_retained: true,
              iss_amount: true,
              retentions: true,
              client: { select: { id: true, name: true } },
            },
          },
        },
      }),
      db.accountsPayable.findMany({
        where: { companyId, status: { not: "cancelled" } },
        select: {
          id: true,
          professional_id: true,
          professional: { select: { id: true, name: true } },
          gross_amount: true,
          admin_fee_amount: true,
          amount: true,
          due_date: true,
          status: true,
        },
      }),
      db.professional.findMany({
        where: { companyId, status: "active" },
        select: {
          id: true,
          name: true,
          certificate_valid_to: true,
        },
      }),
      db.client.findMany({
        where: { companyId, status: "active" },
        select: { id: true },
      }),
      db.companyCertificate.findMany({
        where: { companyId, is_active: true },
        select: { id: true, subject_cn: true, valid_to: true },
      }),
      db.invoice.findMany({
        where: validInvoiceFilter,
        select: {
          issue_date: true,
          total_amount: true,
          base_amount: true,
        },
      }),
      db.accountsPayable.findMany({
        where: { status: { not: "cancelled" } },
        select: {
          due_date: true,
          admin_fee_amount: true,
        },
      }),
    ]);

    const now = new Date();
    const currentYearUTC = now.getUTCFullYear();
    const currentMonthUTC = now.getUTCMonth();
    const prevMonthUTC = currentMonthUTC === 0 ? 11 : currentMonthUTC - 1;
    const prevYearUTC =
      currentMonthUTC === 0 ? currentYearUTC - 1 : currentYearUTC;

    // --- Cálculos financeiros principais
    let totalReceivable = 0;
    let overdueCount = 0;
    let overdueAmount = 0;
    let retentionDivergenceCount = 0;
    const overdueItems: Array<{
      id: string;
      document: string;
      clientName: string;
      dueDate: string;
      daysOverdue: number;
      amount: number;
    }> = [];

    const todayNoon = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0
    );

    for (const r of receivables) {
      const summary = getReceivableSummary(r);
      if (summary.hasRetentionDivergence) {
        retentionDivergenceCount++;
      }

      if (
        r.status === "pending" ||
        r.status === "overdue" ||
        r.status === "partially_paid"
      ) {
        totalReceivable = round2(totalReceivable + summary.remainingGross);

        if (r.due_date && summary.remainingGross > 0.01) {
          const d = new Date(r.due_date);
          const dueEnd = new Date(
            d.getUTCFullYear(),
            d.getUTCMonth(),
            d.getUTCDate(),
            23,
            59,
            59
          );
          if (dueEnd.getTime() < now.getTime()) {
            overdueCount++;
            overdueAmount = round2(overdueAmount + summary.remainingGross);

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
            overdueItems.push({
              id: r.id,
              document: r.document || r.invoice?.invoice_number || "-",
              clientName:
                r.client?.name ||
                r.invoice?.client?.name ||
                "Cliente não informado",
              dueDate: d.toISOString(),
              daysOverdue,
              amount: summary.remainingGross,
            });
          }
        }
      }
    }

    overdueItems.sort((a, b) => b.daysOverdue - a.daysOverdue);

    const openPayables = payables.filter(
      (p) =>
        p.status === "pending" ||
        p.status === "overdue" ||
        p.status === "partially_paid"
    );
    const totalPayable = round2(
      openPayables.reduce((sum, p) => sum + (p.amount || 0), 0)
    );

    let monthlyRevenue = 0;
    let previousMonthRevenue = 0;

    // Média dos últimos 6 meses anteriores ao mês atual
    const last6Keys = new Set<string>();
    for (let offset = 1; offset <= 6; offset++) {
      const ref = new Date(Date.UTC(currentYearUTC, currentMonthUTC - offset, 1));
      last6Keys.add(`${ref.getUTCFullYear()}-${ref.getUTCMonth()}`);
    }
    let last6Sum = 0;

    for (const inv of invoices) {
      const d = toDate(inv.issue_date);
      if (!d) continue;
      const val = Number(inv.total_amount || inv.base_amount || 0);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();

      if (y === currentYearUTC && m === currentMonthUTC) {
        monthlyRevenue = round2(monthlyRevenue + val);
      } else if (y === prevYearUTC && m === prevMonthUTC) {
        previousMonthRevenue = round2(previousMonthRevenue + val);
      }

      if (last6Keys.has(`${y}-${m}`)) {
        last6Sum = round2(last6Sum + val);
      }
    }

    const avgLast6MonthsRevenue = round2(last6Sum / 6);
    const revenueGrowthPercent =
      previousMonthRevenue > 0
        ? round2(((monthlyRevenue - previousMonthRevenue) / previousMonthRevenue) * 100)
        : monthlyRevenue > 0
          ? 100
          : 0;

    const adminFees = round2(
      payables
        .filter((p) => {
          const d = toDate(p.due_date);
          if (!d) return false;
          return (
            d.getUTCFullYear() === currentYearUTC &&
            d.getUTCMonth() === currentMonthUTC
          );
        })
        .reduce((sum, p) => sum + (p.admin_fee_amount || 0), 0)
    );

    // Certificados a vencer em até 30 dias (ou já vencidos)
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const expiringCompanyCerts = companyCerts
      .filter((c) => c.valid_to && new Date(c.valid_to) <= in30Days)
      .map((c) => ({
        id: c.id,
        name: c.subject_cn,
        validTo: c.valid_to,
      }));

    const expiringProfCerts = professionals
      .filter(
        (p) =>
          p.certificate_valid_to && new Date(p.certificate_valid_to) <= in30Days
      )
      .map((p) => ({
        id: p.id,
        name: p.name,
        validTo: p.certificate_valid_to,
      }));

    const draftInvoices = draftOrRejectedInvoices.filter(
      (i) => i.fiscal_status === "draft"
    );
    const rejectedInvoices = draftOrRejectedInvoices.filter(
      (i) => i.fiscal_status === "rejected"
    );

    return NextResponse.json({
      companies,
      financialData: {
        totalReceivable,
        totalPayable,
        openPayablesCount: openPayables.length,
        monthlyRevenue,
        previousMonthRevenue,
        avgLast6MonthsRevenue,
        revenueGrowthPercent,
        adminFees,
        overdueCount,
        overdueAmount,
        pendingInvoices: invoices.length,
        totalClients: clients.length,
        totalProfessionals: professionals.length,
      },
      alerts: {
        draftInvoicesCount: draftInvoices.length,
        rejectedInvoicesCount: rejectedInvoices.length,
        retentionDivergenceCount,
        expiringCompanyCerts,
        expiringProfCerts,
        topOverdue: overdueItems.slice(0, 5),
      },
      receivables,
      invoices,
      payables,
      consolidatedInvoices,
      consolidatedPayables,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to load dashboard data" },
      { status: 500 }
    );
  }
}
