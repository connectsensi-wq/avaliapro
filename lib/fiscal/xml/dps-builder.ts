import { DOMParser } from "@xmldom/xmldom";
import type {
  NfseEnvironment,
  SimplesNationalRegime,
} from "@/lib/fiscal/types";
import { normalizeDocument } from "@/lib/fiscal/cnpj";
import { toTpAmb } from "@/lib/fiscal/endpoints";

export const NFSE_NAMESPACE = "http://www.sped.fazenda.gov.br/nfse";
export const APP_VER_APLIC = "NFSeNacional_1.0.0";

export interface DpsAddressInput {
  cMun: string;
  cep: string;
  xLgr: string;
  nro: string;
  xCpl?: string | null;
  xBairro: string;
}

export interface DpsSubstituicaoInput {
  chSubstda: string; // 50 chars
  cMotivo: "01" | "02" | "03" | "04" | "05" | "99";
  xMotivo?: string;
}

export interface DpsIbsCbsInput {
  finNFSe?: "0" | "1" | "2"; // 0 = Regular
  indFinal?: "0" | "1";
  cIndOp: string; // 6 digitos (Anexo VII)
  indDest?: "0" | "1"; // 0 = Tomador
  cst: string; // 3 digitos
  cClassTrib: string; // 6 digitos (Anexo VIII)
}

export interface DpsBuildInput {
  layoutVersion?: "1.01" | "1.00";
  environment: NfseEnvironment;
  verAplic?: string;
  dhEmi: Date;
  serie: string;
  nDPS: bigint | number;
  dCompet: Date;
  cLocEmi: string; // 7 digitos IBGE
  subst?: DpsSubstituicaoInput;
  prestador: {
    cnpj: string;
    im?: string | null;
    xNome?: string | null;
    end?: DpsAddressInput;
    fone?: string | null;
    email?: string | null;
    simplesRegime: SimplesNationalRegime;
    regApTribSN?: 1 | 2 | 3; // obrigatorio quando ME/EPP no Simples
    regEspTrib?: number; // 0 = Nenhum (padrao)
  };
  tomador?: {
    documentType: "CNPJ" | "CPF" | "NIF";
    documentNumber: string;
    im?: string | null;
    xNome: string;
    end?: DpsAddressInput;
    fone?: string | null;
    email?: string | null;
  };
  servico: {
    cLocPrestacao: string; // 7 digitos IBGE
    cTribNac: string; // 6 digitos (Anexo B)
    cTribMun?: string | null;
    xDescServ: string;
    cNBS?: string | null; // 9 digitos limpos
    cIntContrib?: string | null;
    xInfComp?: string | null;
  };
  valores: {
    vServ: number;
    descIncond?: number;
    descCond?: number;
    tribISSQN?: 1 | 2 | 3 | 4; // 1 = Operacao tributavel, 2 = Imunidade, 3 = Exportacao, 4 = Nao Incidencia
    cPaisResult?: string | null; // ISO2 quando Exportacao
    tpImunidade?: 0 | 1 | 2 | 3 | 4 | 5 | null; // quando Imunidade
    exigSusp?: {
      tpSusp: 1 | 2;
      nProcesso: string;
    } | null;
    bm?: {
      nBM: string;
      vRedBCBM?: number | null;
      pRedBCBM?: number | null;
    } | null;
    tpRetISSQN: 1 | 2 | 3; // 1 = Nao Retido, 2 = Retido pelo Tomador, 3 = Retido pelo Intermediario
    pAliq?: number | null; // percentual, ex: 2.00
    /**
     * Indica se o municipio de incidencia esta ATIVO/conveniado no Sistema Nacional NFS-e.
     * Regra E0617: quando opSimpNac=1 e true (padrao), <pAliq> nao deve ser enviada.
     */
    municipalityActiveInSn?: boolean;
    vRetCP?: number;
    vRetIRRF?: number;
    vRetCSLL?: number;
    piscofins?: {
      cst: string;
      vBCPisCofins: number;
      pAliqPis?: number;
      pAliqCofins?: number;
      vPis?: number;
      vCofins?: number;
      tpRetPisCofins: string;
    };
    pTotTribSN?: number; // para Simples Nacional
    totTrib?: {
      mode: 1 | 2 | 3 | 4;
      vTotTribFed?: number | null;
      vTotTribEst?: number | null;
      vTotTribMun?: number | null;
      pTotTribFed?: number | null;
      pTotTribEst?: number | null;
      pTotTribMun?: number | null;
      pTotTribSN?: number | null;
    };
  };
  ibscbs?: DpsIbsCbsInput;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tag(name: string, value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

function money(val: number): string {
  return val.toFixed(2);
}

/**
 * Formata data/hora no fuso oficial de Brasilia (-03:00), conforme TSDateTimeUTC do XSD.
 */
export function formatBrazilDateTime(date: Date): string {
  const brasiliaMs = date.getTime() - 3 * 60 * 60 * 1000;
  const d = new Date(brasiliaMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}-03:00`;
}

export function formatIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * Monta o identificador oficial da DPS (45 posicoes: "DPS" + 42 digitos):
 * "DPS" + cLocEmi(7) + tpInscrFed(1: 1=CPF, 2=CNPJ) + inscrFed(14) + serie(5) + nDPS(15)
 */
export function buildDpsId(params: {
  cLocEmi: string;
  documentNumber: string;
  serie: string;
  nDPS: bigint | number;
}): string {
  const mun = params.cLocEmi.replace(/\D/g, "").padStart(7, "0");
  const doc = normalizeDocument(params.documentNumber);
  const tpInscr = doc.length === 11 ? "1" : "2";
  const inscr = doc.padStart(14, "0");
  const serie = params.serie.replace(/\D/g, "").padStart(5, "0");
  const num = params.nDPS.toString().padStart(15, "0");
  return `DPS${mun}${tpInscr}${inscr}${serie}${num}`;
}

function mapOpSimpNac(regime: SimplesNationalRegime): "1" | "2" | "3" {
  switch (regime) {
    case "MEI":
      return "2";
    case "ME_EPP":
      return "3";
    default:
      return "1";
  }
}

function buildAddressXml(end?: DpsAddressInput): string {
  if (!end) return "";
  const cep = end.cep.replace(/\D/g, "").padStart(8, "0");
  const cMun = end.cMun.replace(/\D/g, "").padStart(7, "0");
  return `<end><endNac>${tag("cMun", cMun)}${tag("CEP", cep)}</endNac>${tag(
    "xLgr",
    end.xLgr
  )}${tag("nro", end.nro)}${tag("xCpl", end.xCpl)}${tag("xBairro", end.xBairro)}</end>`;
}

export function buildDpsXmlV101(input: DpsBuildInput): {
  dpsId: string;
  xml: string;
} {
  const version = input.layoutVersion ?? "1.01";
  const prestDoc = normalizeDocument(input.prestador.cnpj);
  const serieDigits = input.serie.replace(/\D/g, "").padStart(5, "0");
  const dpsId = buildDpsId({
    cLocEmi: input.cLocEmi,
    documentNumber: prestDoc,
    serie: serieDigits,
    nDPS: input.nDPS,
  });

  const opSimpNac = mapOpSimpNac(input.prestador.simplesRegime);
  const regApTribSN =
    opSimpNac === "3" ? String(input.prestador.regApTribSN ?? 1) : undefined;
  const regEspTrib = String(input.prestador.regEspTrib ?? 0);

  const substXml = input.subst
    ? `<subst>${tag("chSubstda", input.subst.chSubstda)}${tag(
        "cMotivo",
        input.subst.cMotivo
      )}${tag("xMotivo", input.subst.xMotivo)}</subst>`
    : "";

  // Regras Sefin Nacional (E0121 / E0128): quando tpEmit = 1 (o proprio prestador e o emitente),
  // <xNome> e <end> do prestador NAO devem ser informados na DPS (a Sefin preenche via base RFB).
  const prestXml = `<prest>${tag("CNPJ", prestDoc)}${tag(
    "IM",
    input.prestador.im
  )}${tag("fone", input.prestador.fone?.replace(/\D/g, ""))}${tag(
    "email",
    input.prestador.email
  )}<regTrib>${tag("opSimpNac", opSimpNac)}${tag("regApTribSN", regApTribSN)}${tag(
    "regEspTrib",
    regEspTrib
  )}</regTrib></prest>`;

  let tomaXml = "";
  if (input.tomador) {
    const docClean = normalizeDocument(input.tomador.documentNumber);
    const docTag =
      input.tomador.documentType === "CPF"
        ? tag("CPF", docClean)
        : input.tomador.documentType === "NIF"
          ? tag("NIF", docClean)
          : tag("CNPJ", docClean);
    const tomaImClean = input.tomador.im?.replace(/\D/g, "") || undefined;
    tomaXml = `<toma>${docTag}${tag("IM", tomaImClean)}${tag(
      "xNome",
      input.tomador.xNome
    )}${buildAddressXml(input.tomador.end)}${tag(
      "fone",
      input.tomador.fone?.replace(/\D/g, "")
    )}${tag("email", input.tomador.email)}</toma>`;
  }

  const cTribNac = input.servico.cTribNac.replace(/\D/g, "").padStart(6, "0");
  const cNBS = input.servico.cNBS
    ? input.servico.cNBS.replace(/\D/g, "").padStart(9, "0")
    : undefined;

  const infoComplXml = input.servico.xInfComp?.trim()
    ? `<infoCompl>${tag("xInfComp", input.servico.xInfComp.trim())}</infoCompl>`
    : "";

  const servXml = `<serv><locPrest>${tag(
    "cLocPrestacao",
    input.servico.cLocPrestacao.replace(/\D/g, "").padStart(7, "0")
  )}</locPrest><cServ>${tag("cTribNac", cTribNac)}${tag(
    "cTribMun",
    input.servico.cTribMun
  )}${tag("xDescServ", input.servico.xDescServ)}${tag("cNBS", cNBS)}${tag(
    "cIntContrib",
    input.servico.cIntContrib
  )}</cServ>${infoComplXml}</serv>`;

  const descXml =
    input.valores.descIncond || input.valores.descCond
      ? `<vDescCondIncond>${
          input.valores.descIncond ? tag("vDescIncond", money(input.valores.descIncond)) : ""
        }${
          input.valores.descCond ? tag("vDescCond", money(input.valores.descCond)) : ""
        }</vDescCondIncond>`
      : "";

  // Regras Sefin Nacional (E0617 / E0625):
  // - E0617: quando opSimpNac = 1 (Regime Normal) e o municipio de incidencia esta ATIVO no SN NFS-e,
  //   a tag <pAliq> NAO pode ser informada (a Sefin aplica a aliquota parametrizada pelo municipio).
  // - E0625: para MEI (opSimpNac = 2) ou ME/EPP com apuracao pelo SN (regApTribSN = 1)
  //   e ISS nao retido (tpRetISSQN = 1), a tag <pAliq> tambem nao deve ser informada.
  const municipalityActiveInSn = input.valores.municipalityActiveInSn ?? true;
  const shouldIncludePAliq =
    input.valores.pAliq !== null &&
    input.valores.pAliq !== undefined &&
    opSimpNac !== "2" &&
    !(opSimpNac === "1" && municipalityActiveInSn) &&
    !(opSimpNac === "3" && regApTribSN === "1" && input.valores.tpRetISSQN === 1);

  const tribIssqnVal = input.valores.tribISSQN ?? 1;
  const cPaisResultXml =
    tribIssqnVal === 3 && input.valores.cPaisResult
      ? tag("cPaisResult", input.valores.cPaisResult.trim().toUpperCase())
      : "";
  const tpImunidadeXml =
    tribIssqnVal === 2 && input.valores.tpImunidade
      ? tag("tpImunidade", input.valores.tpImunidade)
      : "";
  const exigSuspXml =
    input.valores.exigSusp && input.valores.exigSusp.nProcesso.trim()
      ? `<exigSusp>${tag("tpSusp", input.valores.exigSusp.tpSusp)}${tag(
          "nProcesso",
          input.valores.exigSusp.nProcesso.trim()
        )}</exigSusp>`
      : "";
  const bmXml =
    input.valores.bm && input.valores.bm.nBM.trim()
      ? `<BM>${tag("nBM", input.valores.bm.nBM.replace(/\D/g, ""))}${
          input.valores.bm.vRedBCBM && input.valores.bm.vRedBCBM > 0
            ? tag("vRedBCBM", money(input.valores.bm.vRedBCBM))
            : input.valores.bm.pRedBCBM && input.valores.bm.pRedBCBM > 0
              ? tag("pRedBCBM", input.valores.bm.pRedBCBM.toFixed(2))
              : ""
        }</BM>`
      : "";

  const tribMunXml = `<tribMun>${tag(
    "tribISSQN",
    tribIssqnVal
  )}${cPaisResultXml}${tpImunidadeXml}${exigSuspXml}${bmXml}${tag(
    "tpRetISSQN",
    input.valores.tpRetISSQN
  )}${
    shouldIncludePAliq && input.valores.pAliq !== null && input.valores.pAliq !== undefined
      ? tag("pAliq", input.valores.pAliq.toFixed(2))
      : ""
  }</tribMun>`;

  const pc = input.valores.piscofins;
  const pisCofinsXml = pc
    ? `<piscofins>${tag("CST", pc.cst)}${tag("vBCPisCofins", money(pc.vBCPisCofins))}${
        pc.pAliqPis !== undefined ? tag("pAliqPis", pc.pAliqPis.toFixed(2)) : ""
      }${
        pc.pAliqCofins !== undefined ? tag("pAliqCofins", pc.pAliqCofins.toFixed(2)) : ""
      }${pc.vPis !== undefined ? tag("vPis", money(pc.vPis)) : ""}${
        pc.vCofins !== undefined ? tag("vCofins", money(pc.vCofins)) : ""
      }${tag("tpRetPisCofins", pc.tpRetPisCofins)}</piscofins>`
    : "";

  const hasTribFed =
    Boolean(pisCofinsXml) ||
    Boolean(input.valores.vRetCP) ||
    Boolean(input.valores.vRetIRRF) ||
    Boolean(input.valores.vRetCSLL);
  const tribFedXml = hasTribFed
    ? `<tribFed>${pisCofinsXml}${
        input.valores.vRetCP ? tag("vRetCP", money(input.valores.vRetCP)) : ""
      }${
        input.valores.vRetIRRF ? tag("vRetIRRF", money(input.valores.vRetIRRF)) : ""
      }${
        input.valores.vRetCSLL ? tag("vRetCSLL", money(input.valores.vRetCSLL)) : ""
      }</tribFed>`
    : "";

  // Regra Sefin Nacional (E0712 / Lei 12.741/2012):
  // - ME/EPP (opSimpNac=3): obrigatorio <pTotTribSN>
  // - MEI (opSimpNac=2) ou modo 3: <indTotTrib>0</indTotTrib>
  // - Regime Normal (opSimpNac=1): <pTotTrib> (percentuais) ou <vTotTrib> (monetario)
  const tt = input.valores.totTrib;
  let totTribXml: string;
  if (opSimpNac === "3" || tt?.mode === 4) {
    const snRate = tt?.pTotTribSN ?? input.valores.pTotTribSN ?? input.valores.pAliq ?? 0;
    totTribXml = `<totTrib>${tag("pTotTribSN", snRate.toFixed(2))}</totTrib>`;
  } else if (opSimpNac === "2" || tt?.mode === 3) {
    totTribXml = `<totTrib><indTotTrib>0</indTotTrib></totTrib>`;
  } else if (tt?.mode === 1) {
    totTribXml = `<totTrib><vTotTrib>${tag(
      "vTotTribFed",
      money(tt.vTotTribFed ?? 0)
    )}${tag("vTotTribEst", money(tt.vTotTribEst ?? 0))}${tag(
      "vTotTribMun",
      money(tt.vTotTribMun ?? 0)
    )}</vTotTrib></totTrib>`;
  } else {
    totTribXml = `<totTrib><pTotTrib>${tag(
      "pTotTribFed",
      (tt?.pTotTribFed ?? 0).toFixed(2)
    )}${tag("pTotTribEst", (tt?.pTotTribEst ?? 0).toFixed(2))}${tag(
      "pTotTribMun",
      (tt?.pTotTribMun ?? input.valores.pAliq ?? 0).toFixed(2)
    )}</pTotTrib></totTrib>`;
  }

  const valoresXml = `<valores><vServPrest>${tag(
    "vServ",
    money(input.valores.vServ)
  )}</vServPrest>${descXml}<trib>${tribMunXml}${tribFedXml}${totTribXml}</trib></valores>`;

  let ibsCbsXml = "";
  if (input.ibscbs) {
    ibsCbsXml = `<IBSCBS>${tag("finNFSe", input.ibscbs.finNFSe ?? "0")}${tag(
      "indFinal",
      input.ibscbs.indFinal
    )}${tag("cIndOp", input.ibscbs.cIndOp.replace(/\D/g, "").padStart(6, "0"))}${tag(
      "indDest",
      input.ibscbs.indDest ?? "0"
    )}<valores><trib><gIBSCBS>${tag(
      "CST",
      input.ibscbs.cst.replace(/\D/g, "").padStart(3, "0")
    )}${tag(
      "cClassTrib",
      input.ibscbs.cClassTrib.replace(/\D/g, "").padStart(6, "0")
    )}</gIBSCBS></trib></valores></IBSCBS>`;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?><DPS xmlns="${NFSE_NAMESPACE}" versao="${version}"><infDPS Id="${dpsId}">${tag(
    "tpAmb",
    toTpAmb(input.environment)
  )}${tag("dhEmi", formatBrazilDateTime(input.dhEmi))}${tag(
    "verAplic",
    input.verAplic ?? APP_VER_APLIC
  )}${tag("serie", serieDigits)}${tag("nDPS", input.nDPS.toString())}${tag(
    "dCompet",
    formatIsoDate(input.dCompet)
  )}${tag("tpEmit", "1")}${tag(
    "cLocEmi",
    input.cLocEmi.replace(/\D/g, "").padStart(7, "0")
  )}${substXml}${prestXml}${tomaXml}${servXml}${valoresXml}${ibsCbsXml}</infDPS></DPS>`;

  return { dpsId, xml };
}

export interface StructuralValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validacao estrutural rapida contra regras de recepcao da DPS (RN_RECEPCAO_DPS / XSD v1.01):
 * - XML bem formado em UTF-8
 * - Sem prefixo de namespace na area de dados (previne erro E1228)
 * - Raiz DPS com namespace oficial e versao 1.00 ou 1.01
 * - Atributo infDPS/@Id no formato DPS + 42 digitos
 */
export function validateDpsXmlStructure(xml: string): StructuralValidationResult {
  const errors: string[] = [];

  if (!xml.includes('encoding="UTF-8"') && !xml.includes("encoding='UTF-8'")) {
    errors.push("Declaracao XML deve especificar encoding UTF-8 (E1229).");
  }

  if (/<[a-zA-Z0-9_-]+:DPS\b/.test(xml) || /<[a-zA-Z0-9_-]+:infDPS\b/.test(xml)) {
    errors.push("Uso de prefixo de namespace nao permitido na DPS (E1228).");
  }

  const parseErrors: string[] = [];
  const doc = new DOMParser({
    onError: (level, msg) => {
      if (level === "error" || level === "fatalError") {
        parseErrors.push(String(msg));
      }
    },
  }).parseFromString(xml, "text/xml");

  if (parseErrors.length > 0) {
    errors.push(`XML mal formado: ${parseErrors[0]}`);
    return { valid: false, errors };
  }

  const root = doc.documentElement;
  if (!root || root.localName !== "DPS") {
    errors.push("Elemento raiz deve ser <DPS>.");
  }
  if (root?.namespaceURI !== NFSE_NAMESPACE) {
    errors.push(`Namespace raiz deve ser ${NFSE_NAMESPACE}.`);
  }
  const versao = root?.getAttribute("versao");
  if (versao !== "1.01" && versao !== "1.00") {
    errors.push(`Atributo versao invalido: ${versao ?? "ausente"}.`);
  }

  const infDps = root?.getElementsByTagName("infDPS").item(0);
  if (!infDps) {
    errors.push("Elemento <infDPS> obrigatorio nao encontrado.");
  } else {
    const id = infDps.getAttribute("Id") ?? "";
    if (!/^DPS[0-9A-Z]{42}$/.test(id)) {
      errors.push(`infDPS/@Id fora do padrao DPS + 42 caracteres: ${id}`);
    }
    const requiredTags = [
      "tpAmb",
      "dhEmi",
      "verAplic",
      "serie",
      "nDPS",
      "dCompet",
      "tpEmit",
      "cLocEmi",
      "prest",
      "serv",
      "valores",
    ];
    for (const reqTag of requiredTags) {
      if (infDps.getElementsByTagName(reqTag).length === 0) {
        errors.push(`Tag obrigatoria <${reqTag}> ausente em <infDPS>.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
