import { NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const invoice = await db.invoice.findUnique({
      where: { id },
      select: { id: true, nfse_number: true, invoice_number: true, nfse_xml: true },
    });

    if (!invoice || !invoice.nfse_xml) {
      return NextResponse.json(
        { error: "XML autorizado não encontrado para esta nota fiscal." },
        { status: 404 }
      );
    }

    const filename = `NFSe_${invoice.nfse_number || invoice.invoice_number || invoice.id}.xml`;
    return new NextResponse(invoice.nfse_xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/invoice/[id]/xml error:", error);
    return NextResponse.json(
      { error: "Erro ao baixar XML da NFS-e." },
      { status: 500 }
    );
  }
}
