import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import { emitInvoiceNfse } from "@/lib/fiscal/services/invoice-fiscal";

// GET: detalhes de uma invoice
export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const invoice = await db.invoice.findUnique({
      where: { id },
      include: {
        client: true,
        company: true,
        service_items: true,
        retentions: true,
        accounts_receivable: { include: { installments: true } },
        accounts_payable: { include: { installments: true } },
      },
    });

    if (!invoice) {
      return NextResponse.json(
        { error: "Nota fiscal não encontrada" },
        { status: 404 }
      );
    }

    const { nfse_xml, dps_xml: _dps, cancellation_xml: _cxml, ...rest } = invoice;
    return NextResponse.json({
      ...rest,
      has_nfse_xml: Boolean(nfse_xml),
    });
  } catch (error) {
    console.error("GET /invoice/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar nota fiscal" },
      { status: 500 }
    );
  }
}

// PUT: atualizar uma invoice
export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const round2 = (value: number): number =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

  try {
    const body = await req.json();
    const userName = await getClerkUserName();
    const now = getBRTDate();
    const sanitizeNumber = (value: unknown) => round2(Number(value) || 0);

    const existing = await db.invoice.findUnique({
      where: { id },
      select: {
        id: true,
        companyId: true,
        invoice_number: true,
        issue_date: true,
        total_amount: true,
        fiscal_status: true,
        status: true,
        accounts_payable: {
          include: { installments: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Nota fiscal não encontrada" },
        { status: 404 }
      );
    }

    // Para NFS-e já autorizada na prefeitura: permite edição GERENCIAL exclusiva da aba "Descrição"
    // (InvoiceServiceItem + sincronização de Contas a Pagar se não houver baixas),
    // exigindo que a soma dos service_value seja exatamente igual ao total_amount da NFS-e emitida.
    if (existing.fiscal_status === "authorized") {
      const rawItems = Array.isArray(body.service_items) ? body.service_items : [];
      if (rawItems.length === 0) {
        return NextResponse.json(
          {
            error:
              "Informe ao menos um profissional/serviço na aba Descrição para atualizar a nota fiscal.",
          },
          { status: 400 }
        );
      }

      const normalizedItems = rawItems.map(
        (item: Record<string, unknown>, index: number) => ({
          professional_id: String(item.professional_id || "").trim(),
          professional_name: item.professional_name
            ? String(item.professional_name).trim()
            : null,
          service_value: sanitizeNumber(item.service_value),
          description: String(item.description || ".").trim() || ".",
          sequence: index + 1,
        })
      );

      const invalidItem = normalizedItems.find(
        (it: { professional_id: string; service_value: number }) =>
          !it.professional_id || it.service_value <= 0
      );
      if (invalidItem) {
        return NextResponse.json(
          {
            error:
              "Todos os itens devem possuir um profissional válido e valor maior que zero.",
          },
          { status: 400 }
        );
      }

      const itemsTotal = round2(
        normalizedItems.reduce(
          (acc: number, it: { service_value: number }) => acc + it.service_value,
          0
        )
      );
      const expectedTotal = round2(existing.total_amount);

      if (Math.abs(itemsTotal - expectedTotal) > 0.009) {
        return NextResponse.json(
          {
            error: `A soma dos itens (R$ ${itemsTotal.toFixed(2).replace(".", ",")}) deve ser exatamente igual ao valor total da NFS-e emitida (R$ ${expectedTotal.toFixed(2).replace(".", ",")}).`,
          },
          { status: 400 }
        );
      }

      const hasPayablePayments = existing.accounts_payable.some(
        (p) =>
          (p.installments && p.installments.length > 0) ||
          p.status === "paid" ||
          p.status === "partially_paid"
      );

      if (hasPayablePayments) {
        return NextResponse.json(
          {
            error:
              "Não é possível alterar os profissionais/rateio desta nota pois já existem pagamentos baixados no Contas a Pagar.",
          },
          { status: 400 }
        );
      }

      // Buscar dados reais dos profissionais para calcular corretamente taxa administrativa e repasse
      const profIds = Array.from(
        new Set(
          normalizedItems.map(
            (it: { professional_id: string }) => it.professional_id
          )
        )
      ) as string[];
      const professionals = await db.professional.findMany({
        where: { id: { in: profIds }, companyId: existing.companyId },
        select: { id: true, name: true, admin_fee_percentage: true },
      });
      const profMap = new Map(professionals.map((p) => [p.id, p]));

      const updatedAuthorized = await db.$transaction(async (tx) => {
        await tx.invoiceServiceItem.deleteMany({
          where: { invoice_id: id },
        });

        await tx.invoiceServiceItem.createMany({
          data: normalizedItems.map(
            (it: {
              professional_id: string;
              professional_name: string | null;
              service_value: number;
              description: string;
              sequence: number;
            }) => ({
              invoice_id: id,
              professional_id: it.professional_id,
              professional_name:
                profMap.get(it.professional_id)?.name || it.professional_name,
              service_value: it.service_value,
              description: it.description,
              sequence: it.sequence,
            })
          ),
        });

        // Recriar Contas a Pagar com os novos profissionais/valores
        await tx.accountsPayable.deleteMany({
          where: { invoice_id: id },
        });

        for (const it of normalizedItems) {
          const prof = profMap.get(it.professional_id);
          const adminFeePct = round2(prof?.admin_fee_percentage ?? 0);
          const gross = round2(it.service_value);
          const adminFeeAmt = round2((gross * adminFeePct) / 100);
          const net = round2(gross - adminFeeAmt);

          await tx.accountsPayable.create({
            data: {
              companyId: existing.companyId,
              invoice_id: id,
              professional_id: it.professional_id,
              document: existing.invoice_number,
              description: it.description || `NFS-e ${existing.invoice_number}`,
              gross_amount: gross,
              admin_fee_percentage: adminFeePct,
              admin_fee_amount: adminFeeAmt,
              amount: net,
              due_date: existing.issue_date,
              status: "pending",
            },
          });
        }

        return tx.invoice.update({
          where: { id },
          data: {
            updated_at: now,
            ...(userName ? { updated_by: userName } : {}),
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
      });

      const { nfse_xml, dps_xml: _dps, ...safeAuthorized } = updatedAuthorized;
      return NextResponse.json({
        ...safeAuthorized,
        has_nfse_xml: Boolean(nfse_xml),
      });
    }

    const isDraftOrRejected =
      existing.fiscal_status === "draft" ||
      existing.fiscal_status === "rejected";

    const invoice = await db.invoice.update({
      where: { id },
      data: {
        invoice_number: body.invoice_number,
        issue_date: body.issue_date ? new Date(body.issue_date) : undefined,
        competence_date: body.competence_date
          ? new Date(body.competence_date)
          : body.issue_date
            ? new Date(body.issue_date)
            : undefined,
        tax_retained: body.tax_retained,
        operation_nature: body.operation_nature,
        service_code: body.service_code,
        service_location: body.service_location,
        service_municipality_code: body.service_municipality_code || null,
        service_municipality_name: body.service_municipality_name || null,
        is_substitute: body.is_substitute,
        substitute_number: body.substitute_number,
        from_rps: body.from_rps,
        total_amount: sanitizeNumber(body.total_amount),
        rps_number: body.rps_number,
        rps_date: body.rps_date ? new Date(body.rps_date) : null,
        tax_rate: sanitizeNumber(body.tax_rate),
        observations:
          body.observations !== undefined
            ? body.observations
              ? String(body.observations).slice(0, 730)
              : null
            : undefined,
        complementary_info:
          body.complementary_info !== undefined
            ? body.complementary_info
              ? String(body.complementary_info).slice(0, 1200)
              : null
            : undefined,
        locked: body.locked,
        base_amount: sanitizeNumber(body.base_amount),
        iss_amount: sanitizeNumber(body.iss_amount),
        total_retentions: sanitizeNumber(body.total_retentions),
        updated_at: now,
        ...(userName ? { updated_by: userName } : {}),

        client: body.client_id ? { connect: { id: body.client_id } } : undefined,
        company: body.companyId
          ? { connect: { id: body.companyId } }
          : undefined,

        service_items: body.service_items
          ? {
              deleteMany: {},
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
              upsert: {
                create: {
                  inss_percentage: sanitizeNumber(
                    body.retentions.inss_percentage
                  ),
                  irpj_percentage: sanitizeNumber(
                    body.retentions.irpj_percentage
                  ),
                  csll_percentage: sanitizeNumber(
                    body.retentions.csll_percentage
                  ),
                  cofins_percentage: sanitizeNumber(
                    body.retentions.cofins_percentage
                  ),
                  pis_pasep_percentage: sanitizeNumber(
                    body.retentions.pis_pasep_percentage
                  ),
                  other_retentions_percentage: sanitizeNumber(
                    body.retentions.other_retentions_percentage
                  ),
                  inss: sanitizeNumber(body.retentions.inss),
                  irpj: sanitizeNumber(body.retentions.irpj),
                  csll: sanitizeNumber(body.retentions.csll),
                  cofins: sanitizeNumber(body.retentions.cofins),
                  pis_pasep: sanitizeNumber(body.retentions.pis_pasep),
                  other_retentions: sanitizeNumber(
                    body.retentions.other_retentions
                  ),
                },
                update: {
                  inss_percentage: sanitizeNumber(
                    body.retentions.inss_percentage
                  ),
                  irpj_percentage: sanitizeNumber(
                    body.retentions.irpj_percentage
                  ),
                  csll_percentage: sanitizeNumber(
                    body.retentions.csll_percentage
                  ),
                  cofins_percentage: sanitizeNumber(
                    body.retentions.cofins_percentage
                  ),
                  pis_pasep_percentage: sanitizeNumber(
                    body.retentions.pis_pasep_percentage
                  ),
                  other_retentions_percentage: sanitizeNumber(
                    body.retentions.other_retentions_percentage
                  ),
                  inss: sanitizeNumber(body.retentions.inss),
                  irpj: sanitizeNumber(body.retentions.irpj),
                  csll: sanitizeNumber(body.retentions.csll),
                  cofins: sanitizeNumber(body.retentions.cofins),
                  pis_pasep: sanitizeNumber(body.retentions.pis_pasep),
                  other_retentions: sanitizeNumber(
                    body.retentions.other_retentions
                  ),
                },
              },
            }
          : undefined,

        // Para rascunho/rejeitada NAO cria AR/AP ainda (so apos autorizacao na prefeitura).
        // Para notas legadas (fiscal_status === null), mantem o comportamento anterior.
        accounts_receivable:
          !isDraftOrRejected && body.accounts_receivable
            ? {
                upsert: {
                  create: {
                    description: body.accounts_receivable.description,
                    amount: sanitizeNumber(body.accounts_receivable.amount),
                    due_date: new Date(body.accounts_receivable.due_date),
                    status: body.accounts_receivable.status,
                    document: body.invoice_number,
                    client: {
                      connect: { id: body.accounts_receivable.client_id },
                    },
                    company: { connect: { id: body.companyId } },
                  },
                  update: {
                    description: body.accounts_receivable.description,
                    amount: sanitizeNumber(body.accounts_receivable.amount),
                    due_date: new Date(body.accounts_receivable.due_date),
                    status: body.accounts_receivable.status,
                    document: body.invoice_number,
                    client: {
                      connect: { id: body.accounts_receivable.client_id },
                    },
                    company: { connect: { id: body.companyId } },
                  },
                },
              }
            : undefined,

        accounts_payable:
          !isDraftOrRejected && body.accounts_payable
            ? {
                deleteMany: {},
                create: body.accounts_payable.map(
                  (item: Record<string, unknown>) => ({
                    professional: item.professional_id
                      ? { connect: { id: String(item.professional_id) } }
                      : undefined,
                    company: { connect: { id: body.companyId } },
                    document: item.document ? String(item.document) : null,
                    description: String(item.description || ""),
                    gross_amount: sanitizeNumber(item.gross_amount),
                    admin_fee_percentage: sanitizeNumber(
                      item.admin_fee_percentage
                    ),
                    admin_fee_amount: sanitizeNumber(item.admin_fee_amount),
                    amount: sanitizeNumber(item.amount),
                    due_date: new Date(String(item.due_date)),
                    status: (item.status as "pending") || "pending",
                  })
                ),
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

    // Se o usuario clicou em "Salvar e Emitir" em um rascunho/rejeitada
    if (isDraftOrRejected && body.emit_nfse === true) {
      try {
        const fiscalResult = await emitInvoiceNfse(id, userName);
        const refreshed = await db.invoice.findUnique({
          where: { id },
          include: {
            client: true,
            company: true,
            service_items: true,
            retentions: true,
            accounts_receivable: true,
            accounts_payable: true,
          },
        });
        const { nfse_xml, dps_xml: _dps, ...safe } = refreshed ?? invoice;
        return NextResponse.json({
          ...safe,
          has_nfse_xml: Boolean(nfse_xml),
          fiscal_result: fiscalResult,
        });
      } catch (emitErr: unknown) {
        const errMsg =
          emitErr instanceof Error
            ? emitErr.message
            : "Erro ao transmitir NFS-e à prefeitura.";
        const rejected = await db.invoice.update({
          where: { id },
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
        const { nfse_xml: _xml, dps_xml: _dps, ...safe } = rejected;
        return NextResponse.json({
          ...safe,
          has_nfse_xml: false,
          fiscal_result: {
            success: false,
            fiscalStatus: "rejected",
            invoiceId: id,
            rejectionCode: "TRANSMISSION_ERROR",
            rejectionMessage: errMsg,
          },
        });
      }
    }

    const { nfse_xml, dps_xml: _dps, ...safe } = invoice;
    return NextResponse.json({ ...safe, has_nfse_xml: Boolean(nfse_xml) });
  } catch (error) {
    console.error("PUT /invoice/[id] error:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar invoice" },
      { status: 500 }
    );
  }
}

// DELETE: permitido APENAS para notas em RASCUNHO ou REJEITADAS.
// Notas enviadas/autorizadas so podem ser canceladas.
export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  try {
    await db.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: {
          accounts_receivable: { include: { installments: true } },
          accounts_payable: { include: { installments: true } },
        },
      });

      if (!invoice) {
        throw new Error("Nota fiscal não encontrada");
      }

      // Regra de negócio: somente rascunho ou rejeitada pode ser excluída
      if (
        invoice.fiscal_status !== "draft" &&
        invoice.fiscal_status !== "rejected"
      ) {
        throw new Error(
          "Apenas notas em rascunho ou rejeitadas podem ser excluídas. Para notas enviadas/emitidas, utilize o cancelamento."
        );
      }

      if (invoice.accounts_receivable) {
        await tx.paymentInstallment.deleteMany({
          where: { accounts_receivable_id: invoice.accounts_receivable.id },
        });
        await tx.accountsReceivable.delete({
          where: { id: invoice.accounts_receivable.id },
        });
      }

      const payableIds = invoice.accounts_payable.map((p) => p.id);
      if (payableIds.length > 0) {
        await tx.paymentPayableInstallment.deleteMany({
          where: { accounts_payable_id: { in: payableIds } },
        });
        await tx.accountsPayable.deleteMany({
          where: { id: { in: payableIds } },
        });
      }

      await tx.invoiceServiceItem.deleteMany({
        where: { invoice_id: id },
      });

      await tx.retentions.deleteMany({
        where: { invoice_id: id },
      });

      await tx.invoice.delete({
        where: { id },
      });
    });

    return NextResponse.json({
      message: "Rascunho de nota fiscal excluído com sucesso",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao deletar nota fiscal";
    console.error("DELETE /invoice/[id] error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
