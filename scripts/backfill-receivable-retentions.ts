import db from "../lib/db";
import { getInvoiceHighlightedRetentions } from "../lib/receivable-utils";

const round2 = (v: number): number =>
  Math.round((Number(v) + Number.EPSILON) * 100) / 100;

async function main() {
  const receivables = await db.accountsReceivable.findMany({
    include: {
      invoice: {
        include: { retentions: true },
      },
      installments: {
        include: { retention: true },
        orderBy: { payment_date: "asc" },
      },
    },
  });

  let arUpdatedToGross = 0;
  let retentionsCreated = 0;
  let retentionsSkipped = 0;

  for (const ar of receivables) {
    const oldArAmount = round2(ar.amount);
    const grossInvoice = ar.invoice
      ? round2(ar.invoice.total_amount || ar.invoice.base_amount || oldArAmount)
      : oldArAmount;

    const highlighted = getInvoiceHighlightedRetentions(ar.invoice);

    // 1. Atualiza AccountsReceivable.amount para o valor BRUTO da NFS-e (quando divergente)
    if (ar.invoice && Math.abs(oldArAmount - grossInvoice) > 0.009) {
      await db.accountsReceivable.update({
        where: { id: ar.id },
        data: { amount: grossInvoice },
      });
      arUpdatedToGross++;
    }

    // 2. Popula ReceivableRetention para cada parcela existente sem registro
    const pendingInstallments = ar.installments.filter((i) => !i.retention);
    if (pendingInstallments.length === 0) {
      retentionsSkipped += ar.installments.length;
      continue;
    }

    // Referência líquida antiga para calcular proporção em títulos parcelados
    const netReference =
      oldArAmount > 0 && Math.abs(oldArAmount - grossInvoice) > 0.009
        ? oldArAmount
        : round2(Math.max(0, grossInvoice - highlighted.total));

    let accIrrf = 0;
    let accPis = 0;
    let accCofins = 0;
    let accCsll = 0;
    let accInss = 0;
    let accIss = 0;
    let accOther = 0;

    for (let idx = 0; idx < ar.installments.length; idx++) {
      const inst = ar.installments[idx];
      if (inst.retention) {
        accIrrf = round2(accIrrf + inst.retention.irrf);
        accPis = round2(accPis + inst.retention.pis);
        accCofins = round2(accCofins + inst.retention.cofins);
        accCsll = round2(accCsll + inst.retention.csll);
        accInss = round2(accInss + inst.retention.inss);
        accIss = round2(accIss + inst.retention.iss);
        accOther = round2(accOther + inst.retention.other);
        retentionsSkipped++;
        continue;
      }

      const paidPlusDisc = round2(inst.amount_paid + (inst.discount || 0));
      const isLast = idx === ar.installments.length - 1;

      let irrf = 0;
      let pis = 0;
      let cofins = 0;
      let csll = 0;
      let inss = 0;
      let iss = 0;
      let other = 0;

      if (ar.invoice && highlighted.total > 0) {
        // Caso o tomador já tenha pago o valor bruto integral numa única parcela (sem reter nada)
        const paidFullGrossWithoutRetention =
          ar.installments.length === 1 &&
          Math.abs(paidPlusDisc - grossInvoice) <= 0.05;

        if (!paidFullGrossWithoutRetention) {
          if (isLast && ar.status === "paid") {
            // Fecha exatamente 100% das retenções destacadas da NFS-e na última parcela
            irrf = round2(Math.max(0, highlighted.irrf - accIrrf));
            pis = round2(Math.max(0, highlighted.pis - accPis));
            cofins = round2(Math.max(0, highlighted.cofins - accCofins));
            csll = round2(Math.max(0, highlighted.csll - accCsll));
            inss = round2(Math.max(0, highlighted.inss - accInss));
            iss = round2(Math.max(0, highlighted.iss - accIss));
            other = round2(Math.max(0, highlighted.other - accOther));
          } else {
            const ratio =
              netReference > 0
                ? Math.min(1, Math.max(0, paidPlusDisc / netReference))
                : 0;
            irrf = round2(highlighted.irrf * ratio);
            pis = round2(highlighted.pis * ratio);
            cofins = round2(highlighted.cofins * ratio);
            csll = round2(highlighted.csll * ratio);
            inss = round2(highlighted.inss * ratio);
            iss = round2(highlighted.iss * ratio);
            other = round2(highlighted.other * ratio);
          }
        }
      }

      const totalRet = round2(irrf + pis + cofins + csll + inss + iss + other);
      const grossSettled = round2(paidPlusDisc + totalRet);

      await db.receivableRetention.create({
        data: {
          payment_installment_id: inst.id,
          gross_settled: grossSettled,
          irrf,
          pis,
          cofins,
          csll,
          inss,
          iss,
          other,
          total_retentions: totalRet,
        },
      });

      accIrrf = round2(accIrrf + irrf);
      accPis = round2(accPis + pis);
      accCofins = round2(accCofins + cofins);
      accCsll = round2(accCsll + csll);
      accInss = round2(accInss + inss);
      accIss = round2(accIss + iss);
      accOther = round2(accOther + other);
      retentionsCreated++;
    }
  }

  console.log(
    JSON.stringify(
      {
        totalReceivables: receivables.length,
        arUpdatedToGross,
        retentionsCreated,
        retentionsSkipped,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("Backfill error:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
