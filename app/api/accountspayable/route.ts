import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { notifyProfessionalOnPayablePaid } from "@/lib/professional-notifications";

// GET
// GET: listar todas as accountsPayable
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório" },
        { status: 400 }
      );
    }

    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    const now = new Date();
    // Início de 4 meses atrás (primeiro dia do mês, 00:00:00.000 UTC)
    const defaultStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 4, 1, 0, 0, 0, 0));
    // Fim da data corrente (23:59:59.999 UTC)
    const defaultEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));

    const dueDateFilter: { gte?: Date; lte?: Date } = {};

    if (!startDateParam && !endDateParam) {
      // Padrão: últimos 4 meses até a data corrente
      dueDateFilter.gte = defaultStart;
      dueDateFilter.lte = defaultEnd;
    } else {
      if (startDateParam) {
        dueDateFilter.gte = new Date(startDateParam + "T00:00:00.000Z");
      }
      if (endDateParam) {
        dueDateFilter.lte = new Date(endDateParam + "T23:59:59.999Z");
      }
    }

    // Query única com select enxuto (sem nfse_xml, sem company repetida, sem campos pesados)
    const rawAccounts = await db.accountsPayable.findMany({
      where: {
        companyId,
        due_date: dueDateFilter,
      },
      select: {
        id: true,
        companyId: true,
        professional_id: true,
        invoice_id: true,
        document: true,
        due_date: true,
        gross_amount: true,
        admin_fee_percentage: true,
        admin_fee_amount: true,
        amount: true,
        description: true,
        status: true,
        professional: {
          select: {
            id: true,
            name: true,
            bank: true,
            agency: true,
            account: true,
            pix_key_type: true,
            pix_key: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoice_number: true,
            client: {
              select: {
                id: true,
                name: true,
              },
            },
            accounts_receivable: {
              select: {
                id: true,
                status: true,
                amount: true,
                installments: {
                  select: {
                    id: true,
                    amount_paid: true,
                    discount: true,
                    payment_date: true,
                    retention: {
                      select: {
                        gross_settled: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        installments: {
          select: {
            id: true,
            accounts_payable_id: true,
            amount_paid: true,
            payment_date: true,
            discount: true,
            observations: true,
          },
          orderBy: { payment_date: "asc" },
        },
      },
      orderBy: {
        due_date: "desc",
      },
    });

    // Prioriza repasses pendentes/parciais cujo recebível já foi baixado
    const isAuthorized = (acc: (typeof rawAccounts)[number]) =>
      acc.status !== "paid" &&
      acc.status !== "cancelled" &&
      ((acc.invoice?.accounts_receivable?.installments?.length ?? 0) > 0 ||
        acc.invoice?.accounts_receivable?.status === "paid" ||
        acc.invoice?.accounts_receivable?.status === "partially_paid");

    const accounts = [
      ...rawAccounts.filter(isAuthorized),
      ...rawAccounts.filter((acc) => !isAuthorized(acc)),
    ];

    return NextResponse.json({ accounts }, { status: 200 });

  } catch (error) {
    console.error("GET /accountsPayable error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar contas a pagar" },
      { status: 500 }
    );
  }
}

// POST
export async function POST(req: Request) {
  try {
    const body = await req.json();

    let {
      accounts_payable_id,
      amount_paid,
      payment_date,
      discount,
      observations
    } = body;

    // 🔒 Normalização
    amount_paid = Number(amount_paid);
    discount = Number(discount || 0);

    if (!accounts_payable_id || !payment_date) {
      return NextResponse.json(
        { error: "Campos obrigatórios faltando" },
        { status: 400 }
      );
    }

    if (isNaN(amount_paid) || amount_paid <= 0) {
      return NextResponse.json(
        { error: "Valor pago inválido" },
        { status: 400 }
      );
    }

    if (isNaN(discount) || discount < 0) {
      return NextResponse.json(
        { error: "Desconto inválido" },
        { status: 400 }
      );
    }

    const userName = await getClerkUserName();
    const now = getBRTDate();

    const result = await db.$transaction(async (tx) => {

      const payable = await tx.accountsPayable.findUnique({
        where: { id: accounts_payable_id },
        include: {
          installments: true,
          invoice: { select: { client: { select: { name: true } } } },
        },
      });

      if (!payable) {
        throw new Error("Conta a pagar não encontrada");
      }

      const totalPaidSoFar =
        payable.installments?.reduce(
          (sum, i) => sum + i.amount_paid + (i.discount || 0),
          0
        ) || 0;

      const round = (v: number) => Number(v.toFixed(2));

      const newTotal = round(amount_paid + discount);
      const newTotalPaid = round(totalPaidSoFar + newTotal);
      const totalAmount = round(payable.amount);

      // 🚫 BLOQUEIO DE EXCESSO
      if (newTotalPaid > payable.amount) {
        throw new Error(
          `Pagamento excede o valor total. Restante: ${payable.amount - totalPaidSoFar}`
        );
      }

      // 💾 cria parcela
      const installment = await tx.paymentPayableInstallment.create({
        data: {
          accounts_payable_id,
          amount_paid,
          payment_date: new Date(payment_date),
          discount,
          observations: observations?.trim() || null,
          created_at: now,
          updated_at: now,
          ...(userName ? { created_by: userName, updated_by: userName } : {}),
        },
      });

      // 🔢 status
      let newStatus: "pending" | "partially_paid" | "paid" = "pending";

      if (newTotalPaid === 0) {
        newStatus = "pending";
      } else if (newTotalPaid < totalAmount) {
        newStatus = "partially_paid";
      } else {
        newStatus = "paid";
      }

      // 📅 última data válida
      const latestPaymentDate =
        newStatus === "paid"
          ? new Date(payment_date)
          : payable.payment_date;

      await tx.accountsPayable.update({
        where: { id: accounts_payable_id },
        data: {
          status: newStatus,
          payment_date: latestPaymentDate,
        },
      });

      return {
        installment,
        notifyInfo: {
          companyId: payable.companyId,
          professionalId: payable.professional_id,
          invoiceId: payable.invoice_id,
          document: payable.document,
          clientName: payable.invoice?.client?.name || null,
        },
      };
    });

    await notifyProfessionalOnPayablePaid({
      ...result.notifyInfo,
      amountPaid: amount_paid,
      paymentDate: payment_date,
    });

    return NextResponse.json(result.installment, { status: 201 });

  } catch (err: any) {
    console.error("POST /accountsPayable error:", err);

    return NextResponse.json(
      { error: err.message || "Erro ao criar pagamento" },
      { status: 500 }
    );
  }
}