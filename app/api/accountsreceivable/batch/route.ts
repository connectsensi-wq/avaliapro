import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { getInvoiceHighlightedRetentions } from "@/lib/receivable-utils";

export const maxDuration = 60;

const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 30000,
};

const round2 = (value: number): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, ids, payment_date, observations, ignore_retentions } = body;
    const ignoreRetentions = Boolean(ignore_retentions);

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
      const obsText =
        observations?.trim() ||
        (ignoreRetentions
          ? "Baixa completa em lote (bruto integral sem retenções)"
          : "Baixa completa em lote");

      const count = await db.$transaction(async (tx) => {
        // 1) Busca apenas os campos necessários para validação e cálculo das retenções
        const receivables = await tx.accountsReceivable.findMany({
          where: { id: { in: uniqueIds } },
          select: {
            id: true,
            amount: true,
            status: true,
            invoice_id: true,
            installments: { select: { id: true } },
            invoice: {
              select: {
                total_amount: true,
                base_amount: true,
                tax_retained: true,
                iss_amount: true,
                retentions: {
                  select: {
                    inss: true,
                    irpj: true,
                    csll: true,
                    cofins: true,
                    pis_pasep: true,
                    other_retentions: true,
                  },
                },
              },
            },
          },
        });

        if (receivables.length === 0) {
          throw new Error("Nenhuma conta encontrada");
        }

        // Validação: Todas as contas devem estar totalmente em aberto
        const hasInvalidForPay = receivables.some(
          (r) => r.status !== "pending" || r.installments.length > 0
        );

        if (hasInvalidForPay) {
          throw new Error("Selecione apenas Contas em aberto.");
        }

        // Pré-calcula retenções e líquido por conta em memória
        const computedByReceivableId = new Map<
          string,
          {
            grossTotal: number;
            amountPaidNet: number;
            appliedRet: {
              irrf: number;
              pis: number;
              cofins: number;
              csll: number;
              inss: number;
              iss: number;
              other: number;
              total: number;
            };
          }
        >();

        for (const receivable of receivables) {
          const highlighted = getInvoiceHighlightedRetentions(receivable.invoice);
          const grossTotal = round2(receivable.amount);
          const appliedRet = ignoreRetentions
            ? { irrf: 0, pis: 0, cofins: 0, csll: 0, inss: 0, iss: 0, other: 0, total: 0 }
            : highlighted;
          const amountPaidNet = round2(Math.max(0, grossTotal - appliedRet.total));
          computedByReceivableId.set(receivable.id, {
            grossTotal,
            amountPaidNet,
            appliedRet,
          });
        }

        // 2) Insere todas as parcelas em 1 único INSERT retornando os IDs gerados
        const createdInstallments = await tx.paymentInstallment.createManyAndReturn({
          data: receivables.map((receivable) => ({
            accounts_receivable_id: receivable.id,
            amount_paid: computedByReceivableId.get(receivable.id)!.amountPaidNet,
            discount: 0,
            payment_date: paymentDate,
            observations: obsText,
            created_at: now,
            updated_at: now,
            ...(userName ? { created_by: userName, updated_by: userName } : {}),
          })),
          select: {
            id: true,
            accounts_receivable_id: true,
          },
        });

        // 3) Insere todas as retenções em 1 único INSERT em lote
        await tx.receivableRetention.createMany({
          data: createdInstallments.map((inst) => {
            const calc = computedByReceivableId.get(inst.accounts_receivable_id)!;
            return {
              payment_installment_id: inst.id,
              gross_settled: calc.grossTotal,
              irrf: calc.appliedRet.irrf,
              pis: calc.appliedRet.pis,
              cofins: calc.appliedRet.cofins,
              csll: calc.appliedRet.csll,
              inss: calc.appliedRet.inss,
              iss: calc.appliedRet.iss,
              other: calc.appliedRet.other,
              total_retentions: calc.appliedRet.total,
              created_at: now,
              updated_at: now,
            };
          }),
        });

        // 4) Atualiza todas as contas a receber para pagas em 1 único UPDATE em lote
        const targetIds = receivables.map((r) => r.id);
        await tx.accountsReceivable.updateMany({
          where: { id: { in: targetIds } },
          data: {
            status: "paid",
            payment_date: paymentDate,
          },
        });

        // 5) Trava todas as invoices vinculadas em 1 único UPDATE em lote
        const invoiceIds = receivables
          .map((r) => r.invoice_id)
          .filter((invId): invId is string => Boolean(invId));

        if (invoiceIds.length > 0) {
          await tx.invoice.updateMany({
            where: { id: { in: invoiceIds } },
            data: { locked: true },
          });
        }

        return receivables.length;
      }, TX_OPTIONS);

      return NextResponse.json(
        { success: true, count },
        { status: 200 }
      );
    }

    if (action === "delete" || action === "delete_installments") {
      await db.$transaction(async (tx) => {
        const receivables = await tx.accountsReceivable.findMany({
          where: { id: { in: uniqueIds } },
          select: {
            id: true,
            status: true,
            invoice_id: true,
            installments: { select: { id: true } },
          },
        });

        if (receivables.length === 0) {
          throw new Error("Nenhuma conta encontrada");
        }

        // Validação: Todas as contas devem estar totalmente baixadas (possuir baixas)
        const hasInvalidForDelete = receivables.some(
          (r) => r.status !== "paid" || r.installments.length === 0
        );

        if (hasInvalidForDelete) {
          throw new Error("Você está tentando excluir contas que não possuem baixas.");
        }

        const targetIds = receivables.map((r) => r.id);

        // Exclui todas as parcelas das contas selecionadas (cascade remove ReceivableRetention)
        await tx.paymentInstallment.deleteMany({
          where: { accounts_receivable_id: { in: targetIds } },
        });

        // Reseta o status das contas para pendente e limpa payment_date
        await tx.accountsReceivable.updateMany({
          where: { id: { in: targetIds } },
          data: {
            status: "pending",
            payment_date: null,
          },
        });

        // Se houver invoices associadas a essas contas, destrava as invoices
        const invoiceIds = receivables
          .map((r) => r.invoice_id)
          .filter((invId): invId is string => Boolean(invId));

        if (invoiceIds.length > 0) {
          await tx.invoice.updateMany({
            where: { id: { in: invoiceIds } },
            data: { locked: false },
          });
        }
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
    console.error("POST /api/accountsreceivable/batch error:", err);
    return NextResponse.json(
      { error: err.message || "Erro ao processar operação em lote de contas a receber" },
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
      const receivables = await tx.accountsReceivable.findMany({
        where: { id: { in: uniqueIds } },
        select: {
          id: true,
          status: true,
          invoice_id: true,
          installments: { select: { id: true } },
        },
      });

      if (receivables.length === 0) {
        throw new Error("Nenhuma conta encontrada");
      }

      // Validação: Todas as contas devem estar totalmente baixadas
      const hasInvalidForDelete = receivables.some(
        (r) => r.status !== "paid" || r.installments.length === 0
      );

      if (hasInvalidForDelete) {
        throw new Error("Você está tentando excluir contas que não possuem baixas.");
      }

      const targetIds = receivables.map((r) => r.id);

      // Exclui todas as parcelas das contas selecionadas
      await tx.paymentInstallment.deleteMany({
        where: { accounts_receivable_id: { in: targetIds } },
      });

      // Reseta o status das contas para pendente e limpa payment_date
      await tx.accountsReceivable.updateMany({
        where: { id: { in: targetIds } },
        data: {
          status: "pending",
          payment_date: null,
        },
      });

      // Destrava as invoices vinculadas
      const invoiceIds = receivables
        .map((r) => r.invoice_id)
        .filter((invId): invId is string => Boolean(invId));

      if (invoiceIds.length > 0) {
        await tx.invoice.updateMany({
          where: { id: { in: invoiceIds } },
          data: { locked: false },
        });
      }
    }, TX_OPTIONS);

    return NextResponse.json(
      { success: true, count: uniqueIds.length, affectedIds: uniqueIds },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("DELETE /api/accountsreceivable/batch error:", err);
    return NextResponse.json(
      { error: err.message || "Erro ao excluir baixas em lote" },
      { status: 400 }
    );
  }
}
