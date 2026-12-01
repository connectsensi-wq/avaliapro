import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";
import {
  parseNfseImportXml,
  type ImportedNfseRecord,
} from "@/lib/fiscal/xml/import-nfse-parser";
import type { State } from "@/lib/generated/prisma";

const round2 = (value: number): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const onlyDigits = (val?: string | null): string => (val || "").replace(/\D/g, "");

const normalizeInvoiceNum = (val?: string | null): string => {
  const s = (val || "").trim();
  const stripped = s.replace(/^0+/, "");
  return stripped || s;
};

interface ImportFileInput {
  fileName: string;
  xml: string;
}

export interface ImportAllocationInput {
  professional_id: string;
  service_value: number;
  description?: string;
}

export interface ImportXmlItemResult {
  fileName: string;
  recordKey?: string;
  status: "ready" | "imported" | "duplicate" | "skipped" | "error";
  message: string;
  format?: "NACIONAL" | "ABRASF";
  nfseNumber?: string;
  accessKey?: string;
  issueDate?: string;
  tomadorDocument?: string;
  tomadorNome?: string;
  clientAction?: "existing" | "create";
  clientId?: string;
  serviceValue?: number;
  issValue?: number;
  issRetained?: boolean;
  totalRetentions?: number;
  receivableAmount?: number;
  payableGross?: number;
  adminFeePercentage?: number;
  adminFeeAmount?: number;
  payableNet?: number;
  defaultDescription?: string;
  invoiceId?: string;
}

async function lookupViaCep(cep?: string): Promise<{
  street?: string;
  neighborhood?: string;
  city?: string;
  state?: State;
  ibge?: string;
} | null> {
  const clean = onlyDigits(cep);
  if (clean.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      erro?: boolean;
      logradouro?: string;
      bairro?: string;
      localidade?: string;
      uf?: string;
      ibge?: string;
    };
    if (data.erro) return null;
    return {
      street: data.logradouro || undefined,
      neighborhood: data.bairro || undefined,
      city: data.localidade || undefined,
      state: (data.uf as State) || undefined,
      ibge: data.ibge || undefined,
    };
  } catch {
    return null;
  }
}

function calcPct(amount: number, total: number): number {
  if (!total || total <= 0 || !amount || amount <= 0) return 0;
  return round2((amount / total) * 100);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      companyId?: string;
      dryRun?: boolean;
      files?: ImportFileInput[];
      allocationsByKey?: Record<string, ImportAllocationInput[]>;
    };

    const companyId = body.companyId?.trim();
    const dryRun = Boolean(body.dryRun);
    const files = Array.isArray(body.files) ? body.files : [];
    const allocationsByKey = body.allocationsByKey ?? {};

    if (!companyId) {
      return NextResponse.json(
        { error: "companyId é obrigatório." },
        { status: 400 }
      );
    }

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Nenhum arquivo XML foi enviado." },
        { status: 400 }
      );
    }

    const company = await db.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    // Localizar profissionais da empresa e sugerir "PROFISSIONAIS DIVERSOS 15%" como padrão
    const companyProfessionals = await db.professional.findMany({
      where: { companyId },
      select: {
        id: true,
        name: true,
        admin_fee_percentage: true,
        status: true,
      },
      orderBy: { name: "asc" },
    });

    const activeProfessionals = companyProfessionals.filter(
      (p) => p.status === "active"
    );
    const profMap = new Map(companyProfessionals.map((p) => [p.id, p]));

    const normalizeName = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/\s+/g, " ")
        .trim();

    const defaultProfessional =
      companyProfessionals.find(
        (p) => normalizeName(p.name) === "PROFISSIONAIS DIVERSOS 15%"
      ) ??
      companyProfessionals.find((p) => {
        const n = normalizeName(p.name);
        return n.includes("PROFISSIONAIS DIVERSOS") && n.includes("15");
      }) ??
      companyProfessionals.find((p) =>
        normalizeName(p.name).includes("PROFISSIONAIS DIVERSOS")
      ) ??
      activeProfessionals[0] ??
      companyProfessionals[0];

    if (!defaultProfessional) {
      return NextResponse.json(
        {
          error: `Nenhum profissional cadastrado para a empresa "${company.name}". Cadastre ao menos um profissional antes de importar XMLs.`,
        },
        { status: 400 }
      );
    }

    // Carregar clientes da empresa indexados pelo CNPJ/CPF normalizado (somente dígitos)
    const existingClients = await db.client.findMany({
      where: { companyId },
      select: {
        id: true,
        code: true,
        document: true,
        name: true,
      },
    });

    const clientsByDoc = new Map<string, { id: string; name: string }>();
    let maxClientCode = 0;

    for (const c of existingClients) {
      const digits = onlyDigits(c.document);
      if (digits && !clientsByDoc.has(digits)) {
        clientsByDoc.set(digits, { id: c.id, name: c.name });
      }
      const numCode = Number(c.code);
      if (Number.isFinite(numCode) && numCode > maxClientCode) {
        maxClientCode = numCode;
      }
    }

    // Carregar notas existentes da empresa para verificação de duplicidade
    const existingInvoices = await db.invoice.findMany({
      where: {
        companyId,
        status: { not: "cancelada" },
        OR: [{ fiscal_status: { not: "cancelled" } }, { fiscal_status: null }],
      },
      select: {
        id: true,
        invoice_number: true,
        nfse_number: true,
        access_key: true,
      },
    });

    const existingAccessKeys = new Set<string>();
    const existingNumbers = new Set<string>();

    for (const inv of existingInvoices) {
      if (inv.access_key) existingAccessKeys.add(inv.access_key.trim());
      if (inv.nfse_number) {
        existingNumbers.add(inv.nfse_number.trim());
        existingNumbers.add(normalizeInvoiceNum(inv.nfse_number));
      }
      if (inv.invoice_number) {
        existingNumbers.add(inv.invoice_number.trim());
        existingNumbers.add(normalizeInvoiceNum(inv.invoice_number));
      }
    }

    const companyDoc = onlyDigits(company.document);
    const adminFeePct = round2(defaultProfessional.admin_fee_percentage ?? 15);
    const userName = await getClerkUserName();
    const now = getBRTDate();

    const results: ImportXmlItemResult[] = [];
    let importedCount = 0;
    let readyCount = 0;
    let duplicateCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    let newClientsCount = 0;

    // Para controlar novos clientes previstos no dryRun sem contar duplicado no resumo
    const plannedNewClients = new Set<string>();

    for (const file of files) {
      const fileName = file.fileName || "arquivo.xml";
      const parsedRecords: ImportedNfseRecord[] = parseNfseImportXml(file.xml || "");

      if (parsedRecords.length === 0) {
        errorCount++;
        results.push({
          fileName,
          status: "error",
          message:
            "Não foi possível ler uma NFS-e válida neste XML (suporta Padrão Nacional e ABRASF).",
        });
        continue;
      }

      for (const rec of parsedRecords) {
        const nfseNum = rec.nfseNumber.trim();
        const nfseNumNorm = normalizeInvoiceNum(nfseNum);

        // 1. Verificar se a nota está cancelada no XML
        if (rec.isCancelled) {
          skippedCount++;
          results.push({
            fileName,
            status: "skipped",
            message: `NFS-e #${nfseNum} consta como cancelada no XML e foi ignorada.`,
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: rec.tomadorNome,
            serviceValue: rec.serviceValue,
          });
          continue;
        }

        // 2. Validar CNPJ do Prestador contra a empresa selecionada
        if (rec.prestadorCnpj && companyDoc && rec.prestadorCnpj !== companyDoc) {
          errorCount++;
          results.push({
            fileName,
            status: "error",
            message: `CNPJ do prestador no XML (${rec.prestadorCnpj}) não corresponde à empresa ativa (${companyDoc}).`,
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: rec.tomadorNome,
            serviceValue: rec.serviceValue,
          });
          continue;
        }

        // 3. Validar CNPJ/CPF do Tomador
        if (!rec.tomadorDocument) {
          errorCount++;
          results.push({
            fileName,
            status: "error",
            message: `NFS-e #${nfseNum} não possui CNPJ/CPF do tomador no XML.`,
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorNome: rec.tomadorNome,
            serviceValue: rec.serviceValue,
          });
          continue;
        }

        // 4. Verificar duplicidade da NFS-e (chave de acesso ou número na empresa)
        const isDuplicateByKey = Boolean(
          rec.accessKey && existingAccessKeys.has(rec.accessKey.trim())
        );
        const isDuplicateByNumber =
          existingNumbers.has(nfseNum) || existingNumbers.has(nfseNumNorm);

        if (isDuplicateByKey || isDuplicateByNumber) {
          duplicateCount++;
          results.push({
            fileName,
            status: "duplicate",
            message: `NFS-e #${nfseNum} já está cadastrada para esta empresa.`,
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: rec.tomadorNome,
            serviceValue: rec.serviceValue,
          });
          continue;
        }

        // 5. Calcular valores financeiros (mesma regra de emitInvoiceNfse)
        const totalServiceValue = round2(rec.serviceValue);
        const totalRetentions = round2(
          rec.inss +
            rec.irpj +
            rec.csll +
            rec.cofins +
            rec.pis +
            rec.otherRetentions
        );
        let receivableAmount = round2(totalServiceValue - totalRetentions);
        if (rec.issRetained) {
          receivableAmount = round2(receivableAmount - rec.issValue);
        }
        receivableAmount = Math.max(0, receivableAmount);

        const adminFeeAmount = round2((totalServiceValue * adminFeePct) / 100);
        const payableNet = round2(totalServiceValue - adminFeeAmount);

        // 6. Verificar cliente pelo CNPJ/CPF normalizado
        const recordKey = rec.accessKey?.trim() || `${fileName}::${nfseNum}`;
        const defaultDescription =
          rec.observations?.trim() ||
          rec.serviceDescription?.trim() ||
          `Serviços referentes à NFS-e ${nfseNum}`;

        const existingClient = clientsByDoc.get(rec.tomadorDocument);
        const willCreateClient =
          !existingClient && !plannedNewClients.has(rec.tomadorDocument);

        if (dryRun) {
          // Marca nos sets locais para detectar duplicidade dentro do próprio lote
          if (rec.accessKey) existingAccessKeys.add(rec.accessKey.trim());
          existingNumbers.add(nfseNum);
          existingNumbers.add(nfseNumNorm);

          if (willCreateClient) {
            plannedNewClients.add(rec.tomadorDocument);
            newClientsCount++;
          }

          readyCount++;
          results.push({
            fileName,
            recordKey,
            status: "ready",
            message: existingClient
              ? "Pronta para importar (cliente já cadastrado)."
              : willCreateClient
                ? "Pronta para importar (novo cliente será cadastrado automaticamente)."
                : "Pronta para importar (cliente será criado neste lote).",
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: existingClient?.name || rec.tomadorNome,
            clientAction: existingClient ? "existing" : "create",
            clientId: existingClient?.id,
            serviceValue: totalServiceValue,
            issValue: rec.issValue,
            issRetained: rec.issRetained,
            totalRetentions,
            receivableAmount,
            payableGross: totalServiceValue,
            adminFeePercentage: adminFeePct,
            adminFeeAmount,
            payableNet,
            defaultDescription,
          });
          continue;
        }

        // 7. Resolver e validar rateio de profissionais (customizado pelo usuário ou sugestão padrão)
        const customAllocations = allocationsByKey[recordKey];
        const resolvedAllocations: Array<{
          professional_id: string;
          professional_name: string;
          admin_fee_percentage: number;
          service_value: number;
          description: string;
        }> = [];

        if (Array.isArray(customAllocations) && customAllocations.length > 0) {
          let allocationError: string | null = null;
          let sumAlloc = 0;

          for (const alloc of customAllocations) {
            const prof = profMap.get(String(alloc.professional_id || ""));
            const val = round2(Number(alloc.service_value) || 0);
            if (!prof) {
              allocationError = `NFS-e #${nfseNum}: profissional selecionado inválido para esta empresa.`;
              break;
            }
            if (val <= 0) {
              allocationError = `NFS-e #${nfseNum}: todos os itens de rateio devem ter valor maior que zero.`;
              break;
            }
            sumAlloc = round2(sumAlloc + val);
            resolvedAllocations.push({
              professional_id: prof.id,
              professional_name: prof.name,
              admin_fee_percentage: round2(prof.admin_fee_percentage ?? 0),
              service_value: val,
              description: alloc.description?.trim() || defaultDescription,
            });
          }

          if (!allocationError && Math.abs(sumAlloc - totalServiceValue) > 0.009) {
            allocationError = `NFS-e #${nfseNum}: soma do rateio (R$ ${sumAlloc
              .toFixed(2)
              .replace(".", ",")}) difere do valor total da NFS-e (R$ ${totalServiceValue
              .toFixed(2)
              .replace(".", ",")}).`;
          }

          if (allocationError) {
            errorCount++;
            results.push({
              fileName,
              recordKey,
              status: "error",
              message: allocationError,
              format: rec.format,
              nfseNumber: nfseNum,
              tomadorDocument: rec.tomadorDocument,
              tomadorNome: rec.tomadorNome,
              serviceValue: totalServiceValue,
            });
            continue;
          }
        } else {
          resolvedAllocations.push({
            professional_id: defaultProfessional.id,
            professional_name: defaultProfessional.name,
            admin_fee_percentage: adminFeePct,
            service_value: totalServiceValue,
            description: defaultDescription,
          });
        }

        // 8. Importação efetiva: cadastrar cliente se não existir
        try {
          let clientId = existingClient?.id;
          let clientName = existingClient?.name || rec.tomadorNome;
          let clientAction: "existing" | "create" = "existing";

          if (!clientId) {
            clientAction = "create";
            maxClientCode += 1;
            const nextCode = String(maxClientCode);

            // Se faltar cidade/UF no XML, tenta enriquecer pelo CEP (best-effort)
            const addr = rec.tomadorAddress;
            const cepInfo =
              addr?.cep && (!addr.city || !addr.state)
                ? await lookupViaCep(addr.cep)
                : null;

            const createdClient = await db.client.create({
              data: {
                companyId,
                code: nextCode,
                document: rec.tomadorDocument,
                document_type: rec.tomadorDocType,
                name: rec.tomadorNome,
                fantasy_name: rec.tomadorFantasyName || null,
                street: addr?.street || cepInfo?.street || null,
                number: addr?.number || null,
                complement: addr?.complement || null,
                neighborhood: addr?.neighborhood || cepInfo?.neighborhood || null,
                city: addr?.city || cepInfo?.city || null,
                state: addr?.state || cepInfo?.state || null,
                cep: addr?.cep || null,
                municipal_registration: rec.tomadorIm || null,
                municipality_code: addr?.municipalityCode || cepInfo?.ibge || null,
                ddd: rec.tomadorDdd || null,
                phone: rec.tomadorPhone || null,
                email: rec.tomadorEmail || null,
                iss_retained: rec.issRetained,
                iss_retained_rate: rec.issRate > 0 ? rec.issRate : 5,
                retain_irrf: rec.irpj > 0,
                retain_csll: rec.csll > 0,
                retain_cofins: rec.cofins > 0,
                retain_pis: rec.pis > 0,
                retain_inss: rec.inss > 0,
                status: "active",
                created_at: now,
                updated_at: now,
                ...(userName ? { created_by: userName, updated_by: userName } : {}),
              },
            });

            clientId = createdClient.id;
            clientName = createdClient.name;
            clientsByDoc.set(rec.tomadorDocument, {
              id: createdClient.id,
              name: createdClient.name,
            });
            newClientsCount++;
          }

          const issueDateObj = new Date(rec.issueDate);

          let totalPayableAdminFee = 0;
          let totalPayableNet = 0;

          // 9. Criar Invoice + Retentions + InvoiceServiceItem + AccountsReceivable + AccountsPayable em transação
          const createdInvoice = await db.$transaction(async (tx) => {
            const invoice = await tx.invoice.create({
              data: {
                companyId,
                client_id: clientId!,
                invoice_number: nfseNum,
                nfse_number: nfseNum,
                access_key: rec.accessKey || null,
                verification_code: rec.verificationCode || null,
                issue_date: issueDateObj,
                tax_retained: rec.issRetained,
                operation_nature: rec.operationNature,
                service_code: rec.serviceCode,
                service_description: rec.serviceDescription || null,
                service_location: rec.serviceLocation,
                service_municipality_code: rec.serviceMunicipalityCode || null,
                service_municipality_name: rec.serviceMunicipalityName || null,
                is_substitute: "nao",
                from_rps: rec.rpsNumber ? "sim" : "nao",
                rps_number: rec.rpsNumber || null,
                rps_series: rec.rpsSeries || null,
                rps_date: rec.rpsDate ? new Date(rec.rpsDate) : null,
                base_amount: rec.baseAmount,
                tax_rate: rec.issRate,
                iss_amount: rec.issValue,
                total_amount: totalServiceValue,
                total_retentions: totalRetentions,
                observations: rec.observations || null,
                status: "regular",
                locked: false,
                fiscal_status: "authorized",
                fiscal_provider: company.fiscal_provider,
                fiscal_environment: rec.environment,
                nfse_xml: rec.rawXml,
                emitted_at: issueDateObj,
                created_at: now,
                updated_at: now,
                ...(userName ? { created_by: userName, updated_by: userName } : {}),

                service_items: {
                  create: resolvedAllocations.map((alloc, idx) => ({
                    professional_id: alloc.professional_id,
                    professional_name: alloc.professional_name,
                    service_value: alloc.service_value,
                    description: alloc.description,
                    sequence: idx + 1,
                  })),
                },

                retentions: {
                  create: {
                    inss_percentage: calcPct(rec.inss, totalServiceValue),
                    inss: rec.inss,
                    irpj_percentage: calcPct(rec.irpj, totalServiceValue),
                    irpj: rec.irpj,
                    csll_percentage: calcPct(rec.csll, totalServiceValue),
                    csll: rec.csll,
                    cofins_percentage: calcPct(rec.cofins, totalServiceValue),
                    cofins: rec.cofins,
                    pis_pasep_percentage: calcPct(rec.pis, totalServiceValue),
                    pis_pasep: rec.pis,
                    other_retentions_percentage: calcPct(
                      rec.otherRetentions,
                      totalServiceValue
                    ),
                    other_retentions: rec.otherRetentions,
                  },
                },
              },
            });

            await tx.accountsReceivable.create({
              data: {
                companyId,
                invoice_id: invoice.id,
                client_id: clientId!,
                document: nfseNum,
                description: `Recebimento da NFS-e ${nfseNum}`,
                // Controlado pelo valor BRUTO da NFS-e; as retenções efetivas são registradas na baixa
                amount: totalServiceValue,
                due_date: issueDateObj,
                status: "pending",
              },
            });

            for (const alloc of resolvedAllocations) {
              const feeAmt = round2(
                (alloc.service_value * alloc.admin_fee_percentage) / 100
              );
              const netAmt = round2(alloc.service_value - feeAmt);
              totalPayableAdminFee = round2(totalPayableAdminFee + feeAmt);
              totalPayableNet = round2(totalPayableNet + netAmt);

              await tx.accountsPayable.create({
                data: {
                  companyId,
                  invoice_id: invoice.id,
                  professional_id: alloc.professional_id,
                  document: nfseNum,
                  description: alloc.description,
                  gross_amount: alloc.service_value,
                  admin_fee_percentage: alloc.admin_fee_percentage,
                  admin_fee_amount: feeAmt,
                  amount: netAmt,
                  due_date: issueDateObj,
                  status: "pending",
                },
              });
            }

            return invoice;
          });

          // Atualizar sets de duplicidade para o restante do lote
          if (rec.accessKey) existingAccessKeys.add(rec.accessKey.trim());
          existingNumbers.add(nfseNum);
          existingNumbers.add(nfseNumNorm);

          importedCount++;
          results.push({
            fileName,
            recordKey,
            status: "imported",
            message:
              clientAction === "create"
                ? `NFS-e #${nfseNum} importada com sucesso (novo cliente cadastrado + AR e ${resolvedAllocations.length} título(s) de AP gerados).`
                : `NFS-e #${nfseNum} importada com sucesso (AR e ${resolvedAllocations.length} título(s) de AP gerados).`,
            format: rec.format,
            nfseNumber: nfseNum,
            accessKey: rec.accessKey,
            issueDate: rec.issueDate,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: clientName,
            clientAction,
            clientId,
            serviceValue: totalServiceValue,
            issValue: rec.issValue,
            issRetained: rec.issRetained,
            totalRetentions,
            receivableAmount,
            payableGross: totalServiceValue,
            adminFeePercentage:
              resolvedAllocations.length === 1
                ? resolvedAllocations[0].admin_fee_percentage
                : calcPct(totalPayableAdminFee, totalServiceValue),
            adminFeeAmount: totalPayableAdminFee,
            payableNet: totalPayableNet,
            invoiceId: createdInvoice.id,
          });
        } catch (err) {
          console.error(`Erro ao importar NFS-e #${nfseNum}:`, err);
          errorCount++;
          results.push({
            fileName,
            status: "error",
            message:
              err instanceof Error
                ? `Erro ao salvar NFS-e #${nfseNum}: ${err.message}`
                : `Erro inesperado ao salvar NFS-e #${nfseNum}.`,
            format: rec.format,
            nfseNumber: nfseNum,
            tomadorDocument: rec.tomadorDocument,
            tomadorNome: rec.tomadorNome,
            serviceValue: rec.serviceValue,
          });
        }
      }
    }

    return NextResponse.json({
      dryRun,
      professional: {
        id: defaultProfessional.id,
        name: defaultProfessional.name,
        admin_fee_percentage: adminFeePct,
      },
      availableProfessionals: activeProfessionals.map((p) => ({
        id: p.id,
        name: p.name,
        admin_fee_percentage: round2(p.admin_fee_percentage ?? 0),
      })),
      summary: {
        totalFiles: files.length,
        totalRecords: results.length,
        ready: readyCount,
        imported: importedCount,
        duplicates: duplicateCount,
        skipped: skippedCount,
        errors: errorCount,
        newClients: newClientsCount,
      },
      results,
    });
  } catch (error) {
    console.error("POST /api/invoice/import-xml error:", error);
    return NextResponse.json(
      { error: "Erro ao processar importação de XML." },
      { status: 500 }
    );
  }
}
