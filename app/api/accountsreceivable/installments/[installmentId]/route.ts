import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getInstallmentGrossSettled } from "@/lib/receivable-utils";

const round2 = (value: number): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export async function DELETE(
  req: Request,
  context: { params: Promise<{ installmentId: string }> }
) {
  const { installmentId } = await context.params;

  try {
    const result = await db.$transaction(async (tx) => {

      // 🔍 busca installment
      const installment = await tx.paymentInstallment.findUnique({
        where: { id: installmentId },
      });

      if (!installment) {
        throw new Error("Installment não encontrado");
      }

      const receivableId = installment.accounts_receivable_id;

      // 🗑️ deleta
      await tx.paymentInstallment.delete({
        where: { id: installmentId },
      });

      // 🔄 busca restantes ORDENADO (com retention para somar gross_settled)
      const remainingInstallments = await tx.paymentInstallment.findMany({
        where: { accounts_receivable_id: receivableId },
        include: { retention: true },
        orderBy: { payment_date: "asc" },
      });

      const totalGrossSettled = round2(
        remainingInstallments.reduce(
          (sum, i) => sum + getInstallmentGrossSettled(i),
          0
        )
      );

      // 📄 busca receivable
      const receivable = await tx.accountsReceivable.findUnique({
        where: { id: receivableId },
        include: { invoice: true },
      });

      if (!receivable) {
        throw new Error("Receivable não encontrado");
      }

      // 🔢 status baseado no bruto quitado
      let status: "pending" | "partially_paid" | "paid" = "pending";

      if (totalGrossSettled <= 0.009) {
        status = "pending";
      } else if (totalGrossSettled < round2(receivable.amount - 0.01)) {
        status = "partially_paid";
      } else {
        status = "paid";
      }

      // 📅 recalcula última data de pagamento
      const lastPayment =
        remainingInstallments.length > 0
          ? remainingInstallments[remainingInstallments.length - 1].payment_date
          : null;

      // 🧾 atualiza receivable
      await tx.accountsReceivable.update({
        where: { id: receivableId },
        data: {
          status,
          payment_date: lastPayment,
        },
      });

      // 🔒/🔓 controle da invoice
      if (receivable.invoice_id) {
        const shouldLock = remainingInstallments.length > 0;

        await tx.invoice.update({
          where: { id: receivable.invoice_id },
          data: { locked: shouldLock },
        });
      }

      return {
        message: "Installment deletado com sucesso",
        status,
        totalGrossSettled,
      };
    });

    return NextResponse.json(result);

  } catch (error: any) {
    console.error("DELETE installment error:", error);

    return NextResponse.json(
      { error: error.message || "Erro ao deletar installment" },
      { status: 500 }
    );
  }
}