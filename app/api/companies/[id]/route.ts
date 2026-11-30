import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";

// Atualizar empresa (PUT)
export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    const body = await req.json();
    const userName = await getClerkUserName();
    const now = getBRTDate();

    const company = await db.company.update({
      where: { id },
      data: {
        code: body.code,
        document: body.document,
        document_type: body.document_type,
        name: body.name,
        fantasy_name: body.fantasy_name,
        address_type: body.address_type,
        street: body.street,
        number: body.number,
        complement: body.complement,
        neighborhood: body.neighborhood,
        city: body.city,
        cep: body.cep,
        state: body.state,
        ddd: body.ddd,
        phone: body.phone,
        email: body.email,
        municipal_registration: body.municipal_registration,
        municipality_code: body.municipality_code || null,
        fiscal_provider: body.fiscal_provider || "TINUS_OLINDA",
        fiscal_environment: body.fiscal_environment || "homologacao",
        simples_optant: Boolean(body.simples_optant),
        simples_regime:
          body.simples_regime !== undefined &&
          body.simples_regime !== null &&
          body.simples_regime !== ""
            ? Number(body.simples_regime)
            : null,
        special_tax_regime:
          body.special_tax_regime !== undefined &&
          body.special_tax_regime !== null &&
          body.special_tax_regime !== ""
            ? Number(body.special_tax_regime)
            : null,
        cnae: body.cnae || null,
        rps_series: body.rps_series || "1",
        last_rps_number:
          body.last_rps_number !== undefined
            ? Number(body.last_rps_number) || 0
            : undefined,
        enable_ibs_cbs:
          body.enable_ibs_cbs !== undefined ? Boolean(body.enable_ibs_cbs) : true,
        constitution_date: body.constitution_date
          ? new Date(body.constitution_date)
          : null,
        status: body.status,
        updated_at: now,
        ...(userName ? { updated_by: userName } : {}),
      },
    });

    return NextResponse.json(company, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    console.error("PUT /companies/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar empresa", details: message },
      { status: 500 }
    );
  }
}

// Deletar empresa (DELETE)
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    await db.company.delete({
      where: { id },
    });

    return NextResponse.json(
      { message: "Empresa deletada com sucesso" },
      { status: 200 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Erro desconhecido";
    console.error("DELETE /companies/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao deletar empresa", details: message },
      { status: 500 }
    );
  }
}
