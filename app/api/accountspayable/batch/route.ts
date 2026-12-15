import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { notifyProfessionalsOnPayablesPaidBatch } from "@/lib/professional-notifications";

export const maxDuration = 60;

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, ids, payment_date, observations } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma conta informada para a operação em lote" },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(ids.map((id) => String(id))));
    const userName = await getClerkUserName();
    const now = getBRTDate();

    if (action === "pay") {
      const paymentDate = payment_date ? new Date(payment_date) : now;
      const obsText = observations?.trim() || "Baixa completa em lote";

      const settledPayables = await db.$transaction(async (tx) => {
        // 1) Busca apenas os campos necessários para validação, baixa e notificação
        const payables = await tx.accountsPayable.findMany({
          where: { id: { in: uniqueIds } },
          select: {
            id: true,
            companyId: true,
            professional_id: true,
            invoice_id: true,
            document: true,
            amount: true,
            status: true,
            installments: { select: { id: true } },
            invoice: {
              select: {
                client: { select: { name: true } },
              },
            },
          },
        });

        if (payables.length === 0) {
          throw new Error("Nenhuma conta encontrada");
        }

        // Validação: Todas as contas devem estar totalmente em aberto
        const hasInvalidForPay = payables.some(
          (p) => p.status !== "pending" || p.installments.length > 0
        );

        if (hasInvalidForPay) {
          throw new Error("Selecione apenas Contas em aberto.");
        }

        const targetIds = payables.map((p) => p.id);

        // 2) Insere todas as parcelas em um único INSERT em lote
        await tx.paymentPayableInstallment.createMany({
          data: payables.map((payable) => ({
            accounts_payable_id: payable.id,
            amount_paid: payable.amount,
            discount: 0,
            payment_date: paymentDate,
            observations: obsText,
            created_at: now,
            updated_at: now,
            ...(userName ? { created_by: userName, updated_by: userName } : {}),
          })),
        });

        // 3) Atualiza todas as contas para pagas em um único UPDATE em lote
        await tx.accountsPayable.updateMany({
          where: { id: { in: targetIds } },
          data: {
            status: "paid",
            payment_date: paymentDate,
          },
        });

        return payables;
      }, TX_OPTIONS);

      // Notificações em lote (1 único INSERT, fora da transação principal)
      await notifyProfessionalsOnPayablesPaidBatch(
        settledPayables.map((acc) => ({
          companyId: acc.companyId,
          professionalId: acc.professional_id,
          invoiceId: acc.invoice_id,
          document: acc.document,
          clientName: acc.invoice?.client?.name || null,
          amountPaid: acc.amount,
          paymentDate,
        }))
      );

      return NextResponse.json(
        { success: true, count: settledPayables.length },
        { status: 200 }
      );
    }

    if (action === "delete" || action === "delete_installments") {
      await db.$transaction(async (tx) => {
        const payables = await tx.accountsPayable.findMany({
          where: { id: { in: uniqueIds } },
          select: {
            id: true,
            status: true,
            installments: { select: { id: true } },
          },
        });

        if (payables.length === 0) {
          throw new Error("Nenhuma conta encontrada");
        }

        // Validação: Todas as contas devem estar totalmente baixadas (possuir baixas)
        const hasInvalidForDelete = payables.some(
          (p) => p.status !== "paid" || p.installments.length === 0
        );

        if (hasInvalidForDelete) {
          throw new Error("Você está tentando excluir contas que não possuem baixas.");
        }

        const targetIds = payables.map((p) => p.id);

        // Exclui todas as parcelas das contas selecionadas
        await tx.paymentPayableInstallment.deleteMany({
          where: { accounts_payable_id: { in: targetIds } },
        });

        // Reseta o status das contas para pendente e limpa payment_date
        await tx.accountsPayable.updateMany({
          where: { id: { in: targetIds } },
          data: {
            status: "pending",
            payment_date: null,
          },
        });
      }, TX_OPTIONS);

      return NextResponse.json(
        { success: true, count: uniqueIds.length, affectedIds: uniqueIds },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "Ação inválida. Use 'pay' ou 'delete'." },
      { status: 400 }
    );
  } catch (err: any) {
    console.error("POST /api/accountspayable/batch error:", err);
    return NextResponse.json(
      { error: err.message || "Erro ao processar operação em lote de contas a pagar" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const body = await req.json();
    const { ids } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "Nenhuma conta informada para exclusão de baixas" },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(ids.map((id) => String(id))));

    await db.$transaction(async (tx) => {
      const payables = await tx.accountsPayable.findMany({
        where: { id: { in: uniqueIds } },
        select: {
          id: true,
          status: true,
          installments: { select: { id: true } },
        },
      });

      if (payables.length === 0) {
        throw new Error("Nenhuma conta encontrada");
      }

      // Validação: Todas as contas devem estar totalmente baixadas
      const hasInvalidForDelete = payables.some(
        (p) => p.status !== "paid" || p.installments.length === 0
      );

      if (hasInvalidForDelete) {
        throw new Error("Você está tentando excluir contas que não possuem baixas.");
      }

      const targetIds = payables.map((p) => p.id);

      // Exclui todas as parcelas das contas selecionadas
      await tx.paymentPayableInstallment.deleteMany({
        where: { accounts_payable_id: { in: targetIds } },
      });

      // Reseta o status das contas para pendente e limpa payment_date
      await tx.accountsPayable.updateMany({
        where: { id: { in: targetIds } },
        data: {
          status: "pending",
          payment_date: null,
        },
      });
    }, TX_OPTIONS);

    return NextResponse.json(
      { success: true, count: uniqueIds.length, affectedIds: uniqueIds },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("DELETE /api/accountspayable/batch error:", err);
    return NextResponse.json(
      { error: err.message || "Erro ao excluir baixas em lote" },
      { status: 400 }
    );
  }
}
