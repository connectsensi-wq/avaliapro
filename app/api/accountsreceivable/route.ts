import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { getInstallmentGrossSettled } from "@/lib/receivable-utils";

const round2 = (value: number): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// GET: listar todas as accountsReceivable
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
    const defaultStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 4, 1, 0, 0, 0, 0)
    );
    const defaultEnd = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        23,
        59,
        59,
        999
      )
    );

    const dueDateFilter: { gte?: Date; lte?: Date } = {};

    if (!startDateParam && !endDateParam) {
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

    const accounts_receivable = await db.accountsReceivable.findMany({
      where: {
        companyId,
        due_date: dueDateFilter,
      },
      select: {
        id: true,
        companyId: true,
        client_id: true,
        invoice_id: true,
        document: true,
        due_date: true,
        amount: true,
        status: true,
        client: {
          select: {
            id: true,
            name: true,
          },
        },
        invoice: {
          select: {
            id: true,
            invoice_number: true,
            issue_date: true,
            total_amount: true,
            tax_retained: true,
            retentions: {
              select: {
                irpj: true,
                pis_pasep: true,
                cofins: true,
                csll: true,
                inss: true,
              },
            },
          },
        },
        installments: {
          select: {
            id: true,
            accounts_receivable_id: true,
            amount_paid: true,
            payment_date: true,
            discount: true,
            observations: true,
            retention: {
              select: {
                id: true,
                gross_settled: true,
                irrf: true,
                pis: true,
                cofins: true,
                csll: true,
                inss: true,
                iss: true,
                other: true,
                total_retentions: true,
              },
            },
          },
          orderBy: { payment_date: "asc" },
        },
      },
      orderBy: { due_date: "desc" },
    });

    return NextResponse.json(accounts_receivable);
  } catch (error) {
    console.error("GET /accountsReceivable error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar contas a receber" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const accounts_receivable_id = body.accounts_receivable_id;
    const payment_date = body.payment_date;
    const amount_paid = round2(Number(body.amount_paid ?? 0));
    const discount = round2(Number(body.discount ?? 0));
    const observations = body.observations;

    const rawRet = body.retention ?? {};
    const irrf = round2(Math.max(0, Number(rawRet.irrf ?? 0)));
    const pis = round2(Math.max(0, Number(rawRet.pis ?? 0)));
    const cofins = round2(Math.max(0, Number(rawRet.cofins ?? 0)));
    const csll = round2(Math.max(0, Number(rawRet.csll ?? 0)));
    const inss = round2(Math.max(0, Number(rawRet.inss ?? 0)));
    const iss = round2(Math.max(0, Number(rawRet.iss ?? 0)));
    const other = round2(Math.max(0, Number(rawRet.other ?? 0)));
    const totalRetentions = round2(
      irrf + pis + cofins + csll + inss + iss + other
    );

    if (!accounts_receivable_id || !payment_date) {
      return NextResponse.json(
        { error: "Campos obrigatórios faltando" },
        { status: 400 }
      );
    }

    if (isNaN(amount_paid) || amount_paid < 0) {
      return NextResponse.json(
        { error: "Valor recebido inválido" },
        { status: 400 }
      );
    }

    if (isNaN(discount) || discount < 0) {
      return NextResponse.json(
        { error: "Desconto inválido" },
        { status: 400 }
      );
    }

    const grossSettled = round2(amount_paid + discount + totalRetentions);
    if (grossSettled <= 0) {
      return NextResponse.json(
        { error: "O valor bruto quitado deve ser maior que zero" },
        { status: 400 }
      );
    }

    const userName = await getClerkUserName();
    const now = getBRTDate();

    const result = await db.$transaction(async (tx) => {
      const receivable = await tx.accountsReceivable.findUnique({
        where: { id: accounts_receivable_id },
        include: {
          installments: { include: { retention: true } },
          invoice: true,
        },
      });

      if (!receivable) {
        throw new Error("Recebível não encontrado");
      }

      const totalGrossSettledSoFar = round2(
        (receivable.installments || []).reduce(
          (sum, i) => sum + getInstallmentGrossSettled(i),
          0
        )
      );

      const newTotalGrossSettled = round2(totalGrossSettledSoFar + grossSettled);
      const totalAmount = round2(receivable.amount);

      if (newTotalGrossSettled > round2(totalAmount + 0.01)) {
        const remaining = round2(Math.max(0, totalAmount - totalGrossSettledSoFar));
        throw new Error(
          `Bruto quitado (R$ ${grossSettled.toFixed(2)}) excede o saldo em aberto de R$ ${remaining.toFixed(2)}.`
        );
      }

      const installment = await tx.paymentInstallment.create({
        data: {
          accounts_receivable_id,
          amount_paid,
          payment_date: new Date(payment_date),
          discount,
          observations: observations || null,
          created_at: now,
          updated_at: now,
          ...(userName ? { created_by: userName, updated_by: userName } : {}),
          retention: {
            create: {
              gross_settled: grossSettled,
              irrf,
              pis,
              cofins,
              csll,
              inss,
              iss,
              other,
              total_retentions: totalRetentions,
              created_at: now,
              updated_at: now,
            },
          },
        },
        include: {
          retention: true,
        },
      });

      let newStatus: "pending" | "partially_paid" | "paid" = "pending";
      if (newTotalGrossSettled <= 0.009) {
        newStatus = "pending";
      } else if (newTotalGrossSettled < round2(totalAmount - 0.01)) {
        newStatus = "partially_paid";
      } else {
        newStatus = "paid";
      }

      const latestPaymentDate =
        newStatus === "paid"
          ? new Date(payment_date)
          : receivable.payment_date;

      await tx.accountsReceivable.update({
        where: { id: accounts_receivable_id },
        data: {
          status: newStatus,
          payment_date: latestPaymentDate,
        },
      });

      if (receivable.invoice_id) {
        await tx.invoice.update({
          where: { id: receivable.invoice_id },
          data: { locked: true },
        });
      }

      return installment;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    console.error("POST /accountsReceivable error:", error);
    return NextResponse.json(
      { error: error.message || "Erro ao registrar recebimento" },
      { status: 400 }
    );
  }
}
