import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getReceivableSummary } from "@/lib/receivable-utils";

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  // value may be ISO string from Prisma or raw JSON
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");

  if (!companyId) {
    return NextResponse.json({ error: "companyId is required" }, { status: 400 });
  }

  try {
    const companies = await db.company.findMany();

    // Apenas NFS-e válidas: status "regular" e fiscal_status "authorized" (ou null para notas legadas históricas)
    // Exclui automaticamente rascunhos (draft), rejeitadas (rejected), em processamento (processing) e canceladas.
    const validInvoiceFilter = {
      status: "regular" as const,
      OR: [
        { fiscal_status: "authorized" as const },
        { fiscal_status: null },
      ],
    };

    const invoices = await db.invoice.findMany({
      where: {
        companyId,
        ...validInvoiceFilter,
      },
    });

    const receivables = await db.accountsReceivable.findMany({
      where: {
        companyId,
        status: { not: "cancelled" },
      },
      include: {
        installments: {
          include: { retention: true },
        },
        client: true,
        invoice: {
          include: {
            client: true,
            retentions: true,
          },
        },
      },
    });

    const payables = await db.accountsPayable.findMany({
      where: {
        companyId,
        status: { not: "cancelled" },
      },
    });

    const professionals = await db.professional.findMany({
      where: { 
        companyId,
        status: "active",
      }
    });

    const clients = await db.client.findMany({
      where: { 
        companyId,
        status: "active",
      }
    });

    // Use UTC year/month to avoid timezone shifts
    const now = new Date();
    const currentYearUTC = now.getUTCFullYear();
    const currentMonthUTC = now.getUTCMonth();

    // --- cálculos
    const totalReceivable = receivables
      .filter(r => r.status === "pending" || r.status === "overdue" || r.status === "partially_paid")
      .reduce((sum, r) => sum + getReceivableSummary(r).remainingGross, 0);

    const totalPayable = payables
      .filter(p => p.status === "pending" || p.status === "overdue")
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    const monthlyRevenue = invoices
      .filter(i => {
        const d = toDate(i.issue_date);
        if (!d) return false;
        return d.getUTCFullYear() === currentYearUTC && d.getUTCMonth() === currentMonthUTC;
      })
      .reduce((sum, i) => sum + (i.total_amount || i.base_amount || 0), 0);

    const adminFees = payables
      .filter(p => {
        const d = toDate(p.due_date);
        if (!d) return false;
        return d.getUTCFullYear() === currentYearUTC && d.getUTCMonth() === currentMonthUTC;
      })
      .reduce((sum, p) => sum + (p.admin_fee_amount || 0), 0);

    const pendingInvoices = invoices.length;

    // Invoices e Payables consolidados de todas as empresas (apenas notas válidas/autorizadas e títulos não cancelados)
    const consolidatedInvoices = await db.invoice.findMany({
      where: validInvoiceFilter,
      select: {
        issue_date: true,
        total_amount: true,
        base_amount: true,
      },
    });

    const consolidatedPayables = await db.accountsPayable.findMany({
      where: {
        status: { not: "cancelled" },
      },
      select: {
        due_date: true,
        admin_fee_amount: true,
      },
    });

    return NextResponse.json({
      companies,
      financialData: {
        totalReceivable,
        totalPayable,
        monthlyRevenue,
        adminFees,
        pendingInvoices,
        totalClients: clients.length,
        totalProfessionals: professionals.length,
      },
      receivables: receivables,
      invoices: invoices,
      payables: payables,
      consolidatedInvoices,
      consolidatedPayables,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to load dashboard data" }, { status: 500 });
  }
}
