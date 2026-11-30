import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName } from "@/lib/get-user-name";
import { saveCompanyCertificateA1 } from "@/lib/fiscal/certificates/vault";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const certs = await db.companyCertificate.findMany({
      where: { companyId: id },
      select: {
        id: true,
        companyId: true,
        label: true,
        subject_cn: true,
        cnpj_cert: true,
        serial_number: true,
        issuer: true,
        valid_from: true,
        valid_to: true,
        is_active: true,
        created_at: true,
      },
      orderBy: { created_at: "desc" },
    });
    return NextResponse.json(certs);
  } catch (error) {
    console.error("GET /companies/[id]/certificates error:", error);
    return NextResponse.json(
      { error: "Erro ao listar certificados" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const passphrase = formData.get("passphrase");
    const label = formData.get("label");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Arquivo .pfx/.p12 é obrigatório." },
        { status: 400 }
      );
    }

    if (typeof passphrase !== "string" || !passphrase.trim()) {
      return NextResponse.json(
        { error: "A senha do certificado é obrigatória." },
        { status: 400 }
      );
    }

    const pfxBuffer = Buffer.from(await file.arrayBuffer());
    const userName = await getClerkUserName();

    const created = await saveCompanyCertificateA1({
      companyId: id,
      pfxBuffer,
      passphrase: passphrase.trim(),
      label: typeof label === "string" ? label : undefined,
      createdBy: userName,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro ao salvar certificado A1.";
    console.error("POST /companies/[id]/certificates error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
