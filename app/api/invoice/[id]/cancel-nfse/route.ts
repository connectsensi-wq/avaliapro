import { NextResponse } from "next/server";
import { getClerkUserName } from "@/lib/get-user-name";
import { cancelInvoiceNfse } from "@/lib/fiscal/services/invoice-fiscal";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await req.json().catch(() => ({}));
    const reasonCode = String(body.reasonCode || "1");
    const reasonText = String(body.reasonText || "").trim();

    if (reasonText.length < 5) {
      return NextResponse.json(
        { error: "Informe uma justificativa de cancelamento (mínimo 5 caracteres)." },
        { status: 400 }
      );
    }

    const userName = await getClerkUserName();
    const result = await cancelInvoiceNfse(id, {
      reasonCode,
      reasonText,
      userName,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro ao cancelar NFS-e.";
    console.error("POST /api/invoice/[id]/cancel-nfse error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
