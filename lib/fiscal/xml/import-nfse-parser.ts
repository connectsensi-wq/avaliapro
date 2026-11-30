import { XMLParser } from "fast-xml-parser";
import { parseAuthorizedNfseXml } from "@/lib/fiscal/xml/nfse-parser";
import type { OperationNature, State } from "@/lib/generated/prisma";

export interface ImportedNfseAddress {
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: State;
  cep?: string;
  municipalityCode?: string;
}

export interface ImportedNfseRecord {
  format: "NACIONAL" | "ABRASF";
  nfseNumber: string;
  accessKey?: string;
  verificationCode?: string;
  environment: "producao" | "homologacao";
  isCancelled: boolean;
  issueDate: string; // ISO string
  competenceDate?: string;

  rpsNumber?: string;
  rpsSeries?: string;
  rpsDate?: string;

  prestadorCnpj: string;
  prestadorNome?: string;
  prestadorIm?: string;

  tomadorDocument: string;
  tomadorDocType: "cnpj" | "cpf";
  tomadorNome: string;
  tomadorFantasyName?: string;
  tomadorIm?: string;
  tomadorEmail?: string;
  tomadorDdd?: string;
  tomadorPhone?: string;
  tomadorAddress?: ImportedNfseAddress;

  serviceCode: string;
  serviceDescription?: string;
  serviceMunicipalityCode?: string;
  serviceMunicipalityName?: string;
  serviceLocation: string; // UF (ex: PE)
  operationNature: OperationNature;
  observations?: string;

  serviceValue: number;
  baseAmount: number;
  issRate: number;
  issValue: number;
  issRetained: boolean;

  inss: number;
  irpj: number;
  csll: number;
  cofins: number;
  pis: number;
  otherRetentions: number;
  totalRetentions: number;
  netValue: number;

  rawXml: string;
}

const VALID_STATES = new Set<string>([
  "AC", "AL", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
  "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE",
  "SP", "TO",
]);

const IBGE_UF_PREFIX: Record<string, State> = {
  "11": "RO", "12": "AC", "13": "AM", "14": "RR", "15": "PA", "16": "AP" as State,
  "17": "TO", "21": "MA", "22": "PI", "23": "CE", "24": "RN", "25": "PB",
  "26": "PE", "27": "AL", "28": "SE", "29": "BA", "31": "MG", "32": "ES",
  "33": "RJ", "35": "SP", "41": "PR", "42": "SC", "43": "RS", "50": "MS",
  "51": "MT", "52": "GO", "53": "DF",
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
});

const round2 = (v: number): number =>
  Math.round((Number(v) + Number.EPSILON) * 100) / 100;

function toStr(val: unknown): string | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  if (typeof val === "object") return undefined;
  const s = String(val).trim();
  return s.length > 0 ? s : undefined;
}

function toNum(val: unknown): number {
  if (val === null || val === undefined || val === "") return 0;
  const s = String(val).trim().replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function onlyDigits(val?: string | null): string {
  return (val || "").replace(/\D/g, "");
}

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function normalizeState(uf?: string | null, ibgeCode?: string | null): State | undefined {
  const clean = (uf || "").trim().toUpperCase();
  if (VALID_STATES.has(clean)) return clean as State;
  const digits = onlyDigits(ibgeCode);
  if (digits.length >= 2) {
    const mapped = IBGE_UF_PREFIX[digits.slice(0, 2)];
    if (mapped && VALID_STATES.has(mapped)) return mapped;
  }
  return undefined;
}

function splitPhone(raw?: string | null): { ddd?: string; phone?: string } {
  const digits = onlyDigits(raw);
  if (!digits) return {};
  if (digits.length >= 10 && digits.length <= 11) {
    return { ddd: digits.slice(0, 2), phone: digits.slice(2) };
  }
  if (digits.length === 12 || digits.length === 13) {
    // Com DDI 55
    const local = digits.startsWith("55") ? digits.slice(2) : digits;
    if (local.length >= 10) {
      return { ddd: local.slice(0, 2), phone: local.slice(2) };
    }
  }
  return { phone: digits };
}

function parseDateSafe(raw?: string | null): string {
  if (!raw) return new Date().toISOString();
  const s = raw.trim();
  // YYYY-MM-DD (sem hora) -> usar meio-dia UTC para evitar deslocamento de fuso
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T12:00:00.000Z`).toISOString();
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString();
  return new Date().toISOString();
}

function normalizeIssRate(rawRate: number, baseAmount: number, issValue: number): number {
  if (rawRate <= 0) {
    if (baseAmount > 0 && issValue > 0) {
      return round2((issValue / baseAmount) * 100);
    }
    return 0;
  }
  // Em ABRASF 1.x a alíquota pode vir em fração decimal (ex: 0.02 para 2%, 0.05 para 5%)
  if (rawRate < 0.2 && baseAmount > 0 && issValue > 0) {
    const asFraction = Math.abs(baseAmount * rawRate - issValue);
    const asPercent = Math.abs((baseAmount * rawRate) / 100 - issValue);
    if (asFraction < asPercent) {
      return round2(rawRate * 100);
    }
  }
  return round2(rawRate);
}

function mapOperationNature(params: {
  tribIssqn?: string;
  exigibilidadeIss?: string;
  naturezaOperacao?: string;
  prestadorMun?: string;
  incidenciaMun?: string;
}): OperationNature {
  const { tribIssqn, exigibilidadeIss, naturezaOperacao, prestadorMun, incidenciaMun } = params;

  // Padrão Nacional (tribISSQN: 1=Tributável, 2=Imunidade, 3=Exportação, 4=Não Incidência)
  if (tribIssqn) {
    if (tribIssqn === "2") return "imune";
    if (tribIssqn === "4") return "isento";
  }

  // ABRASF 2.x (ExigibilidadeISS: 1=Exigível, 2=Não incidência, 3=Isenção, 4=Exportação, 5=Imunidade, 6=Suspensa Judicial, 7=Suspensa Adm)
  if (exigibilidadeIss) {
    if (exigibilidadeIss === "2" || exigibilidadeIss === "3") return "isento";
    if (exigibilidadeIss === "5") return "imune";
    if (exigibilidadeIss === "6") return "exigibilidade_suspensa_judicial";
    if (exigibilidadeIss === "7") return "exigibilidade_suspensa_administrativa";
  }

  // ABRASF 1.x (NaturezaOperacao: 1=Tributação no município, 2=Fora, 3=Isenção, 4=Imune, 5=Suspensa Judicial, 6=Suspensa Adm)
  if (naturezaOperacao) {
    if (naturezaOperacao === "2") return "tributacao_fora_do_municipio";
    if (naturezaOperacao === "3") return "isento";
    if (naturezaOperacao === "4") return "imune";
    if (naturezaOperacao === "5") return "exigibilidade_suspensa_judicial";
    if (naturezaOperacao === "6") return "exigibilidade_suspensa_administrativa";
  }

  if (
    prestadorMun &&
    incidenciaMun &&
    onlyDigits(prestadorMun) !== onlyDigits(incidenciaMun)
  ) {
    return "tributacao_fora_do_municipio";
  }

  return "tributacao_no_municipio";
}

function normalizeServiceCode(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "0403";
  // Se vier 6 dígitos do Padrão Nacional (ex: 040301 -> 0403 ou manter dígitos)
  const digits = clean.replace(/\D/g, "");
  if (digits.length === 6 && digits.endsWith("01")) {
    return digits.slice(0, 4);
  }
  return digits || clean;
}

/**
 * Converte um XML no Padrão Nacional (<NFSe><infNFSe>...) para ImportedNfseRecord.
 */
function buildFromNacionalXml(rawXml: string, isCancelled = false): ImportedNfseRecord | null {
  // Normaliza tag raiz caso venha com prefixo (ex: <s01:Nfse>) ou embrulhada em <CompNfse>
  const nfseMatch = rawXml.match(/<(?:\w+:)?NFSe\b[^>]*>[\s\S]*?<\/(?:\w+:)?NFSe>/i);
  const normalizedXml = nfseMatch
    ? nfseMatch[0]
        .replace(/<(?:\w+:)?NFSe\b/i, "<NFSe")
        .replace(/<\/(?:\w+:)?NFSe>/i, "</NFSe>")
    : rawXml;

  const p = parseAuthorizedNfseXml(normalizedXml);
  if (!p || !p.nfseNumber) return null;

  const prestadorCnpj = onlyDigits(p.prestadorCnpj);
  const tomadorDoc = onlyDigits(p.tomadorDocument);
  const tomadorDocType: "cnpj" | "cpf" = tomadorDoc.length === 11 ? "cpf" : "cnpj";

  const serviceValue = round2(p.serviceValue || 0);
  const baseAmount = round2(p.bcIssqn ?? serviceValue);
  const issValue = round2(p.issValue ?? 0);
  const issRate = normalizeIssRate(p.issRate ?? 0, baseAmount, issValue);
  // tpRetISSQN: 1 = Não Retido, 2 = Retido pelo Tomador, 3 = Retido pelo Intermediário
  const issRetained = p.tpRetISSQN === "2" || p.tpRetISSQN === "3";

  const inss = round2(p.vRetCP ?? 0);
  const irpj = round2(p.vRetIRRF ?? 0);
  const rawCsll = round2(p.vRetCSLL ?? 0);

  // No Padrão Nacional (NT 007), quando tpRetPisCofins indica retenção (3, 4, 5, 6, 7, 9),
  // o campo vRetCSLL pode vir consolidado com PIS + COFINS + CSLL (CSRF 4,65%).
  // Detectamos isso comparando com vTotalRet para separar a CSLL pura sem duplicar PIS/COFINS.
  const pisRetainedByCode = Boolean(
    p.tpRetPisCofins && ["1", "3", "4", "5", "9"].includes(p.tpRetPisCofins)
  );
  const cofinsRetainedByCode = Boolean(
    p.tpRetPisCofins && ["1", "3", "4", "6", "7"].includes(p.tpRetPisCofins)
  );
  const pis = pisRetainedByCode ? round2(p.vPis ?? 0) : 0;
  const cofins = cofinsRetainedByCode ? round2(p.vCofins ?? 0) : 0;

  const totalRetencoesXml = round2(p.totalRetencoes ?? 0);
  const totalFedRetXml = issRetained
    ? round2(Math.max(0, totalRetencoesXml - issValue))
    : totalRetencoesXml;

  let csll = rawCsll;
  if (
    rawCsll > 0 &&
    (pis > 0 || cofins > 0) &&
    totalFedRetXml > 0 &&
    Math.abs(round2(inss + irpj + rawCsll) - totalFedRetXml) <= 0.05 &&
    round2(inss + irpj + rawCsll + pis + cofins) > totalFedRetXml + 0.05
  ) {
    // vRetCSLL já inclui PIS e/ou COFINS -> separar a parcela pura de CSLL
    csll = round2(Math.max(0, rawCsll - pis - cofins));
  }

  const sumKnownRetentions = round2(inss + irpj + csll + cofins + pis);
  const totalRetentions =
    sumKnownRetentions > 0 ? sumKnownRetentions : totalFedRetXml;

  const otherRetentions = round2(Math.max(0, totalRetentions - sumKnownRetentions));

  const netValue =
    p.netValue > 0
      ? round2(p.netValue)
      : round2(serviceValue - totalRetentions - (issRetained ? issValue : 0));

  const { ddd, phone } = splitPhone(p.tomadorFone);
  const tomadorState = normalizeState(undefined, p.tomadorEnd?.cMun);
  const serviceMunCode = onlyDigits(p.cLocPrestacao || p.cLocIncid || p.prestadorEnd?.cMun);
  const serviceUf = normalizeState(undefined, serviceMunCode) || "PE";

  const issueDate = parseDateSafe(p.competenceDate || p.dhEmiDps || p.dhProc);
  const cancelledByStat = p.cStat === "101" || p.cStat === "102";

  return {
    format: "NACIONAL",
    nfseNumber: p.nfseNumber,
    accessKey: p.accessKey || undefined,
    environment: p.tpAmb === "2" ? "homologacao" : "producao",
    isCancelled: isCancelled || cancelledByStat,
    issueDate,
    competenceDate: p.competenceDate,
    rpsNumber: p.dpsNumber,
    rpsSeries: p.dpsSeries,
    rpsDate: p.dhEmiDps ? parseDateSafe(p.dhEmiDps) : undefined,

    prestadorCnpj,
    prestadorNome: p.prestadorNome,
    prestadorIm: p.prestadorIm,

    tomadorDocument: tomadorDoc,
    tomadorDocType,
    tomadorNome: p.tomadorNome || "Tomador não identificado",
    tomadorIm: p.tomadorIm,
    tomadorEmail: p.tomadorEmail,
    tomadorDdd: ddd,
    tomadorPhone: phone,
    tomadorAddress: p.tomadorEnd
      ? {
          street: p.tomadorEnd.xLgr,
          number: p.tomadorEnd.nro,
          complement: p.tomadorEnd.xCpl,
          neighborhood: p.tomadorEnd.xBairro,
          cep: onlyDigits(p.tomadorEnd.cep),
          municipalityCode: onlyDigits(p.tomadorEnd.cMun),
          state: tomadorState,
        }
      : undefined,

    serviceCode: normalizeServiceCode(p.cTribNac || p.cTribMun),
    serviceDescription: p.xTribNac || p.serviceDescription,
    serviceMunicipalityCode: serviceMunCode || undefined,
    serviceMunicipalityName: p.xLocPrestacao || p.xLocIncid,
    serviceLocation: serviceUf,
    operationNature: mapOperationNature({
      tribIssqn: p.tribISSQN,
      prestadorMun: p.prestadorEnd?.cMun,
      incidenciaMun: p.cLocIncid,
    }),
    observations: p.serviceDescription || p.xInfComp,

    serviceValue,
    baseAmount,
    issRate,
    issValue,
    issRetained,

    inss,
    irpj,
    csll,
    cofins,
    pis,
    otherRetentions,
    totalRetentions,
    netValue,

    rawXml: normalizedXml,
  };
}

/**
 * Converte um nó <InfNfse> no padrão ABRASF (1.x / 2.02 / 2.03 / 2.04) para ImportedNfseRecord.
 */
function buildFromAbrasfInfNfse(
  infNfse: Record<string, unknown>,
  rawXml: string,
  isCancelled = false
): ImportedNfseRecord | null {
  const nfseNumber = toStr(infNfse.Numero);
  if (!nfseNumber) return null;

  const verificationCode = toStr(infNfse.CodigoVerificacao);
  const accessKey =
    toStr(infNfse.ADNChave) ||
    toStr(infNfse.ChaveAcesso) ||
    toStr(infNfse["@_Id"]) ||
    undefined;

  // ABRASF 2.x encapsula dados em DeclaracaoPrestacaoServico -> InfDeclaracaoPrestacaoServico
  const decl = infNfse.DeclaracaoPrestacaoServico as Record<string, unknown> | undefined;
  const infDecl = (decl?.InfDeclaracaoPrestacaoServico ??
    infNfse.InfDeclaracaoPrestacaoServico ??
    infNfse) as Record<string, unknown>;

  const rps = (infDecl.Rps ?? infNfse.IdentificacaoRps) as Record<string, unknown> | undefined;
  const idRps = (rps?.IdentificacaoRps ?? rps) as Record<string, unknown> | undefined;

  // Prestador
  const prestadorServ = (infNfse.PrestadorServico ??
    infDecl.Prestador) as Record<string, unknown> | undefined;
  const idPrestador = (prestadorServ?.IdentificacaoPrestador ??
    infDecl.Prestador) as Record<string, unknown> | undefined;
  const prestadorCpfCnpj = (idPrestador?.CpfCnpj ?? idPrestador) as
    | Record<string, unknown>
    | undefined;
  const prestadorCnpj = onlyDigits(
    toStr(prestadorCpfCnpj?.Cnpj ?? prestadorCpfCnpj?.Cpf ?? idPrestador?.Cnpj)
  );
  const prestadorNome = toStr(prestadorServ?.RazaoSocial ?? prestadorServ?.NomeFantasia);
  const prestadorIm = toStr(idPrestador?.InscricaoMunicipal);
  const prestadorEnd = prestadorServ?.Endereco as Record<string, unknown> | undefined;
  const prestadorMun = toStr(prestadorEnd?.CodigoMunicipio);

  // Tomador
  const tomador = (infDecl.Tomador ??
    infDecl.TomadorServico ??
    infNfse.TomadorServico ??
    infNfse.Tomador) as Record<string, unknown> | undefined;
  const idTomador = tomador?.IdentificacaoTomador as Record<string, unknown> | undefined;
  const tomadorCpfCnpj = (idTomador?.CpfCnpj ?? idTomador) as
    | Record<string, unknown>
    | undefined;
  const tomadorDoc = onlyDigits(
    toStr(tomadorCpfCnpj?.Cnpj ?? tomadorCpfCnpj?.Cpf ?? idTomador?.Cnpj ?? idTomador?.Cpf)
  );
  const tomadorDocType: "cnpj" | "cpf" = tomadorDoc.length === 11 ? "cpf" : "cnpj";
  const tomadorNome =
    toStr(tomador?.RazaoSocial ?? tomador?.NomeFantasia) || "Tomador não identificado";
  const tomadorIm = toStr(idTomador?.InscricaoMunicipal);
  const tomadorContato = tomador?.Contato as Record<string, unknown> | undefined;
  const tomadorEnd = tomador?.Endereco as Record<string, unknown> | undefined;
  const { ddd, phone } = splitPhone(toStr(tomadorContato?.Telefone));

  // Serviço & Valores
  const servico = (infDecl.Servico ?? infNfse.Servico) as Record<string, unknown> | undefined;
  const valoresServ = (servico?.Valores ?? {}) as Record<string, unknown>;
  const valoresNfse = (infNfse.ValoresNfse ?? {}) as Record<string, unknown>;

  const serviceValue = round2(
    toNum(valoresServ.ValorServicos) || toNum(valoresNfse.BaseCalculo) || toNum(valoresNfse.ValorLiquidoNfse)
  );
  const baseAmount = round2(
    toNum(valoresNfse.BaseCalculo) || toNum(valoresServ.BaseCalculo) || serviceValue
  );
  const issValue = round2(toNum(valoresNfse.ValorIss) || toNum(valoresServ.ValorIss));
  const rawIssRate = toNum(valoresNfse.Aliquota) || toNum(valoresServ.Aliquota);
  const issRate = normalizeIssRate(rawIssRate, baseAmount, issValue);

  const issRetidoTag = toStr(servico?.IssRetido ?? valoresServ.IssRetido);
  const issRetained =
    issRetidoTag === "1" ||
    issRetidoTag?.toLowerCase() === "true" ||
    issRetidoTag?.toLowerCase() === "sim" ||
    toNum(valoresServ.ValorIssRetido) > 0;

  const pis = round2(toNum(valoresServ.ValorPis));
  const cofins = round2(toNum(valoresServ.ValorCofins));
  const inss = round2(toNum(valoresServ.ValorInss));
  const irpj = round2(toNum(valoresServ.ValorIr));
  const csll = round2(toNum(valoresServ.ValorCsll));
  const otherRetentions = round2(toNum(valoresServ.OutrasRetencoes));
  const totalRetentions = round2(pis + cofins + inss + irpj + csll + otherRetentions);

  const netFromXml = toNum(valoresNfse.ValorLiquidoNfse) || toNum(valoresServ.ValorLiquidoNfse);
  const netValue =
    netFromXml > 0
      ? round2(netFromXml)
      : round2(serviceValue - totalRetentions - (issRetained ? issValue : 0));

  const issueDate = parseDateSafe(
    toStr(infNfse.DataEmissao) || toStr(infDecl.Competencia) || toStr(infNfse.Competencia)
  );
  const competenceDate = toStr(infDecl.Competencia ?? infNfse.Competencia);

  const orgaoGerador = infNfse.OrgaoGerador as Record<string, unknown> | undefined;
  const serviceMunCode = onlyDigits(
    toStr(
      servico?.CodigoMunicipio ??
        servico?.MunicipioIncidencia ??
        orgaoGerador?.CodigoMunicipio ??
        prestadorMun
    )
  );
  const serviceUf =
    normalizeState(toStr(orgaoGerador?.Uf ?? prestadorEnd?.Uf), serviceMunCode) || "PE";

  const tomadorMunCode = onlyDigits(toStr(tomadorEnd?.CodigoMunicipio));
  const tomadorState = normalizeState(toStr(tomadorEnd?.Uf), tomadorMunCode);

  const rawServiceCode =
    toStr(servico?.ItemListaServico) ||
    toStr(servico?.CodigoTributacaoMunicipio) ||
    toStr(servico?.CodigoCnae);
  const discriminacao = toStr(servico?.Discriminacao);

  return {
    format: "ABRASF",
    nfseNumber,
    accessKey,
    verificationCode,
    environment: "producao",
    isCancelled,
    issueDate,
    competenceDate,
    rpsNumber: toStr(idRps?.Numero),
    rpsSeries: toStr(idRps?.Serie),
    rpsDate: toStr(rps?.DataEmissao) ? parseDateSafe(toStr(rps?.DataEmissao)) : undefined,

    prestadorCnpj,
    prestadorNome,
    prestadorIm,

    tomadorDocument: tomadorDoc,
    tomadorDocType,
    tomadorNome,
    tomadorFantasyName: toStr(tomador?.NomeFantasia),
    tomadorIm,
    tomadorEmail: toStr(tomadorContato?.Email),
    tomadorDdd: ddd,
    tomadorPhone: phone,
    tomadorAddress: tomadorEnd
      ? {
          street: toStr(tomadorEnd.Endereco),
          number: toStr(tomadorEnd.Numero),
          complement: toStr(tomadorEnd.Complemento),
          neighborhood: toStr(tomadorEnd.Bairro),
          city: toStr(tomadorEnd.Cidade),
          cep: onlyDigits(toStr(tomadorEnd.Cep)),
          municipalityCode: tomadorMunCode || undefined,
          state: tomadorState,
        }
      : undefined,

    serviceCode: normalizeServiceCode(rawServiceCode),
    serviceDescription: discriminacao,
    serviceMunicipalityCode: serviceMunCode || undefined,
    serviceLocation: serviceUf,
    operationNature: mapOperationNature({
      exigibilidadeIss: toStr(servico?.ExigibilidadeISS),
      naturezaOperacao: toStr(infNfse.NaturezaOperacao ?? infDecl.NaturezaOperacao),
      prestadorMun,
      incidenciaMun: toStr(servico?.MunicipioIncidencia),
    }),
    observations: discriminacao,

    serviceValue,
    baseAmount,
    issRate,
    issValue,
    issRetained,

    inss,
    irpj,
    csll,
    cofins,
    pis,
    otherRetentions,
    totalRetentions,
    netValue,

    rawXml,
  };
}

/**
 * Faz o parse de um arquivo XML de NFS-e (Padrão Nacional ou ABRASF, unitário ou em lote).
 * Retorna um array de ImportedNfseRecord encontrados no XML.
 */
export function parseNfseImportXml(xmlContent: string): ImportedNfseRecord[] {
  const cleaned = xmlContent.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  let parsed: Record<string, unknown>;
  try {
    parsed = xmlParser.parse(cleaned) as Record<string, unknown>;
  } catch {
    return [];
  }

  // Desembrulha SOAP Envelope se houver
  const env = parsed.Envelope as Record<string, unknown> | undefined;
  const body = (env?.Body as Record<string, unknown> | undefined) ?? parsed;

  // 1. Caso direto: Padrão Nacional <NFSe><infNFSe>...
  const directNfse = (body.NFSe ?? body.Nfse) as Record<string, unknown> | undefined;
  if (directNfse?.infNFSe) {
    const rec = buildFromNacionalXml(cleaned, false);
    return rec ? [rec] : [];
  }
  if (directNfse?.InfNfse) {
    const rec = buildFromAbrasfInfNfse(
      directNfse.InfNfse as Record<string, unknown>,
      cleaned,
      false
    );
    return rec ? [rec] : [];
  }

  // 2. Caso embrulhado em CompNfse / ListaNfse / ConsultarNfseResposta / GerarNfseResposta
  const results: ImportedNfseRecord[] = [];
  const possibleRoots: Record<string, unknown>[] = [body];

  for (const key of Object.keys(body)) {
    const val = body[key];
    if (val && typeof val === "object" && !Array.isArray(val)) {
      possibleRoots.push(val as Record<string, unknown>);
    }
  }

  const compNodes: Record<string, unknown>[] = [];
  for (const r of possibleRoots) {
    if (r.CompNfse) {
      compNodes.push(
        ...toArray<Record<string, unknown>>(
          r.CompNfse as Record<string, unknown> | Record<string, unknown>[]
        )
      );
    }
    const lista = r.ListaNfse as Record<string, unknown> | undefined;
    if (lista?.CompNfse) {
      compNodes.push(
        ...toArray<Record<string, unknown>>(
          lista.CompNfse as Record<string, unknown> | Record<string, unknown>[]
        )
      );
    }
    if (lista?.Nfse || lista?.NFSe) {
      for (const n of toArray<Record<string, unknown>>(
        (lista.Nfse ?? lista.NFSe) as
          | Record<string, unknown>
          | Record<string, unknown>[]
      )) {
        compNodes.push({ Nfse: n });
      }
    }
  }

  // Se houver múltiplos CompNfse no mesmo arquivo, tentamos extrair o trecho XML de cada bloco
  const rawNfseBlocks =
    cleaned.match(/<(?:\w+:)?NFSe\b[^>]*>[\s\S]*?<\/(?:\w+:)?NFSe>/gi) ?? [];

  compNodes.forEach((comp, idx) => {
    const isCancelled = Boolean(comp.NfseCancelamento);
    const nfse = (comp.Nfse ?? comp.NFSe) as Record<string, unknown> | undefined;
    if (!nfse) return;

    if (nfse.infNFSe) {
      const blockXml = rawNfseBlocks[idx] ?? cleaned;
      const rec = buildFromNacionalXml(blockXml, isCancelled);
      if (rec) results.push(rec);
    } else if (nfse.InfNfse) {
      const rec = buildFromAbrasfInfNfse(
        nfse.InfNfse as Record<string, unknown>,
        cleaned,
        isCancelled
      );
      if (rec) results.push(rec);
    }
  });

  return results;
}
