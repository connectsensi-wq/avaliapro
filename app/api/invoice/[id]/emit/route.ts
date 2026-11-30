import { NextResponse } from "next/server";
import { getClerkUserName } from "@/lib/get-user-name";
import { emitInvoiceNfse } from "@/lib/fiscal/services/invoice-fiscal";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const userName = await getClerkUserName();
    const result = await emitInvoiceNfse(id, userName);
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro ao emitir/reenviar NFS-e.";
    console.error("POST /api/invoice/[id]/emit error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
