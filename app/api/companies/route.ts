import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";

// GET - listar todas as empresas (incluindo resumo do certificado A1 ativo)
export async function GET() {
  try {
    const companies = await db.company.findMany({
      include: {
        certificates: {
          where: { is_active: true },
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
          take: 1,
        },
      },
    });
    return NextResponse.json(companies);
  } catch (error) {
    console.error("Erro ao buscar empresas:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}

// POST - criar empresa
export async function POST(req: Request) {
  try {
    const data = await req.json();
    const userName = await getClerkUserName();
    const now = getBRTDate();

    const { certificates: _ignoredCerts, ...payload } = data;

    if (payload.constitution_date) {
      payload.constitution_date = new Date(payload.constitution_date);
    }

    const company = await db.company.create({
      data: {
        ...payload,
        last_rps_number:
          payload.last_rps_number !== undefined
            ? Number(payload.last_rps_number) || 0
            : 0,
        simples_regime:
          payload.simples_regime !== undefined && payload.simples_regime !== null
            ? Number(payload.simples_regime)
            : null,
        special_tax_regime:
          payload.special_tax_regime !== undefined &&
          payload.special_tax_regime !== null
            ? Number(payload.special_tax_regime)
            : null,
        created_at: now,
        updated_at: now,
        ...(userName ? { created_by: userName, updated_by: userName } : {}),
      },
    });

    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error("Erro ao criar empresa:", error);
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }
}
