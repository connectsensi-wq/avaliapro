import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { emitInvoiceNfse } from "@/lib/fiscal/services/invoice-fiscal";

// GET: listar todas as invoices
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório" },
        { status: 400 }
      );
    }

    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const showAll = searchParams.get("all") === "true";

    const whereClause: any = { companyId };

    if (!showAll) {
      const now = new Date();
      const defaultStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 4, 1, 0, 0, 0, 0)
      );
      const defaultEnd = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          23,
          59,
          59,
          999
        )
      );

      const issueDateFilter: { gte?: Date; lte?: Date } = {};
      if (!startDateParam && !endDateParam) {
        issueDateFilter.gte = defaultStart;
        issueDateFilter.lte = defaultEnd;
      } else {
        if (startDateParam) {
          issueDateFilter.gte = new Date(startDateParam + "T00:00:00.000Z");
        }
        if (endDateParam) {
          issueDateFilter.lte = new Date(endDateParam + "T23:59:59.999Z");
        }
      }
      whereClause.issue_date = issueDateFilter;
    }

    const [invoices, xmlIds] = await Promise.all([
      db.invoice.findMany({
        where: whereClause,
        orderBy: { issue_date: "desc" },
        select: {
          id: true,
          companyId: true,
          client_id: true,
          invoice_number: true,
          issue_date: true,
          competence_date: true,
          tax_retained: true,
          operation_nature: true,
          service_code: true,
          service_description: true,
          service_location: true,
          service_municipality_code: true,
          service_municipality_name: true,
          is_substitute: true,
          substitute_number: true,
          from_rps: true,
          rps_number: true,
          rps_date: true,
          base_amount: true,
          tax_rate: true,
          iss_amount: true,
          total_amount: true,
          total_retentions: true,
          observations: true,
          complementary_info: true,
          status: true,
          locked: true,

          // Campos fiscais (ZERO tráfego de nfse_xml na listagem)
          fiscal_status: true,
          fiscal_provider: true,
          fiscal_environment: true,
          access_key: true,
          nfse_number: true,
          verification_code: true,
          rps_series: true,
          rejection_code: true,
          rejection_message: true,
          cancellation_code: true,
          cancellation_reason: true,
          emitted_at: true,
          cancelled_at: true,

          client: {
            select: {
              id: true,
              name: true,
              document: true,
              document_type: true,
            },
          },
          service_items: {
            select: {
              id: true,
              professional_id: true,
              professional_name: true,
              service_value: true,
              description: true,
            },
          },
          retentions: {
            select: {
              id: true,
              inss_percentage: true,
              inss: true,
              irpj_percentage: true,
              irpj: true,
              csll_percentage: true,
              csll: true,
              cofins_percentage: true,
              cofins: true,
              pis_pasep_percentage: true,
              pis_pasep: true,
              other_retentions_percentage: true,
              other_retentions: true,
            },
          },
          accounts_receivable: {
            select: {
              id: true,
              amount: true,
              status: true,
              installments: {
                select: {
                  id: true,
                  amount_paid: true,
                  discount: true,
                  retention: {
                    select: {
                      gross_settled: true,
                      irrf: true,
                      pis: true,
                      cofins: true,
                      csll: true,
                      inss: true,
                      iss: true,
                      other: true,
                      total_retentions: true,
                    },
                  },
                },
              },
            },
          },
          accounts_payable: {
            select: {
              id: true,
              status: true,
              installments: {
                select: {
                  id: true,
                  amount_paid: true,
                },
              },
            },
          },
        },
      }),
      db.invoice.findMany({
        where: { ...whereClause, nfse_xml: { not: null } },
        select: { id: true },
      }),
    ]);

    const xmlIdSet = new Set(xmlIds.map((x) => x.id));
    const sanitized = invoices.map((inv) => ({
      ...inv,
      has_nfse_xml: xmlIdSet.has(inv.id),
    }));

    return NextResponse.json(sanitized);
  } catch (error) {
    console.error("GET /invoices error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar invoices" },
      { status: 500 }
    );
  }
}

// POST: criar uma nova invoice (como rascunho e, se emit_nfse !== false, emitir na prefeitura)
export async function POST(req: Request) {
  const round2 = (value: number): number =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

  try {
    const body = await req.json();
    const sanitizeNumber = (value: unknown) => round2(Number(value) || 0);

    if (!body.companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório" },
        { status: 400 }
      );
    }

    if (!body.client_id) {
      return NextResponse.json(
        { error: "Tomador (client_id) é obrigatório" },
        { status: 400 }
      );
    }

    const emitNow = body.emit_nfse !== false;
    const userName = await getClerkUserName();
    const now = getBRTDate();

    const invoiceNumber =
      body.invoice_number && String(body.invoice_number).trim()
        ? String(body.invoice_number).trim()
        : `RASC-${Date.now().toString().slice(-6)}`;

    // Sempre salva primeiro como RASCUNHO sem gerar AR/AP.
    // AR e AP so sao criados apos autorizacao da prefeitura dentro de emitInvoiceNfse().
    const created = await db.invoice.create({
      data: {
        companyId: body.companyId,
        client_id: body.client_id,
        invoice_number: invoiceNumber,
        issue_date: new Date(body.issue_date),
        competence_date: body.competence_date
          ? new Date(body.competence_date)
          : new Date(body.issue_date),
        tax_retained: Boolean(body.tax_retained),
        operation_nature: body.operation_nature,
        service_code: String(body.service_code),
        service_description: body.service_description || null,
        service_location: body.service_location,
        service_municipality_code: body.service_municipality_code || null,
        service_municipality_name: body.service_municipality_name || null,
        is_substitute: body.is_substitute || "nao",
        substitute_number: body.substitute_number || null,
        from_rps: body.from_rps || "nao",
        rps_number: body.rps_number || null,
        rps_date: body.rps_date ? new Date(body.rps_date) : null,
        base_amount: sanitizeNumber(body.base_amount),
        tax_rate: sanitizeNumber(body.tax_rate),
        iss_amount: sanitizeNumber(body.iss_amount),
        total_amount: sanitizeNumber(body.total_amount),
        total_retentions: sanitizeNumber(body.total_retentions),
        observations: body.observations ? String(body.observations).slice(0, 730) : null,
        complementary_info: body.complementary_info ? String(body.complementary_info).slice(0, 1200) : null,
        status: "regular",
        locked: false,
        fiscal_status: "draft",
        created_at: now,
        updated_at: now,
        ...(userName ? { created_by: userName, updated_by: userName } : {}),

        service_items: body.service_items
          ? {
              create: body.service_items.map(
                (item: Record<string, unknown>, index: number) => ({
                  professional_id: String(item.professional_id),
                  professional_name: item.professional_name
                    ? String(item.professional_name)
                    : null,
                  service_value: sanitizeNumber(item.service_value),
                  description: String(item.description || "."),
                  sequence: index + 1,
                })
              ),
            }
          : undefined,

        retentions: body.retentions
          ? {
              create: {
                inss_percentage: sanitizeNumber(body.retentions.inss_percentage),
                inss: sanitizeNumber(body.retentions.inss),
                irpj_percentage: sanitizeNumber(body.retentions.irpj_percentage),
                irpj: sanitizeNumber(body.retentions.irpj),
                csll_percentage: sanitizeNumber(body.retentions.csll_percentage),
                csll: sanitizeNumber(body.retentions.csll),
                cofins_percentage: sanitizeNumber(
                  body.retentions.cofins_percentage
                ),
                cofins: sanitizeNumber(body.retentions.cofins),
                pis_pasep_percentage: sanitizeNumber(
                  body.retentions.pis_pasep_percentage
                ),
                pis_pasep: sanitizeNumber(body.retentions.pis_pasep),
                other_retentions_percentage: sanitizeNumber(
                  body.retentions.other_retentions_percentage
                ),
                other_retentions: sanitizeNumber(
                  body.retentions.other_retentions
                ),
              },
            }
          : undefined,
      },
      include: {
        client: true,
        company: true,
        service_items: true,
        retentions: true,
        accounts_receivable: true,
        accounts_payable: true,
      },
    });

    if (!emitNow) {
      return NextResponse.json(
        {
          ...created,
          has_nfse_xml: false,
          fiscal_result: {
            success: true,
            fiscalStatus: "draft",
            message: "Rascunho salvo sem envio à prefeitura (AR/AP não gerados).",
          },
        },
        { status: 201 }
      );
    }

    // Emitir imediatamente na prefeitura
    try {
      const fiscalResult = await emitInvoiceNfse(created.id, userName);
      const refreshed = await db.invoice.findUnique({
        where: { id: created.id },
        include: {
          client: true,
          company: true,
          service_items: true,
          retentions: true,
          accounts_receivable: true,
          accounts_payable: true,
        },
      });

      const { nfse_xml, dps_xml: _dps, ...safeInvoice } = refreshed ?? created;

      return NextResponse.json(
        {
          ...safeInvoice,
          has_nfse_xml: Boolean(nfse_xml),
          fiscal_result: fiscalResult,
        },
        { status: 201 }
      );
    } catch (emitError: unknown) {
      const errMsg =
        emitError instanceof Error
          ? emitError.message
          : "Erro ao transmitir NFS-e à prefeitura.";

      // Marca como rejeitada para permitir edicao, reenvio ou exclusao
      const rejected = await db.invoice.update({
        where: { id: created.id },
        data: {
          fiscal_status: "rejected",
          rejection_code: "TRANSMISSION_ERROR",
          rejection_message: errMsg,
          updated_at: getBRTDate(),
        },
        include: {
          client: true,
          company: true,
          service_items: true,
          retentions: true,
          accounts_receivable: true,
          accounts_payable: true,
        },
      });

      const { nfse_xml: _xml, dps_xml: _dps, ...safeRejected } = rejected;

      return NextResponse.json(
        {
          ...safeRejected,
          has_nfse_xml: false,
          fiscal_result: {
            success: false,
            fiscalStatus: "rejected",
            invoiceId: created.id,
            rejectionCode: "TRANSMISSION_ERROR",
            rejectionMessage: errMsg,
          },
        },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("POST /invoices error:", error);
    return NextResponse.json(
      { error: "Erro ao criar invoice" },
      { status: 500 }
    );
  }
}
