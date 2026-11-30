import { NextResponse } from "next/server";
import db from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string; certId: string }> }
) {
  const { id, certId } = await context.params;
  try {
    const cert = await db.companyCertificate.findFirst({
      where: { id: certId, companyId: id },
    });
    if (!cert) {
      return NextResponse.json(
        { error: "Certificado não encontrado." },
        { status: 404 }
      );
    }

    await db.companyCertificate.delete({ where: { id: certId } });
    return NextResponse.json({ message: "Certificado removido com sucesso." });
  } catch (error) {
    console.error("DELETE /companies/[id]/certificates/[certId] error:", error);
    return NextResponse.json(
      { error: "Erro ao remover certificado." },
      { status: 500 }
    );
  }
}
