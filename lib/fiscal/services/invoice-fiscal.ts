import db from "@/lib/db";
import { notifyProfessionalsOnInvoiceEmitted } from "@/lib/professional-notifications";
import { normalizeDocument } from "@/lib/fiscal/cnpj";
import { loadActiveCompanyCertificate } from "@/lib/fiscal/certificates/vault";
import { buildDpsXmlV101, type DpsBuildInput } from "@/lib/fiscal/xml/dps-builder";
import { buildCancelamentoEventXml } from "@/lib/fiscal/xml/event-builder";
import {
  buildTinusCancelarNfseXml,
  buildTinusConsultarNfseRpsXml,
  buildTinusGerarNfseXml,
} from "@/lib/fiscal/xml/tinus-abrasf203-builder";
import { callTinusOlindaSoap } from "@/lib/fiscal/clients/tinus-olinda";
import { signXmlEnveloped } from "@/lib/fiscal/xml/signer";
import { parseAuthorizedNfseXml } from "@/lib/fiscal/xml/nfse-parser";
import { getNfseProvider } from "@/lib/fiscal/providers/sefin-nacional-provider";
import { buildLeiTransparencia } from "@/lib/fiscal/lei-transparencia";
import type { NfseEnvironment, SimplesNationalRegime } from "@/lib/fiscal/types";
import { getBRTDate } from "@/lib/get-user-name";

const round2 = (value: number): number =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const KNOWN_MUNICIPALITIES: Record<string, string> = {
  "olinda:pe": "2609600",
  "recife:pe": "2611606",
  "jaboatao dos guararapes:pe": "2607901",
  "paulista:pe": "2610707",
  "camaragibe:pe": "2603454",
  "cabo de santo agostinho:pe": "2602902",
  "igarassu:pe": "2606804",
  "abreu e lima:pe": "2600054",
  "caruaru:pe": "2604106",
  "petrolina:pe": "2611101",
  "garanhuns:pe": "2606002",
  "vitoria de santo antao:pe": "2616407",
  "sao lourenco da mata:pe": "2613701",
  "ipojuca:pe": "2607208",
  "joao pessoa:pb": "2507507",
  "maceio:al": "2704302",
  "natal:rn": "2408102",
  "fortaleza:ce": "2304400",
  "salvador:ba": "2927408",
  "aracaju:se": "2800308",
  "teresina:pi": "2211001",
  "sao luis:ma": "2111300",
  "sao paulo:sp": "3550308",
  "rio de janeiro:rj": "3304557",
  "belo horizonte:mg": "3106200",
  "brasilia:df": "5300108",
  "curitiba:pr": "4106902",
  "porto alegre:rs": "4314902",
  "goiania:go": "5208707",
  "florianopolis:sc": "4205407",
  "vitoria:es": "3205309",
  "manaus:am": "1302603",
  "belem:pa": "1501402",
};

function normalizeCityKey(city?: string | null, state?: string | null): string {
  const c = (city || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  const s = (state || "").toLowerCase().trim();
  return `${c}:${s}`;
}

async function resolveMunicipalityCode(params: {
  explicitCode?: string | null;
  city?: string | null;
  state?: string | null;
  cep?: string | null;
}): Promise<string | null> {
  const explicit = (params.explicitCode || "").replace(/\D/g, "");
  if (explicit.length === 7) return explicit;

  const known = KNOWN_MUNICIPALITIES[normalizeCityKey(params.city, params.state)];
  if (known) return known;

  const cleanCep = (params.cep || "").replace(/\D/g, "");
  if (cleanCep.length === 8) {
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as { ibge?: string; erro?: boolean };
        if (!data.erro && data.ibge && /^\d{7}$/.test(data.ibge)) {
          return data.ibge;
        }
      }
    } catch {
      // Fallback silencioso
    }
  }

  return null;
}

function formatServiceCodes(
  rawCode: string,
  service?: {
    c_trib_nac?: string | null;
    c_nbs?: string | null;
    cnae?: string | null;
    c_ind_op?: string | null;
    cst_ibs_cbs?: string | null;
    c_class_trib?: string | null;
  } | null,
  companyCnae?: string | null
) {
  const digits = rawCode.replace(/\D/g, "");
  let cTribNac = (service?.c_trib_nac || "").replace(/\D/g, "");
  if (cTribNac.length === 9 && cTribNac.endsWith("000")) {
    cTribNac = cTribNac.slice(0, 6);
  }
  if (cTribNac.length !== 6) {
    if (digits.length === 6) {
      cTribNac = digits;
    } else if (digits.length === 5) {
      cTribNac = digits.padStart(6, "0");
    } else if (digits.length === 3) {
      cTribNac = `0${digits}01`;
    } else if (digits.length === 4) {
      cTribNac = `${digits}01`;
    } else {
      cTribNac = digits.padStart(4, "0").slice(0, 4) + "01";
    }
  }

  return {
    cTribNac,
    cNbs: (service?.c_nbs || "123012100").replace(/\D/g, ""),
    cnae: (service?.cnae || companyCnae || "8630503").replace(/\D/g, ""),
    cIndOp: (service?.c_ind_op || "100301").replace(/\D/g, ""),
    cstIbsCbs: (service?.cst_ibs_cbs || "000").replace(/\D/g, ""),
    cClassTrib: (service?.c_class_trib || "000001").replace(/\D/g, ""),
  };
}

function mapEnvironment(env: "homologacao" | "producao"): NfseEnvironment {
  return env === "producao" ? "PRODUCAO" : "PRODUCAO_RESTRITA";
}

function mapProviderKey(provider: "TINUS_OLINDA" | "SEFIN_NACIONAL"): string {
  return provider === "TINUS_OLINDA" ? "tinus_olinda" : "sefin_nacional";
}

function mapSimplesRegime(
  optant: boolean,
  simplesRegime?: number | null
): SimplesNationalRegime {
  if (!optant) return "NAO_OPTANTE";
  if (simplesRegime === 2) return "MEI";
  return "ME_EPP";
}

export interface EmitInvoiceResult {
  success: boolean;
  fiscalStatus: "authorized" | "rejected";
  invoiceId: string;
  nfseNumber?: string;
  accessKey?: string;
  rpsNumber?: string;
  rejectionCode?: string;
  rejectionMessage?: string;
}

/**
 * Emite (ou reenvia) uma Invoice em rascunho/rejeitada junto a prefeitura (TINUS Olinda ou Sefin Nacional).
 * - Se AUTORIZADA: grava XML, chave, numero oficial da NFS-e e cria Contas a Receber + Contas a Pagar em transacao.
 * - Se REJEITADA: mantem a Invoice salva como "rejected" (sem gerar AR/AP) com o motivo exato para edicao/reenvio.
 */
export async function emitInvoiceNfse(
  invoiceId: string,
  userName?: string | null
): Promise<EmitInvoiceResult> {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      company: true,
      client: true,
      service_items: {
        include: {
          professional: true,
        },
        orderBy: { sequence: "asc" },
      },
      retentions: true,
      accounts_receivable: true,
      accounts_payable: true,
    },
  });

  if (!invoice) {
    throw new Error("Nota fiscal não encontrada.");
  }

  if (invoice.fiscal_status === "authorized") {
    throw new Error("Esta nota fiscal já foi autorizada pela prefeitura.");
  }

  if (invoice.fiscal_status === "processing") {
    throw new Error(
      "Esta nota fiscal já está sendo transmitida à prefeitura. Aguarde a conclusão."
    );
  }

  if (invoice.fiscal_status === "cancelled" || invoice.status === "cancelada") {
    throw new Error("Não é possível emitir uma nota fiscal cancelada.");
  }

  // Camada 1 (Trava de concorrência): marca atomicamente como "processing" para impedir duplo envio simultâneo
  const lock = await db.invoice.updateMany({
    where: {
      id: invoiceId,
      OR: [
        { fiscal_status: "draft" },
        { fiscal_status: "rejected" },
        { fiscal_status: null },
      ],
    },
    data: {
      fiscal_status: "processing",
      updated_at: getBRTDate(),
    },
  });

  if (lock.count === 0) {
    throw new Error(
      "Esta nota fiscal já está em processamento ou já foi autorizada."
    );
  }

  try {
    return await executeEmitInvoiceNfse(invoice, userName);
  } catch (err) {
    // Garante que a nota nunca fique presa em "processing" caso ocorra erro antes da resposta final
    const errMsg =
      err instanceof Error
        ? err.message
        : "Erro ao transmitir NFS-e à prefeitura.";
    await db.invoice
      .updateMany({
        where: { id: invoiceId, fiscal_status: "processing" },
        data: {
          fiscal_status: "rejected",
          rejection_code: "TRANSMISSION_ERROR",
          rejection_message: errMsg,
          updated_at: getBRTDate(),
        },
      })
      .catch(() => {});
    throw err;
  }
}

async function executeEmitInvoiceNfse(
  invoice: NonNullable<
    Awaited<
      ReturnType<
        typeof db.invoice.findUnique<{
          where: { id: string };
          include: {
            company: true;
            client: true;
            service_items: { include: { professional: true }; orderBy: { sequence: "asc" } };
            retentions: true;
            accounts_receivable: true;
            accounts_payable: true;
          };
        }>
      >
    >
  >,
  userName?: string | null
): Promise<EmitInvoiceResult> {

  const company = invoice.company;
  const client = invoice.client;
  const providerKey = mapProviderKey(company.fiscal_provider);
  const environment = mapEnvironment(company.fiscal_environment);

  const companyMunCode = await resolveMunicipalityCode({
    explicitCode: company.municipality_code,
    city: company.city,
    state: company.state?.toString(),
    cep: company.cep,
  });

  if (!companyMunCode) {
    throw new Error(
      `Código IBGE do município da empresa "${company.name}" não configurado. Preencha na tela de Empresas.`
    );
  }

  if (providerKey === "tinus_olinda" && !company.municipal_registration?.trim()) {
    throw new Error(
      `Inscrição Municipal da empresa "${company.name}" não preenchida. Obrigatória para emissão na Prefeitura de Olinda (TINUS).`
    );
  }

  let clientMunCode = await resolveMunicipalityCode({
    explicitCode: client.municipality_code,
    city: client.city,
    state:
      client.state?.toString() ||
      invoice.service_location ||
      company.state?.toString(),
    cep: client.cep,
  });

  if (clientMunCode && !client.municipality_code) {
    await db.client
      .update({
        where: { id: client.id },
        data: { municipality_code: clientMunCode },
      })
      .catch(() => {});
  }

  if (!clientMunCode) {
    clientMunCode = companyMunCode;
  }

  const loadedCert = await loadActiveCompanyCertificate(company.id);

  const serviceNumericCode = Number(invoice.service_code.replace(/\D/g, ""));
  const serviceRow = Number.isFinite(serviceNumericCode)
    ? await db.service.findFirst({
        where: {
          OR: [
            { code: serviceNumericCode },
            { code: Number(`${serviceNumericCode}01`) },
            { c_trib_nac: String(serviceNumericCode).padStart(4, "0") + "01" },
          ],
        },
      })
    : null;

  const svcCodes = formatServiceCodes(
    invoice.service_code,
    serviceRow,
    company.cnae
  );

  // Discriminacao: prioriza observations (padrao VisionMed)
  const itemsDesc = invoice.service_items
    .map((item) => {
      const desc = item.description?.trim();
      if (desc && desc !== ".") {
        return item.professional_name
          ? `${desc} - ${item.professional_name}`
          : desc;
      }
      return item.professional_name
        ? `Serviços prestados por ${item.professional_name}`
        : "";
    })
    .filter(Boolean)
    .join("; ");

  const serviceDescription =
    invoice.observations?.trim().slice(0, 730) ||
    invoice.service_description?.trim() ||
    itemsDesc ||
    serviceRow?.description ||
    "Prestação de serviços médicos";

  // Camada 2 (Idempotência por RPS):
  // Se esta nota já possui um rps_number de tentativa anterior, REUTILIZA o mesmo número/série
  // (nunca aloca novo RPS antes de consultar a prefeitura, evitando duplicidade fiscal).
  const existingRpsNum = invoice.rps_number
    ? parseInt(invoice.rps_number.replace(/\D/g, ""), 10)
    : NaN;
  const hadPreviousRps = Number.isFinite(existingRpsNum) && existingRpsNum > 0;

  let rpsNumber: number;
  let rpsSeries: string;

  if (hadPreviousRps) {
    rpsNumber = existingRpsNum;
    rpsSeries = invoice.rps_series?.trim() || company.rps_series || "1";
  } else {
    const updatedCompany = await db.company.update({
      where: { id: company.id },
      data: { last_rps_number: { increment: 1 } },
      select: { last_rps_number: true, rps_series: true },
    });
    rpsNumber = updatedCompany.last_rps_number;
    rpsSeries = updatedCompany.rps_series || "1";

    // Grava o rps_number ANTES de transmitir à prefeitura para garantir rastreabilidade em caso de timeout/queda
    await db.invoice.update({
      where: { id: invoice.id },
      data: {
        rps_number: String(rpsNumber),
        rps_series: rpsSeries,
        updated_at: getBRTDate(),
      },
    });
  }

  // Mapear retencoes sem duplicar other_retentions quando for somatorio CSRF
  const ret = invoice.retentions;
  const pisValue = round2(ret?.pis_pasep ?? 0);
  const cofinsValue = round2(ret?.cofins ?? 0);
  const inssValue = round2(ret?.inss ?? 0);
  const irValue = round2(ret?.irpj ?? 0);
  const csllValue = round2(ret?.csll ?? 0);
  const rawOther = round2(ret?.other_retentions ?? 0);
  const csrfSum = round2(pisValue + cofinsValue + csllValue);
  const otherRetentions =
    rawOther > 0 && Math.abs(rawOther - csrfSum) > 0.05 ? rawOther : 0;

  const totalServiceValue = round2(invoice.total_amount || invoice.base_amount || 0);
  const issRatePercent = round2(invoice.tax_rate || 0);
  const issValue = round2(invoice.iss_amount || (totalServiceValue * issRatePercent) / 100);
  const issRetained = Boolean(invoice.tax_retained);

  const companyDoc = normalizeDocument(company.document);
  const clientDoc = normalizeDocument(client.document);
  const clientDocType: "CNPJ" | "CPF" =
    client.document_type === "cpf" || clientDoc.length === 11 ? "CPF" : "CNPJ";
  const simplesRegime = mapSimplesRegime(
    company.simples_optant,
    company.simples_regime
  );

  const hasPis = pisValue > 0;
  const hasCofins = cofinsValue > 0;
  const hasPisCofins = hasPis || hasCofins;
  const hasCsll = csllValue > 0;
  const tpRetPisCofins =
    hasPis && hasCofins && hasCsll
      ? "3"
      : hasPis && hasCofins
        ? "4"
        : hasPis && hasCsll
          ? "5"
          : hasCofins && hasCsll
            ? "6"
            : hasCofins
              ? "7"
              : hasCsll
                ? "8"
                : hasPis
                  ? "9"
                  : "0";

  const tribIssqn = (serviceRow?.trib_issqn ??
    (invoice.operation_nature === "imune"
      ? 2
      : invoice.operation_nature === "isento"
        ? 4
        : 1)) as 1 | 2 | 3 | 4;

  const exigSuspType =
    (serviceRow?.exig_susp_type as 1 | 2 | null) ??
    (invoice.operation_nature === "exigibilidade_suspensa_judicial"
      ? 1
      : invoice.operation_nature === "exigibilidade_suspensa_administrativa"
        ? 2
        : null);

  const totTribMode = (serviceRow?.tot_trib_mode ?? 4) as 1 | 2 | 3 | 4;
  const nfseFederalTotal = round2(
    irValue + csllValue + cofinsValue + pisValue + inssValue
  );
  const leiTransp = buildLeiTransparencia({
    mode: totTribMode,
    serviceValue: totalServiceValue,
    nfseFederalTotal,
    nfseEstadualTotal: 0,
    nfseMunicipalTotal: issValue,
    pctFederal: serviceRow?.tot_trib_fed,
    pctEstadual: serviceRow?.tot_trib_est,
    pctMunicipal: serviceRow?.tot_trib_mun,
    pctSn: serviceRow?.tot_trib_sn,
  });

  const valTotTributos = leiTransp.totalMonetary;
  const userComplementaryInfo = invoice.complementary_info?.trim().slice(0, 1200) || "";
  const fullComplementaryInfo = [userComplementaryInfo, leiTransp.text]
    .filter(Boolean)
    .join("\n")
    .slice(0, 2000);

  // Mapeamento para Sefin Nacional (dps-builder.ts: 1=monetário, 2=percentuais, 3=indTotTrib=0, 4=pTotTribSN)
  const sefinTotTribMode: 1 | 2 | 3 | 4 =
    totTribMode === 1
      ? 1
      : totTribMode === 2
        ? 2
        : totTribMode === 3
          ? 4
          : 3;

  const pisCofinsCst = serviceRow?.pis_cofins_cst || "01";
  const pisRateSvc = ret?.pis_pasep_percentage || serviceRow?.pis_rate || 0.65;
  const cofinsRateSvc = ret?.cofins_percentage || serviceRow?.cofins_rate || 3.0;

  // Local da Prestação (escolhido pelo usuário no form; independente do cliente/serviço).
  // Tributação Municipal (ISSQN) continua sempre no município da empresa emissora (companyMunCode).
  const servicePrestMunCode =
    invoice.service_municipality_code?.replace(/\D/g, "").length === 7
      ? invoice.service_municipality_code.replace(/\D/g, "")
      : companyMunCode;
  const servicePrestMunName =
    invoice.service_municipality_name?.trim() || company.city || "OLINDA";
  const servicePrestUf = (
    invoice.service_location ||
    company.state?.toString() ||
    "PE"
  ).toUpperCase();

  // Regra de cIndOp e cLocalidadeIncid (NT 009 — apenas códigos válidos 030101 e 030102;
  // 030103 e 030104 foram descontinuados nos Releases 1-3 em produção desde 08/12/2026):
  // - 030101: município da prestação = estabelecimento do prestador -> cLocalidadeIncid = companyMunCode
  // - 030102: município da prestação != estabelecimento do prestador (tomador ou 3º município)
  //           -> cLocalidadeIncid = servicePrestMunCode (município escolhido para a prestação)
  const effectiveCIndOp =
    servicePrestMunCode === companyMunCode ? "030101" : "030102";

  const effectiveCLocalidadeIncid =
    effectiveCIndOp === "030101" ? companyMunCode : servicePrestMunCode;

  const effectiveXLocalidadeIncid =
    effectiveCIndOp === "030101"
      ? `${(company.city || "OLINDA").trim().toUpperCase()}/${(company.state?.toString() || "PE").toUpperCase()}`
      : `${servicePrestMunName.toUpperCase()}/${servicePrestUf}`;

  let signedPayloadXml = "";

  const competenceDate = invoice.competence_date || invoice.issue_date;

  if (providerKey === "tinus_olinda") {
    const built = buildTinusGerarNfseXml({
      rpsNumber,
      rpsSeries,
      issueDate: invoice.issue_date,
      competenceDate,
      prestador: {
        cnpj: companyDoc,
        im: company.municipal_registration,
        simplesRegime,
        regEspTrib:
          company.special_tax_regime && company.special_tax_regime > 0
            ? company.special_tax_regime
            : 0,
      },
      tomador: {
        documentType: clientDocType,
        documentNumber: clientDoc,
        im: client.municipal_registration ?? undefined,
        xNome: client.name,
        end: client.street
          ? {
              xLgr: client.street,
              nro: client.number || "S/N",
              xCpl: client.complement ?? undefined,
              xBairro: client.neighborhood || "Centro",
              cMun: clientMunCode,
              uf: client.state?.toString() || company.state?.toString() || "PE",
              cep: (client.cep || "").replace(/\D/g, ""),
            }
          : undefined,
        fone: client.phone ?? undefined,
        email: client.email ?? undefined,
      },
      servico: {
        cTribNac: svcCodes.cTribNac,
        cTribMun: serviceRow?.c_trib_mun ?? undefined,
        cnae: svcCodes.cnae,
        cNbs: svcCodes.cNbs,
        xDescServ: serviceDescription,
        cLocPrestacao: servicePrestMunCode,
        cMunIncidencia: companyMunCode,
        tribIssqn,
        exigSuspType,
        exigSuspProcess: serviceRow?.exig_susp_process ?? undefined,
      },
      valores: {
        vServ: totalServiceValue,
        issRetained,
        issRate: issRatePercent,
        vPis: pisValue || undefined,
        vCofins: cofinsValue || undefined,
        vInss: inssValue || undefined,
        vIr: irValue || undefined,
        // NT 007 / Padrão Nacional (TINUS): ValorCsll -> <vRetCSLL> ("Contribuições Sociais - Retidas")
        // recebe a soma consolidada de PIS + COFINS + CSLL retidos (CSRF 4,65%), abatendo corretamente o vLiq.
        vCsll: csrfSum || undefined,
        pAliqPis: hasPisCofins ? pisRateSvc : undefined,
        pAliqCofins: hasPisCofins ? cofinsRateSvc : undefined,
        vBcPisCofins: hasPisCofins ? totalServiceValue : undefined,
        tpRetPisCofins: hasPisCofins ? tpRetPisCofins : undefined,
        cstPisCofins: hasPisCofins ? pisCofinsCst : undefined,
        valTotTributos: valTotTributos && valTotTributos > 0 ? valTotTributos : undefined,
      },
      ibscbs: company.enable_ibs_cbs
        ? {
            finNFSe: "0",
            indFinal: "0",
            cIndOp: effectiveCIndOp,
            indDest: "0",
            cst: svcCodes.cstIbsCbs,
            cClassTrib: svcCodes.cClassTrib,
            cLocalidadeIncid: effectiveCLocalidadeIncid,
            xLocalidadeIncid: effectiveXLocalidadeIncid,
          }
        : undefined,
    });

    signedPayloadXml = signXmlEnveloped(built.xml, {
      tagToSign: "InfDeclaracaoPrestacaoServico",
      certPem: loadedCert.parsed.certPem,
      keyPem: loadedCert.parsed.keyPem,
      algorithm: "rsa-sha1",
    });
  } else {
    // SEFIN_NACIONAL (DPS v1.01)
    const dpsInput: DpsBuildInput = {
      environment,
      dhEmi: new Date(),
      serie: rpsSeries.padStart(5, "0"),
      nDPS: rpsNumber,
      dCompet: competenceDate,
      cLocEmi: companyMunCode,
      prestador: {
        cnpj: companyDoc,
        im: company.municipal_registration ?? undefined,
        simplesRegime,
        regEspTrib: company.special_tax_regime ?? 0,
      },
      tomador: {
        documentType: clientDocType,
        documentNumber: clientDoc,
        im: client.municipal_registration ?? undefined,
        xNome: client.name,
        end: client.street
          ? {
              cMun: clientMunCode,
              cep: (client.cep || "").replace(/\D/g, ""),
              xLgr: client.street,
              nro: client.number || "S/N",
              xCpl: client.complement ?? undefined,
              xBairro: client.neighborhood || "Centro",
            }
          : undefined,
        fone: client.phone ?? undefined,
        email: client.email ?? undefined,
      },
      servico: {
        cLocPrestacao: servicePrestMunCode,
        cTribNac: svcCodes.cTribNac,
        cTribMun: serviceRow?.c_trib_mun ?? undefined,
        cNBS: svcCodes.cNbs,
        xDescServ: serviceDescription,
        xInfComp: fullComplementaryInfo || undefined,
      },
      valores: {
        vServ: totalServiceValue,
        tribISSQN: tribIssqn,
        tpImunidade:
          tribIssqn === 2 && serviceRow?.tp_imunidade != null
            ? (serviceRow.tp_imunidade as 0 | 1 | 2 | 3 | 4 | 5)
            : null,
        cPaisResult: tribIssqn === 3 ? serviceRow?.c_pais_result ?? null : null,
        exigSusp:
          exigSuspType && serviceRow?.exig_susp_process
            ? { tpSusp: exigSuspType, nProcesso: serviceRow.exig_susp_process }
            : null,
        bm: serviceRow?.bm_code
          ? {
              nBM: serviceRow.bm_code,
              vRedBCBM: serviceRow.bm_red_bc ?? null,
              pRedBCBM: serviceRow.bm_red_pct ?? null,
            }
          : null,
        tpRetISSQN: issRetained ? 2 : 1,
        pAliq: issRatePercent,
        vRetCP: inssValue || undefined,
        vRetIRRF: irValue || undefined,
        // NT 007 / Padrão Nacional: <vRetCSLL> ("Contribuições Sociais - Retidas") = PIS + COFINS + CSLL retidos
        vRetCSLL: csrfSum || undefined,
        piscofins: hasPisCofins
          ? {
              cst: pisCofinsCst,
              vBCPisCofins: totalServiceValue,
              pAliqPis: pisRateSvc,
              pAliqCofins: cofinsRateSvc,
              vPis: pisValue,
              vCofins: cofinsValue,
              tpRetPisCofins,
            }
          : undefined,
        totTrib: {
          mode: sefinTotTribMode,
          vTotTribFed: sefinTotTribMode === 1 ? leiTransp.vFed : null,
          vTotTribEst: sefinTotTribMode === 1 ? leiTransp.vEst : null,
          vTotTribMun: sefinTotTribMode === 1 ? leiTransp.vMun : null,
          pTotTribFed: sefinTotTribMode === 2 ? serviceRow?.tot_trib_fed ?? 0 : null,
          pTotTribEst: sefinTotTribMode === 2 ? serviceRow?.tot_trib_est ?? 0 : null,
          pTotTribMun: sefinTotTribMode === 2 ? serviceRow?.tot_trib_mun ?? 0 : null,
          pTotTribSN: sefinTotTribMode === 4 ? serviceRow?.tot_trib_sn ?? 0 : null,
        },
      },
      ibscbs: company.enable_ibs_cbs
        ? {
            finNFSe: "0",
            indFinal: "0",
            cIndOp: effectiveCIndOp,
            indDest: "0",
            cst: svcCodes.cstIbsCbs,
            cClassTrib: svcCodes.cClassTrib,
          }
        : undefined,
    };

    const built = buildDpsXmlV101(dpsInput);
    signedPayloadXml = signXmlEnveloped(built.xml, {
      tagToSign: "infDPS",
      certPem: loadedCert.parsed.certPem,
      keyPem: loadedCert.parsed.keyPem,
      algorithm: "rsa-sha256",
    });
  }

  // Helper para finalizar uma NFS-e autorizada (seja pela emissão direta ou recuperada via ConsultarNfseRpsEnvio)
  const finalizeAuthorizedNfse = async (
    nfseXml: string,
    fallbackAccessKey?: string,
    dpsXmlToStore?: string
  ): Promise<EmitInvoiceResult> => {
    const nowAuth = getBRTDate();
    const parsed = parseAuthorizedNfseXml(nfseXml);
    const officialNumber =
      parsed?.nfseNumber || invoice.invoice_number || String(rpsNumber);
    const accessKey = parsed?.accessKey || fallbackAccessKey || "";

    const totalRetentions = round2(
      inssValue + irValue + csllValue + cofinsValue + pisValue + otherRetentions
    );
    let receivableAmount = round2(totalServiceValue - totalRetentions);
    if (issRetained) {
      receivableAmount = round2(receivableAmount - issValue);
    }

    await db.$transaction(async (tx) => {
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          invoice_number: officialNumber,
          nfse_number: officialNumber,
          access_key: accessKey || null,
          rps_number: String(rpsNumber),
          rps_series: rpsSeries,
          from_rps: "sim",
          rps_date: nowAuth,
          fiscal_status: "authorized",
          fiscal_provider: company.fiscal_provider,
          fiscal_environment: company.fiscal_environment,
          status: "regular",
          ...(dpsXmlToStore ? { dps_xml: dpsXmlToStore } : {}),
          nfse_xml: nfseXml,
          rejection_code: null,
          rejection_message: null,
          emitted_at: nowAuth,
          updated_at: nowAuth,
          ...(userName ? { updated_by: userName } : {}),
        },
      });

      if (!invoice.accounts_receivable) {
        await tx.accountsReceivable.create({
          data: {
            companyId: invoice.companyId,
            invoice_id: invoice.id,
            client_id: invoice.client_id,
            document: officialNumber,
            description: `Recebimento da NFS-e ${officialNumber}`,
            // Controlado pelo valor BRUTO da NFS-e; as retenções efetivas são registradas na baixa
            amount: totalServiceValue,
            due_date: invoice.issue_date,
            status: "pending",
          },
        });
      }

      if (!invoice.accounts_payable || invoice.accounts_payable.length === 0) {
        for (const item of invoice.service_items) {
          const adminFeePct = round2(item.professional?.admin_fee_percentage ?? 0);
          const gross = round2(item.service_value);
          const adminFeeAmt = round2((gross * adminFeePct) / 100);
          const net = round2(gross - adminFeeAmt);

          await tx.accountsPayable.create({
            data: {
              companyId: invoice.companyId,
              invoice_id: invoice.id,
              professional_id: item.professional_id,
              document: officialNumber,
              description: item.description || `NFS-e ${officialNumber}`,
              gross_amount: gross,
              admin_fee_percentage: adminFeePct,
              admin_fee_amount: adminFeeAmt,
              amount: net,
              due_date: invoice.issue_date,
              status: "pending",
            },
          });
        }
      }
    });

    await notifyProfessionalsOnInvoiceEmitted({
      companyId: invoice.companyId,
      invoiceId: invoice.id,
      invoiceNumber: officialNumber,
      clientName: client?.name || "Cliente",
      items: invoice.service_items.map((it) => ({
        professional_id: it.professional_id,
        service_value: Number(it.service_value || 0),
      })),
    });

    return {
      success: true,
      fiscalStatus: "authorized",
      invoiceId: invoice.id,
      nfseNumber: officialNumber,
      accessKey,
      rpsNumber: String(rpsNumber),
    };
  };

  // Helper para consultar RPS na TINUS Olinda (evita emissão em duplicidade)
  const tryConsultTinusByRps = async (): Promise<{
    found: boolean;
    nfseXml?: string;
    accessKey?: string;
  }> => {
    if (providerKey !== "tinus_olinda" || !company.municipal_registration?.trim()) {
      return { found: false };
    }
    try {
      const consultXml = buildTinusConsultarNfseRpsXml({
        rpsNumber,
        rpsSeries,
        prestadorCnpj: companyDoc,
        prestadorIm: company.municipal_registration,
      });
      const consultRes = await callTinusOlindaSoap({
        operation: "ConsultarNfseRpsEnvio",
        signedInnerXml: consultXml,
        environment,
        credentials: {
          certPem: loadedCert.parsed.certPem,
          keyPem: loadedCert.parsed.keyPem,
          caChainPem: loadedCert.parsed.caChainPem,
        },
      });
      if (consultRes.parsed.ok && consultRes.parsed.nfseXml) {
        return {
          found: true,
          nfseXml: consultRes.parsed.nfseXml,
          accessKey: consultRes.parsed.accessKey,
        };
      }
    } catch (consultErr) {
      console.warn(
        `[emitInvoiceNfse] ConsultarNfseRpsEnvio (RPS ${rpsNumber}/${rpsSeries}) falhou:`,
        consultErr
      );
    }
    return { found: false };
  };

  // Camada 3A: Antes de reenviar um RPS já usado anteriormente, consulta se a prefeitura já autorizou
  if (hadPreviousRps) {
    const existingOnCityHall = await tryConsultTinusByRps();
    if (existingOnCityHall.found && existingOnCityHall.nfseXml) {
      return finalizeAuthorizedNfse(
        existingOnCityHall.nfseXml,
        existingOnCityHall.accessKey,
        signedPayloadXml
      );
    }
  }

  // Transmitir via mTLS ao provedor
  const provider = getNfseProvider(providerKey);
  const now = getBRTDate();

  let response: Awaited<ReturnType<typeof provider.issue>>;
  try {
    response = await provider.issue(signedPayloadXml, environment, {
      certPem: loadedCert.parsed.certPem,
      keyPem: loadedCert.parsed.keyPem,
      caChainPem: loadedCert.parsed.caChainPem,
    });
  } catch (networkErr) {
    // Camada 3B: Erro de rede/timeout durante GerarNfseEnvio -> aguarda 2s e consulta se a prefeitura chegou a emitir
    if (providerKey === "tinus_olinda") {
      await new Promise((r) => setTimeout(r, 2000));
      const recovered = await tryConsultTinusByRps();
      if (recovered.found && recovered.nfseXml) {
        return finalizeAuthorizedNfse(
          recovered.nfseXml,
          recovered.accessKey,
          signedPayloadXml
        );
      }
    }
    throw networkErr;
  }

  if (response.ok && response.nfseXml) {
    return finalizeAuthorizedNfse(
      response.nfseXml,
      response.accessKey,
      signedPayloadXml
    );
  }

  // Rejeitada -> verifica se foi erro de comunicação (ex: E888888 / ADN) ou RPS já convertido
  const errors = (response.errors ?? []) as Array<{
    Codigo?: string;
    Descricao?: string;
    Complemento?: string;
    codigo?: string;
    descricao?: string;
    complemento?: string;
  }>;
  const firstError = errors[0];
  const rejCode = firstError?.Codigo || firstError?.codigo || "REJEITADA";
  const rejMsg =
    errors
      .map((e) => {
        const c = e.Codigo || e.codigo || "";
        const d = e.Descricao || e.descricao || "";
        const comp = e.Complemento || e.complemento || "";
        const body = [d, comp].filter(Boolean).join(" — ");
        return `${c ? `[${c}] ` : ""}${body}`.trim();
      })
      .filter(Boolean)
      .join(" | ") ||
    "Prefeitura não autorizou a NFS-e (sem mensagem detalhada).";

  const isCommunicationOrDuplicateHint =
    providerKey === "tinus_olinda" &&
    (response.httpStatus >= 500 ||
      /E888888|ADN|comunica|timeout|ja\s+informad|duplic|convertid/i.test(
        `${rejCode} ${rejMsg}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
      ));

  if (isCommunicationOrDuplicateHint) {
    await new Promise((r) => setTimeout(r, 2000));
    const recovered = await tryConsultTinusByRps();
    if (recovered.found && recovered.nfseXml) {
      return finalizeAuthorizedNfse(
        recovered.nfseXml,
        recovered.accessKey,
        signedPayloadXml
      );
    }
  }

  await db.invoice.update({
    where: { id: invoice.id },
    data: {
      rps_number: String(rpsNumber),
      rps_series: rpsSeries,
      fiscal_status: "rejected",
      fiscal_provider: company.fiscal_provider,
      fiscal_environment: company.fiscal_environment,
      dps_xml: signedPayloadXml,
      rejection_code: rejCode,
      rejection_message: rejMsg,
      updated_at: now,
      ...(userName ? { updated_by: userName } : {}),
    },
  });

  return {
    success: false,
    fiscalStatus: "rejected",
    invoiceId: invoice.id,
    rpsNumber: String(rpsNumber),
    rejectionCode: rejCode,
    rejectionMessage: rejMsg,
  };
}

export interface CancelInvoiceResult {
  success: boolean;
  cancelledInCityHall: boolean;
  message: string;
}

/**
 * Cancela uma NFS-e (na prefeitura se emitida eletronicamente, e sempre exclui AR e AP em aberto).
 * Bloqueia se houver baixa/pagamento no Contas a Receber ou Contas a Pagar.
 */
export async function cancelInvoiceNfse(
  invoiceId: string,
  params: {
    reasonCode: string;
    reasonText: string;
    userName?: string | null;
  }
): Promise<CancelInvoiceResult> {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      company: true,
      accounts_receivable: { include: { installments: true } },
      accounts_payable: { include: { installments: true } },
    },
  });

  if (!invoice) {
    throw new Error("Nota fiscal não encontrada.");
  }

  if (invoice.status === "cancelada" || invoice.fiscal_status === "cancelled") {
    throw new Error("Esta nota fiscal já está cancelada.");
  }

  if (invoice.fiscal_status === "draft" || invoice.fiscal_status === "rejected") {
    throw new Error(
      "Notas em rascunho ou rejeitadas não foram autorizadas. Utilize a opção Excluir."
    );
  }

  const hasReceivablePayment =
    (invoice.accounts_receivable?.installments &&
      invoice.accounts_receivable.installments.length > 0) ||
    invoice.accounts_receivable?.status === "paid" ||
    invoice.accounts_receivable?.status === "partially_paid";

  const hasPayablePayment = invoice.accounts_payable.some(
    (p) =>
      (p.installments && p.installments.length > 0) ||
      p.status === "paid" ||
      p.status === "partially_paid"
  );

  if (invoice.locked || hasReceivablePayment || hasPayablePayment) {
    throw new Error(
      "Não é possível cancelar uma nota fiscal que já possui baixa ou pagamento realizado no Contas a Receber ou Contas a Pagar."
    );
  }

  let cancelledInCityHall = false;
  let cancellationXml: string | null = null;

  if (invoice.fiscal_status === "authorized") {
    const company = invoice.company;
    const providerKey = mapProviderKey(
      invoice.fiscal_provider || company.fiscal_provider
    );
    const environment = mapEnvironment(
      invoice.fiscal_environment || company.fiscal_environment
    );

    const companyMunCode = await resolveMunicipalityCode({
      explicitCode: company.municipality_code,
      city: company.city,
      state: company.state?.toString(),
      cep: company.cep,
    });

    if (!companyMunCode) {
      throw new Error("Código IBGE do município da empresa não configurado.");
    }

    const loadedCert = await loadActiveCompanyCertificate(company.id);
    const companyDoc = normalizeDocument(company.document);
    const cMotivo: "1" | "2" | "9" =
      params.reasonCode === "2" ? "2" : params.reasonCode === "1" ? "1" : "9";

    let signedCancelXml = "";

    if (providerKey === "tinus_olinda") {
      const nfseNumber = invoice.nfse_number || invoice.invoice_number;
      if (!nfseNumber) {
        throw new Error("Número oficial da NFS-e ausente para cancelamento na TINUS.");
      }
      if (!company.municipal_registration?.trim()) {
        throw new Error(
          "Inscrição Municipal da empresa ausente para cancelamento na TINUS."
        );
      }

      const codigoCancelamento: "1" | "2" | "4" =
        params.reasonCode === "2" ? "2" : params.reasonCode === "4" ? "4" : "1";

      const built = buildTinusCancelarNfseXml({
        nfseNumber,
        prestadorCnpj: companyDoc,
        prestadorIm: company.municipal_registration,
        municipalityCode: companyMunCode,
        codigoCancelamento,
        adnChave: invoice.access_key ?? undefined,
        adnCodMotivo: cMotivo,
        adnMotivo:
          params.reasonText.trim() || "Cancelamento solicitado pelo prestador",
      });

      signedCancelXml = signXmlEnveloped(built.xml, {
        tagToSign: "InfPedidoCancelamento",
        certPem: loadedCert.parsed.certPem,
        keyPem: loadedCert.parsed.keyPem,
        algorithm: "rsa-sha1",
      });
    } else {
      if (!invoice.access_key) {
        throw new Error(
          "Chave de acesso ausente para cancelamento na Sefin Nacional."
        );
      }

      const built = buildCancelamentoEventXml({
        environment,
        dhEvento: new Date(),
        authorDocument: companyDoc,
        chNFSe: invoice.access_key,
        cMotivo,
        xMotivo:
          params.reasonText.trim().length >= 15
            ? params.reasonText.trim()
            : `${params.reasonText.trim()} (cancelamento solicitado)`,
      });

      signedCancelXml = signXmlEnveloped(built.xml, {
        tagToSign: "infPedReg",
        certPem: loadedCert.parsed.certPem,
        keyPem: loadedCert.parsed.keyPem,
        algorithm: "rsa-sha256",
      });
    }

    const provider = getNfseProvider(providerKey);
    const cancelResult = await provider.registerEvent(
      invoice.access_key || invoice.nfse_number || invoice.invoice_number,
      signedCancelXml,
      environment,
      {
        certPem: loadedCert.parsed.certPem,
        keyPem: loadedCert.parsed.keyPem,
        caChainPem: loadedCert.parsed.caChainPem,
      }
    );

    if (!cancelResult.ok) {
      const cancelErrors = (cancelResult.errors ?? []) as Array<{
        Codigo?: string;
        Descricao?: string;
        Complemento?: string;
        codigo?: string;
        descricao?: string;
        complemento?: string;
      }>;
      const errMsg =
        cancelErrors
          .map((e) => {
            const c = e.Codigo || e.codigo || "";
            const d = e.Descricao || e.descricao || "";
            const comp = e.Complemento || e.complemento || "";
            const body = [d, comp].filter(Boolean).join(" — ");
            return `${c ? `[${c}] ` : ""}${body}`.trim();
          })
          .filter(Boolean)
          .join(" | ") ||
        "Prefeitura rejeitou o cancelamento da NFS-e.";
      throw new Error(`Cancelamento rejeitado pela prefeitura: ${errMsg}`);
    }

    cancelledInCityHall = true;
    cancellationXml = cancelResult.eventoXml || signedCancelXml;
  }

  const now = getBRTDate();
  await db.$transaction(async (tx) => {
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

    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        status: "cancelada",
        ...(invoice.fiscal_status ? { fiscal_status: "cancelled" } : {}),
        cancellation_code: params.reasonCode,
        cancellation_reason: params.reasonText.trim() || null,
        cancellation_xml: cancellationXml,
        cancelled_at: now,
        updated_at: now,
        ...(params.userName ? { updated_by: params.userName } : {}),
      },
    });
  });

  return {
    success: true,
    cancelledInCityHall,
    message: cancelledInCityHall
      ? "NFS-e cancelada na prefeitura e Contas a Receber/Pagar excluídas com sucesso."
      : "Nota fiscal cancelada e Contas a Receber/Pagar excluídas com sucesso.",
  };
}
