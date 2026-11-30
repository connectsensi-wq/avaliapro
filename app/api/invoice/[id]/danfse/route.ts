import { NextResponse } from "next/server";
import { generateDanfsePdfForInvoice } from "@/lib/fiscal/danfse/generator";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const { pdfBuffer, filename } = await generateDanfsePdfForInvoice(id);
    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro ao gerar DANFSe.";
    console.error("GET /api/invoice/[id]/danfse error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
