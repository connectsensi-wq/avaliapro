import db from "@/lib/db";
import { toBRLDecimal } from "@/lib/utils";

/**
 * Cria mensagens curtas para cada profissional vinculado a uma NFS-e emitida/autorizada.
 * Nunca lança erro para não interromper o fluxo principal de emissão/importação.
 */
export async function notifyProfessionalsOnInvoiceEmitted(params: {
  companyId: string;
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  items: Array<{
    professional_id: string;
    service_value: number;
  }>;
}) {
  try {
    if (!params.items || params.items.length === 0) return;

    // Agrupa por profissional (caso haja mais de 1 item do mesmo profissional na nota)
    const totalsByProfessional = new Map<string, number>();
    for (const item of params.items) {
      if (!item.professional_id) continue;
      totalsByProfessional.set(
        item.professional_id,
        (totalsByProfessional.get(item.professional_id) || 0) +
          Number(item.service_value || 0)
      );
    }

    const records = Array.from(totalsByProfessional.entries()).map(
      ([professional_id, value]) => ({
        professional_id,
        companyId: params.companyId,
        invoice_id: params.invoiceId,
        type: "INVOICE_EMITTED",
        title: `NFS-e #${params.invoiceNumber} emitida`,
        message: `NFS-e #${params.invoiceNumber} emitida para ${params.clientName}. Sua produção nesta nota: R$ ${toBRLDecimal(value.toFixed(2))}.`,
      })
    );

    if (records.length > 0) {
      await db.professionalNotification.createMany({ data: records });
    }
  } catch (err) {
    console.error("Erro ao criar notificação de emissão para profissionais:", err);
  }
}

/**
 * Cria mensagem curta para o profissional quando uma baixa no Contas a Pagar é registrada.
 * Nunca lança erro para não interromper o fluxo principal de baixa financeira.
 */
export async function notifyProfessionalOnPayablePaid(params: {
  companyId: string;
  professionalId?: string | null;
  invoiceId?: string | null;
  document?: string | null;
  clientName?: string | null;
  amountPaid: number;
  paymentDate: Date | string;
}) {
  try {
    if (!params.professionalId) return;

    const doc = params.document || "—";
    const dateObj =
      params.paymentDate instanceof Date
        ? params.paymentDate
        : new Date(params.paymentDate);
    const dateLabel = isNaN(dateObj.getTime())
      ? ""
      : dateObj.toLocaleDateString("pt-BR", { timeZone: "UTC" });

    const clientPart = params.clientName ? ` (${params.clientName})` : "";
    const datePart = dateLabel ? ` em ${dateLabel}` : "";

    await db.professionalNotification.create({
      data: {
        professional_id: params.professionalId,
        companyId: params.companyId,
        invoice_id: params.invoiceId || null,
        type: "PAYABLE_PAID",
        title: `Repasse realizado — NFS-e #${doc}`,
        message: `Repasse de R$ ${toBRLDecimal(Number(params.amountPaid || 0).toFixed(2))} referente à NFS-e #${doc}${clientPart} foi baixado${datePart}.`,
      },
    });
  } catch (err) {
    console.error("Erro ao criar notificação de repasse para profissional:", err);
  }
}

/**
 * Cria mensagens curtas em lote (1 único INSERT) quando múltiplas contas a pagar são baixadas.
 * Nunca lança erro para não interromper o fluxo principal de baixa financeira.
 */
export async function notifyProfessionalsOnPayablesPaidBatch(
  items: Array<{
    companyId: string;
    professionalId?: string | null;
    invoiceId?: string | null;
    document?: string | null;
    clientName?: string | null;
    amountPaid: number;
    paymentDate: Date | string;
  }>
) {
  try {
    if (!items || items.length === 0) return;

    const records = items
      .filter((item) => Boolean(item.professionalId))
      .map((item) => {
        const doc = item.document || "—";
        const dateObj =
          item.paymentDate instanceof Date
            ? item.paymentDate
            : new Date(item.paymentDate);
        const dateLabel = isNaN(dateObj.getTime())
          ? ""
          : dateObj.toLocaleDateString("pt-BR", { timeZone: "UTC" });

        const clientPart = item.clientName ? ` (${item.clientName})` : "";
        const datePart = dateLabel ? ` em ${dateLabel}` : "";

        return {
          professional_id: item.professionalId!,
          companyId: item.companyId,
          invoice_id: item.invoiceId || null,
          type: "PAYABLE_PAID",
          title: `Repasse realizado — NFS-e #${doc}`,
          message: `Repasse de R$ ${toBRLDecimal(Number(item.amountPaid || 0).toFixed(2))} referente à NFS-e #${doc}${clientPart} foi baixado${datePart}.`,
        };
      });

    if (records.length > 0) {
      await db.professionalNotification.createMany({ data: records });
    }
  } catch (err) {
    console.error("Erro ao criar notificações de repasse em lote:", err);
  }
}
