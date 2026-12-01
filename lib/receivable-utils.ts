import { round2 } from "@/lib/utils";

export interface RetentionBreakdown {
  irrf: number;
  pis: number;
  cofins: number;
  csll: number;
  inss: number;
  iss: number;
  other: number;
  total: number;
}

export interface InvoiceRetentionSource {
  total_amount?: number | null;
  base_amount?: number | null;
  tax_retained?: boolean | null;
  iss_amount?: number | null;
  retentions?: {
    inss?: number | null;
    irpj?: number | null;
    csll?: number | null;
    cofins?: number | null;
    pis_pasep?: number | null;
    other_retentions?: number | null;
  } | null;
}

export interface InstallmentRetentionLike {
  gross_settled: number;
  irrf: number;
  pis: number;
  cofins: number;
  csll: number;
  inss: number;
  iss: number;
  other: number;
  total_retentions: number;
}

export interface InstallmentLike {
  amount_paid: number;
  discount?: number | null;
  retention?: InstallmentRetentionLike | null;
}

export interface ReceivableLike {
  amount: number;
  status?: string;
  invoice?: InvoiceRetentionSource | null;
  installments?: InstallmentLike[] | null;
}

export function emptyRetentionBreakdown(): RetentionBreakdown {
  return {
    irrf: 0,
    pis: 0,
    cofins: 0,
    csll: 0,
    inss: 0,
    iss: 0,
    other: 0,
    total: 0,
  };
}

/**
 * Extrai as retenções destacadas na NFS-e (tabela Retentions + ISS se tax_retained=true),
 * evitando duplicar other_retentions quando ele representar o somatório CSRF (PIS+COFINS+CSLL).
 */
export function getInvoiceHighlightedRetentions(
  invoice?: InvoiceRetentionSource | null
): RetentionBreakdown {
  if (!invoice) return emptyRetentionBreakdown();

  const ret = invoice.retentions;
  const irrf = round2(Number(ret?.irpj ?? 0));
  const pis = round2(Number(ret?.pis_pasep ?? 0));
  const cofins = round2(Number(ret?.cofins ?? 0));
  const csll = round2(Number(ret?.csll ?? 0));
  const inss = round2(Number(ret?.inss ?? 0));
  const iss = invoice.tax_retained ? round2(Number(invoice.iss_amount ?? 0)) : 0;

  const rawOther = round2(Number(ret?.other_retentions ?? 0));
  const csrfSum = round2(pis + cofins + csll);
  const other =
    rawOther > 0 && Math.abs(rawOther - csrfSum) > 0.05 ? rawOther : 0;

  const total = round2(irrf + pis + cofins + csll + inss + iss + other);

  return { irrf, pis, cofins, csll, inss, iss, other, total };
}

export function getInstallmentTotalRetentions(inst: InstallmentLike): number {
  if (!inst.retention) return 0;
  return round2(
    Number(inst.retention.total_retentions ??
      inst.retention.irrf +
        inst.retention.pis +
        inst.retention.cofins +
        inst.retention.csll +
        inst.retention.inss +
        inst.retention.iss +
        inst.retention.other)
  );
}

/**
 * Retorna o valor bruto quitado por uma parcela:
 * gross_settled = amount_paid + total_retentions + discount.
 */
export function getInstallmentGrossSettled(inst: InstallmentLike): number {
  if (inst.retention && Number(inst.retention.gross_settled) > 0) {
    return round2(Number(inst.retention.gross_settled));
  }
  const ret = getInstallmentTotalRetentions(inst);
  return round2(Number(inst.amount_paid || 0) + Number(inst.discount || 0) + ret);
}

export interface ReceivableSummary {
  grossTotal: number;
  highlightedRetentions: RetentionBreakdown;
  expectedNet: number;
  totalPaidBank: number;
  totalDiscount: number;
  effectiveRetentions: RetentionBreakdown;
  totalGrossSettled: number;
  remainingGross: number;
  remainingSuggestedRetentions: RetentionBreakdown;
  hasRetentionDivergence: boolean;
  retentionDiff: number; // effective.total - highlighted.total
}

export function getReceivableSummary(ar: ReceivableLike): ReceivableSummary {
  const grossTotal = round2(Number(ar.amount || 0));
  const highlightedRetentions = getInvoiceHighlightedRetentions(ar.invoice);
  const expectedNet = round2(Math.max(0, grossTotal - highlightedRetentions.total));

  const installments = ar.installments || [];
  let totalPaidBank = 0;
  let totalDiscount = 0;
  let totalGrossSettled = 0;

  const eff: RetentionBreakdown = emptyRetentionBreakdown();

  for (const inst of installments) {
    totalPaidBank = round2(totalPaidBank + Number(inst.amount_paid || 0));
    totalDiscount = round2(totalDiscount + Number(inst.discount || 0));
    totalGrossSettled = round2(totalGrossSettled + getInstallmentGrossSettled(inst));

    if (inst.retention) {
      eff.irrf = round2(eff.irrf + Number(inst.retention.irrf || 0));
      eff.pis = round2(eff.pis + Number(inst.retention.pis || 0));
      eff.cofins = round2(eff.cofins + Number(inst.retention.cofins || 0));
      eff.csll = round2(eff.csll + Number(inst.retention.csll || 0));
      eff.inss = round2(eff.inss + Number(inst.retention.inss || 0));
      eff.iss = round2(eff.iss + Number(inst.retention.iss || 0));
      eff.other = round2(eff.other + Number(inst.retention.other || 0));
    }
  }
  eff.total = round2(
    eff.irrf + eff.pis + eff.cofins + eff.csll + eff.inss + eff.iss + eff.other
  );

  const remainingGross = round2(Math.max(0, grossTotal - totalGrossSettled));

  // Sugestão de retenção ainda não praticada (saldo restante de cada tributo destacado)
  const remRet: RetentionBreakdown = {
    irrf: round2(Math.max(0, highlightedRetentions.irrf - eff.irrf)),
    pis: round2(Math.max(0, highlightedRetentions.pis - eff.pis)),
    cofins: round2(Math.max(0, highlightedRetentions.cofins - eff.cofins)),
    csll: round2(Math.max(0, highlightedRetentions.csll - eff.csll)),
    inss: round2(Math.max(0, highlightedRetentions.inss - eff.inss)),
    iss: round2(Math.max(0, highlightedRetentions.iss - eff.iss)),
    other: round2(Math.max(0, highlightedRetentions.other - eff.other)),
    total: 0,
  };
  remRet.total = round2(
    remRet.irrf +
      remRet.pis +
      remRet.cofins +
      remRet.csll +
      remRet.inss +
      remRet.iss +
      remRet.other
  );

  const isFullySettled = remainingGross <= 0.01 && installments.length > 0;
  const retentionDiff = round2(eff.total - highlightedRetentions.total);

  const anyTaxExceeded =
    eff.irrf > highlightedRetentions.irrf + 0.01 ||
    eff.pis > highlightedRetentions.pis + 0.01 ||
    eff.cofins > highlightedRetentions.cofins + 0.01 ||
    eff.csll > highlightedRetentions.csll + 0.01 ||
    eff.inss > highlightedRetentions.inss + 0.01 ||
    eff.iss > highlightedRetentions.iss + 0.01 ||
    eff.other > highlightedRetentions.other + 0.01;

  const anyTaxDifferentWhenPaid =
    isFullySettled &&
    (Math.abs(eff.irrf - highlightedRetentions.irrf) > 0.01 ||
      Math.abs(eff.pis - highlightedRetentions.pis) > 0.01 ||
      Math.abs(eff.cofins - highlightedRetentions.cofins) > 0.01 ||
      Math.abs(eff.csll - highlightedRetentions.csll) > 0.01 ||
      Math.abs(eff.inss - highlightedRetentions.inss) > 0.01 ||
      Math.abs(eff.iss - highlightedRetentions.iss) > 0.01 ||
      Math.abs(eff.other - highlightedRetentions.other) > 0.01);

  const hasRetentionDivergence =
    Boolean(ar.invoice) && (anyTaxExceeded || anyTaxDifferentWhenPaid);

  return {
    grossTotal,
    highlightedRetentions,
    expectedNet,
    totalPaidBank,
    totalDiscount,
    effectiveRetentions: eff,
    totalGrossSettled,
    remainingGross,
    remainingSuggestedRetentions: remRet,
    hasRetentionDivergence,
    retentionDiff,
  };
}
