import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import db from "@/lib/db";

const MONTH_LABELS = [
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

const round2 = (v: number) => Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;

async function resolveLoggedProfessionals() {
  const { userId } = await auth();
  if (!userId) {
    return {
      userId: null,
      isProfessionalRole: false,
      professionals: [],
      clerkName: null,
    };
  }

  let professionals = await db.professional.findMany({
    where: { clerkUserId: userId },
    select: {
      id: true,
      name: true,
      companyId: true,
      email: true,
      onboarding_completed: true,
      specialty: { select: { name: true } },
      company: { select: { id: true, name: true, fantasy_name: true } },
    },
  });

  const user = await currentUser();
  const role = (user?.publicMetadata as { role?: string } | undefined)?.role;
  const isProfessionalRole = role === "professional";
  const clerkEmail = user?.emailAddresses?.[0]?.emailAddress?.trim().toLowerCase();
  const clerkName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.fullName?.trim() ||
    user?.username ||
    null;

  // Fallback seguro por e-mail caso o cadastro antigo ainda não tenha clerkUserId gravado
  if (professionals.length === 0 && clerkEmail) {
    const byEmail = await db.professional.findMany({
      where: {
        email: { equals: clerkEmail, mode: "insensitive" },
      },
      select: {
        id: true,
        name: true,
        companyId: true,
        email: true,
        onboarding_completed: true,
        specialty: { select: { name: true } },
        company: { select: { id: true, name: true, fantasy_name: true } },
      },
    });

    if (byEmail.length > 0) {
      await db.professional
        .updateMany({
          where: { id: { in: byEmail.map((p) => p.id) }, clerkUserId: null },
          data: { clerkUserId: userId },
        })
        .catch(() => {});
      professionals = byEmail;
    }
  }

  return { userId, isProfessionalRole, professionals, clerkName };
}

export async function GET(req: Request) {
  try {
    const { userId, isProfessionalRole, professionals, clerkName } =
      await resolveLoggedProfessionals();
    if (!userId) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const now = new Date();
    const yearParam = parseInt(searchParams.get("year") || "", 10);
    const selectedYear = Number.isFinite(yearParam) ? yearParam : now.getUTCFullYear();

    if (professionals.length === 0) {
      return NextResponse.json({
        linked: false,
        onboardingRequired: false,
        professionalName: clerkName || "Profissional",
        specialtyName: null,
        selectedYear,
        availableYears: [selectedYear],
        annualProduction: 0,
        annualNetReceived: 0,
        monthlyProduction: MONTH_LABELS.map((label, idx) => ({
          month: idx + 1,
          label,
          production: 0,
        })),
        recentInvoices: [],
        unreadNotificationsCount: 0,
      });
    }

    const primaryProf = professionals[0];
    const onboardingRequired =
      isProfessionalRole && professionals.some((p) => !p.onboarding_completed);

    if (onboardingRequired) {
      return NextResponse.json({
        linked: true,
        onboardingRequired: true,
        professionalName: clerkName || primaryProf.name,
        specialtyName: primaryProf.specialty?.name || null,
        selectedYear,
        availableYears: [selectedYear],
        annualProduction: 0,
        annualNetReceived: 0,
        monthlyProduction: MONTH_LABELS.map((label, idx) => ({
          month: idx + 1,
          label,
          production: 0,
        })),
        recentInvoices: [],
        unreadNotificationsCount: 0,
      });
    }

    const professionalIds = professionals.map((p) => p.id);

    const yearStart = new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(selectedYear, 11, 31, 23, 59, 59, 999));

    const validInvoiceWhere = {
      status: "regular" as const,
      OR: [{ fiscal_status: "authorized" as const }, { fiscal_status: null }],
    };

    const [yearItems, recentItems, payables, unreadNotificationsCount] =
      await Promise.all([
        // 1. Produção do ano selecionado (exclusivamente InvoiceServiceItem do profissional)
        db.invoiceServiceItem.findMany({
          where: {
            professional_id: { in: professionalIds },
            invoice: {
              ...validInvoiceWhere,
              issue_date: { gte: yearStart, lte: yearEnd },
            },
          },
          select: {
            service_value: true,
            invoice: {
              select: {
                issue_date: true,
              },
            },
          },
        }),

        // 2. Últimas notas emitidas onde este profissional participou
        db.invoiceServiceItem.findMany({
          where: {
            professional_id: { in: professionalIds },
            invoice: validInvoiceWhere,
          },
          select: {
            id: true,
            invoice_id: true,
            professional_id: true,
            service_value: true,
            description: true,
            invoice: {
              select: {
                id: true,
                invoice_number: true,
                issue_date: true,
                client: { select: { name: true } },
                company: { select: { name: true, fantasy_name: true } },
              },
            },
          },
          orderBy: {
            invoice: { issue_date: "desc" },
          },
          take: 100,
        }),

        // 3. Contas a Pagar (repasses) do profissional para cruzar valor líquido recebido
        db.accountsPayable.findMany({
          where: {
            professional_id: { in: professionalIds },
          },
          select: {
            id: true,
            invoice_id: true,
            professional_id: true,
            gross_amount: true,
            admin_fee_percentage: true,
            admin_fee_amount: true,
            amount: true,
            status: true,
            due_date: true,
            installments: {
              select: {
                amount_paid: true,
                discount: true,
                payment_date: true,
              },
              orderBy: { payment_date: "desc" },
            },
          },
        }),

        // 4. Contador de mensagens não lidas
        db.professionalNotification.count({
          where: {
            professional_id: { in: professionalIds },
            read_at: null,
          },
        }),
      ]);

    // Produção mensal (Jan-Dez)
    const monthlyTotals = Array(12).fill(0);
    for (const item of yearItems) {
      const dt = new Date(item.invoice.issue_date);
      const m = dt.getUTCMonth();
      if (m >= 0 && m < 12) {
        monthlyTotals[m] = round2(monthlyTotals[m] + Number(item.service_value || 0));
      }
    }

    const annualProduction = round2(
      monthlyTotals.reduce((acc, v) => acc + v, 0)
    );

    // Valor líquido recebido no ano selecionado (pela data de pagamento das parcelas de repasse)
    let annualNetReceived = 0;
    const payableByInvoiceAndProf = new Map<
      string,
      {
        netPayable: number;
        netReceived: number;
        adminFeePct: number;
        adminFeeAmt: number;
        status: "pending" | "partially_paid" | "paid";
        lastPaymentDate: string | null;
      }
    >();

    for (const ap of payables) {
      let paidSum = 0;
      let latestDate: string | null = null;

      for (const inst of ap.installments || []) {
        const val = Number(inst.amount_paid || 0);
        paidSum = round2(paidSum + val);
        const pDate = new Date(inst.payment_date);
        if (pDate.getUTCFullYear() === selectedYear) {
          annualNetReceived = round2(annualNetReceived + val);
        }
        if (!latestDate) {
          latestDate = pDate.toISOString();
        }
      }

      if (ap.invoice_id) {
        const key = `${ap.invoice_id}::${ap.professional_id}`;
        const existing = payableByInvoiceAndProf.get(key);
        const combinedPayable = round2((existing?.netPayable || 0) + Number(ap.amount || 0));
        const combinedReceived = round2((existing?.netReceived || 0) + paidSum);
        const combinedFeeAmt = round2(
          (existing?.adminFeeAmt || 0) + Number(ap.admin_fee_amount || 0)
        );
        const derivedStatus: "pending" | "partially_paid" | "paid" =
          ap.status === "paid" || combinedReceived >= combinedPayable - 0.01
            ? "paid"
            : combinedReceived > 0
            ? "partially_paid"
            : "pending";

        payableByInvoiceAndProf.set(key, {
          netPayable: combinedPayable,
          netReceived: combinedReceived,
          adminFeePct: Number(ap.admin_fee_percentage || 0),
          adminFeeAmt: combinedFeeAmt,
          status: derivedStatus,
          lastPaymentDate: latestDate || existing?.lastPaymentDate || null,
        });
      }
    }

    // Agrupa itens por (invoice_id + professional_id)
    const groupedMap = new Map<
      string,
      {
        id: string;
        invoiceId: string;
        invoiceNumber: string;
        issueDate: string;
        clientName: string;
        companyName: string;
        productionValue: number;
        netPayableAmount: number;
        netReceivedAmount: number;
        adminFeePercentage: number;
        adminFeeAmount: number;
        payoutStatus: "pending" | "partially_paid" | "paid";
        lastPaymentDate: string | null;
      }
    >();

    for (const item of recentItems) {
      const key = `${item.invoice_id}::${item.professional_id}`;
      const existing = groupedMap.get(key);
      const apInfo = payableByInvoiceAndProf.get(key);

      if (existing) {
        existing.productionValue = round2(
          existing.productionValue + Number(item.service_value || 0)
        );
      } else {
        groupedMap.set(key, {
          id: key,
          invoiceId: item.invoice.id,
          invoiceNumber: item.invoice.invoice_number,
          issueDate: new Date(item.invoice.issue_date).toISOString(),
          clientName: item.invoice.client?.name || "Cliente",
          companyName:
            item.invoice.company?.fantasy_name ||
            item.invoice.company?.name ||
            "",
          productionValue: round2(Number(item.service_value || 0)),
          netPayableAmount: apInfo?.netPayable ?? 0,
          netReceivedAmount: apInfo?.netReceived ?? 0,
          adminFeePercentage: apInfo?.adminFeePct ?? 0,
          adminFeeAmount: apInfo?.adminFeeAmt ?? 0,
          payoutStatus: apInfo?.status ?? "pending",
          lastPaymentDate: apInfo?.lastPaymentDate ?? null,
        });
      }
    }

    const recentInvoices = Array.from(groupedMap.values()).slice(0, 40);

    const availableYears = [
      now.getUTCFullYear() - 2,
      now.getUTCFullYear() - 1,
      now.getUTCFullYear(),
    ];

    return NextResponse.json({
      linked: true,
      onboardingRequired: false,
      professionalName: clerkName || primaryProf.name,
      specialtyName: primaryProf.specialty?.name || null,
      selectedYear,
      availableYears,
      annualProduction,
      annualNetReceived,
      monthlyProduction: MONTH_LABELS.map((label, idx) => ({
        month: idx + 1,
        label,
        production: monthlyTotals[idx],
      })),
      recentInvoices,
      unreadNotificationsCount,
    });
  } catch (error) {
    console.error("GET /api/professional/dashboard error:", error);
    return NextResponse.json(
      { error: "Erro ao carregar dados do portal do profissional" },
      { status: 500 }
    );
  }
}
