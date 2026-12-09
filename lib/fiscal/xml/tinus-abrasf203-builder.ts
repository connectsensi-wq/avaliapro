import { XMLParser } from "fast-xml-parser";
import type { SimplesNationalRegime } from "@/lib/fiscal/types";
import { normalizeDocument } from "@/lib/fiscal/cnpj";
import { formatIsoDate } from "@/lib/fiscal/xml/dps-builder";

export const TINUS_SOAP_NS = "http://nfse.abrasf.org.br";
export const TINUS_ABRASF_NS = "http://www.abrasf.org.br/nfse.xsd";
export const TINUS_SPED_NS = "http://www.sped.fazenda.gov.br/nfse";

export type TinusOperation =
  | "GerarNfseEnvio"
  | "EnviarLoteRpsSincronoEnvio"
  | "EnviarLoteRpsEnvio"
  | "ConsultarLoteRpsEnvio"
  | "ConsultarNfseRpsEnvio"
  | "CancelarNfseEnvio";

export interface TinusRpsBuildInput {
  rpsNumber: bigint | number;
  rpsSeries: string;
  issueDate: Date;
  competenceDate: Date;
  prestador: {
    cnpj: string;
    im?: string | null;
    simplesRegime: SimplesNationalRegime;
    regEspTrib?: number | null; // 0 = Nenhum, 1..6
    regApTribSN?: 1 | 2 | 3;
  };
  tomador?: {
    documentType: "CNPJ" | "CPF" | "NIF";
    documentNumber: string;
    im?: string | null;
    xNome: string;
    end?: {
      xLgr: string;
      nro: string;
      xCpl?: string | null;
      xBairro: string;
      cMun: string;
      uf?: string | null;
      cep: string;
    };
    fone?: string | null;
    email?: string | null;
  };
  servico: {
    cTribNac: string; // 6 digitos -> convertido para LC116 XX.XX
    cTribMun?: string | null;
    cnae?: string | null;
    cNbs?: string | null;
    xDescServ: string;
    cLocPrestacao: string; // 7 digitos IBGE
    cMunIncidencia?: string; // 7 digitos IBGE
    tribIssqn?: 1 | 2 | 3 | 4; // 1=Tributavel, 2=Imunidade, 3=Exportacao, 4=Nao Incidencia
    exigSuspType?: 1 | 2 | null; // 1=Judicial, 2=Adm
    exigSuspProcess?: string | null;
  };
  valores: {
    vServ: number;
    vDeducoes?: number;
    descIncond?: number;
    descCond?: number;
    issRetained: boolean;
    issRate?: number | null;
    vPis?: number;
    vCofins?: number;
    vInss?: number;
    vIr?: number;
    vCsll?: number;
    pAliqPis?: number;
    pAliqCofins?: number;
    vBcPisCofins?: number;
    tpRetPisCofins?: string;
    cstPisCofins?: string;
    valTotTributos?: number;
  };
  ibscbs?: {
    finNFSe?: "0" | "1" | "2";
    indFinal?: "0" | "1";
    cIndOp: string;
    indDest?: "0" | "1";
    cst: string;
    cClassTrib: string;
    cLocalidadeIncid?: string; // ex: "2924009" (IBGE 7 digitos)
    xLocalidadeIncid?: string; // ex: "PAULO AFONSO" ou "OLINDA/PE"
  };
}

export interface TinusCancelInput {
  nfseNumber: string;
  prestadorCnpj: string;
  prestadorIm?: string | null;
  municipalityCode: string;
  codigoCancelamento: "1" | "2" | "3" | "4" | "5";
  adnChave?: string | null;
  adnCodMotivo: "1" | "2" | "9";
  adnMotivo: string;
}

export interface TinusParsedMessage {
  codigo: string;
  descricao: string;
  complemento?: string;
}

export interface TinusParsedResponse {
  ok: boolean;
  outputXml: string;
  nfseXml?: string;
  nfseNumber?: string;
  verificationCode?: string;
  accessKey?: string;
  dhEmissao?: string;
  issValue?: number;
  issRate?: number;
  netValue?: number;
  cancelled?: boolean;
  errors: TinusParsedMessage[];
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function unescapeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function tag(name: string, value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

function money(val: number): string {
  return val.toFixed(2);
}

/**
 * Converte cTribNac (6 digitos, ex: 040803) para ItemListaServico LC 116 (ex: 04.08).
 * Na TINUS Olinda (WSNFSE203), ItemListaServico usa 4 digitos (XX.XX) e o desdobramento
 * nacional de 6 digitos (ex: 040803) deve ir em CodigoTributacaoMunicipio.
 */
export function cTribNacToLc116(cTribNac: string): string {
  const clean = cTribNac.replace(/\D/g, "").padStart(6, "0");
  return `${clean.slice(0, 2)}.${clean.slice(2, 4)}`;
}

/**
 * Mapeia tributacao ISSQN / suspensao para ExigibilidadeISS ABRASF 2.03:
 * 1=Exigivel, 2=Nao incidencia, 3=Isencao, 4=Exportacao, 5=Imunidade,
 * 6=Suspensa decisao judicial, 7=Suspensa processo administrativo.
 */
function mapExigibilidadeIss(params: {
  tribIssqn?: 1 | 2 | 3 | 4;
  exigSuspType?: 1 | 2 | null;
}): string {
  if (params.exigSuspType === 1) return "6";
  if (params.exigSuspType === 2) return "7";
  if (params.tribIssqn === 4) return "2";
  if (params.tribIssqn === 3) return "4";
  if (params.tribIssqn === 2) return "5";
  return "1";
}

function buildCpfCnpjXml(docType: "CNPJ" | "CPF" | "NIF", docNumber: string): string {
  const clean = normalizeDocument(docNumber);
  if (docType === "CPF" || clean.length === 11) {
    return `<CpfCnpj>${tag("Cpf", clean)}</CpfCnpj>`;
  }
  return `<CpfCnpj>${tag("Cnpj", clean)}</CpfCnpj>`;
}

/**
 * Gera o XML interno do GerarNfseEnvio (ABRASF 2.03 TINUS Olinda) pronto para assinatura
 * XMLDSIG Enveloped na tag <InfDeclaracaoPrestacaoServico>.
 */
export function buildTinusGerarNfseXml(input: TinusRpsBuildInput): {
  rpsId: string;
  xml: string;
} {
  const prestCnpj = normalizeDocument(input.prestador.cnpj);
  const prestIm = input.prestador.im?.replace(/\D/g, "") ?? "";
  const rpsNumStr = input.rpsNumber.toString();
  const serieClean = input.rpsSeries.replace(/[^0-9A-Za-z]/g, "").slice(0, 5) || "1";
  const rpsId = `RPS_${prestCnpj}_${serieClean}_${rpsNumStr}`;

  const isSimples =
    input.prestador.simplesRegime === "ME_EPP" ||
    input.prestador.simplesRegime === "MEI";

  const cTribNacClean = input.servico.cTribNac.replace(/\D/g, "").padStart(6, "0");
  const itemLc116 = cTribNacToLc116(cTribNacClean);
  const cnaeDigits = input.servico.cnae?.replace(/\D/g, "") || "";
  // Na TINUS Olinda (WSNFSE203), quando c_trib_mun está vazio ou "000", envia o cTribNac de 6 dígitos
  // (ex: 040803 Fonoaudiologia, 040802 Fisioterapia) em CodigoTributacaoMunicipio para distinguir o subitem.
  const explicitTribMun = input.servico.cTribMun?.trim();
  const codTribMun =
    explicitTribMun && explicitTribMun !== "000"
      ? explicitTribMun
      : cTribNacClean;
  const cNbsClean = input.servico.cNbs?.replace(/\D/g, "").slice(0, 9) || undefined;
  const cMunPrest = input.servico.cLocPrestacao.replace(/\D/g, "").padStart(7, "0");
  const cMunIncid = (input.servico.cMunIncidencia || cMunPrest)
    .replace(/\D/g, "")
    .padStart(7, "0");

  const v = input.valores;
  const issRateVal =
    v.issRate !== null && v.issRate !== undefined && v.issRate > 0 ? v.issRate : undefined;
  const valorIss =
    issRateVal !== undefined
      ? Math.round(v.vServ * (issRateVal / 100) * 100) / 100
      : undefined;

  const valoresXml = `<Valores>${tag("ValorServicos", money(v.vServ))}${
    v.vDeducoes && v.vDeducoes > 0 ? tag("ValorDeducoes", money(v.vDeducoes)) : ""
  }${v.vPis && v.vPis > 0 ? tag("ValorPis", money(v.vPis)) : ""}${
    v.vCofins && v.vCofins > 0 ? tag("ValorCofins", money(v.vCofins)) : ""
  }${v.vInss && v.vInss > 0 ? tag("ValorInss", money(v.vInss)) : ""}${
    v.vIr && v.vIr > 0 ? tag("ValorIr", money(v.vIr)) : ""
  }${v.vCsll && v.vCsll > 0 ? tag("ValorCsll", money(v.vCsll)) : ""}${
    v.valTotTributos && v.valTotTributos > 0
      ? tag("ValTotTributos", money(v.valTotTributos))
      : ""
  }${valorIss !== undefined ? tag("ValorIss", money(valorIss)) : ""}${
    issRateVal !== undefined ? tag("Aliquota", issRateVal.toFixed(2)) : ""
  }${
    v.descIncond && v.descIncond > 0
      ? tag("DescontoIncondicionado", money(v.descIncond))
      : ""
  }${
    v.descCond && v.descCond > 0 ? tag("DescontoCondicionado", money(v.descCond)) : ""
  }${
    v.pAliqPis !== undefined && v.pAliqPis > 0
      ? tag("AliquotaPis", v.pAliqPis.toFixed(2))
      : ""
  }${
    v.pAliqCofins !== undefined && v.pAliqCofins > 0
      ? tag("AliquotaCofins", v.pAliqCofins.toFixed(2))
      : ""
  }${
    v.vBcPisCofins !== undefined && v.vBcPisCofins > 0
      ? tag("ValorBaseCalculoPisCofins", money(v.vBcPisCofins))
      : ""
  }${tag("tpRetPisCofins", v.tpRetPisCofins)}${tag(
    "CSTPisCofins",
    v.cstPisCofins
  )}</Valores>`;

  const servicoXml = `<Servico>${valoresXml}${tag(
    "IssRetido",
    v.issRetained ? "1" : "2"
  )}${v.issRetained ? tag("ResponsavelRetencao", "1") : ""}${tag(
    "ItemListaServico",
    itemLc116
  )}${cnaeDigits ? tag("CodigoCnae", Number(cnaeDigits)) : ""}${tag(
    "CodigoTributacaoMunicipio",
    codTribMun
  )}${tag("CodigoNbs", cNbsClean)}${tag(
    "Discriminacao",
    input.servico.xDescServ.slice(0, 2000)
  )}${tag("CodigoMunicipio", cMunPrest)}${tag(
    "ExigibilidadeISS",
    mapExigibilidadeIss({
      tribIssqn: input.servico.tribIssqn,
      exigSuspType: input.servico.exigSuspType,
    })
  )}${tag("MunicipioIncidencia", cMunIncid)}${tag(
    "NumeroProcesso",
    input.servico.exigSuspProcess
  )}</Servico>`;

  const prestadorXml = `<Prestador>${buildCpfCnpjXml("CNPJ", prestCnpj)}${tag(
    "InscricaoMunicipal",
    prestIm
  )}</Prestador>`;

  let tomadorXml = "";
  if (input.tomador) {
    const t = input.tomador;
    const tIm = t.im?.replace(/\D/g, "") || undefined;
    const idTomadorXml =
      t.documentType === "NIF"
        ? tag("NifTomador", t.documentNumber)
        : `<IdentificacaoTomador>${buildCpfCnpjXml(t.documentType, t.documentNumber)}${tag(
            "InscricaoMunicipal",
            tIm
          )}</IdentificacaoTomador>`;

    const endXml = t.end
      ? `<Endereco>${tag("Endereco", t.end.xLgr.slice(0, 125))}${tag(
          "Numero",
          t.end.nro.slice(0, 60)
        )}${tag("Complemento", t.end.xCpl?.slice(0, 156))}${tag(
          "Bairro",
          t.end.xBairro.slice(0, 60)
        )}${tag("CodigoMunicipio", t.end.cMun.replace(/\D/g, "").padStart(7, "0"))}${tag(
          "Uf",
          t.end.uf?.toUpperCase()
        )}${tag("Cep", t.end.cep.replace(/\D/g, "").padStart(8, "0"))}</Endereco>`
      : "";

    const foneClean = t.fone?.replace(/\D/g, "");
    const contatoXml =
      (foneClean && foneClean.length >= 6) || t.email
        ? `<Contato>${
            foneClean && foneClean.length >= 6 ? tag("Telefone", foneClean.slice(0, 20)) : ""
          }${tag("Email", t.email?.slice(0, 80))}</Contato>`
        : "";

    tomadorXml = `<Tomador>${idTomadorXml}${tag(
      "RazaoSocial",
      t.xNome.slice(0, 150)
    )}${endXml}${contatoXml}</Tomador>`;
  }

  const regEspXml =
    input.prestador.regEspTrib && input.prestador.regEspTrib >= 1 && input.prestador.regEspTrib <= 6
      ? tag("RegimeEspecialTributacao", input.prestador.regEspTrib)
      : "";

  const regApSnXml =
    input.prestador.simplesRegime === "ME_EPP"
      ? tag("regApTribSN", input.prestador.regApTribSN ?? 1)
      : "";

  let ibsCbsXml = "";
  let ibsCbsNfseXml = "";
  if (input.ibscbs) {
    const cstClean = input.ibscbs.cst.replace(/\D/g, "").padStart(3, "0");
    const cClassClean = input.ibscbs.cClassTrib.replace(/\D/g, "").padStart(6, "0");

    ibsCbsXml = `<IBSCBS>${tag("finNFSe", input.ibscbs.finNFSe ?? "0")}${tag(
      "indFinal",
      input.ibscbs.indFinal
    )}${tag("cIndOp", input.ibscbs.cIndOp.replace(/\D/g, "").padStart(6, "0"))}${tag(
      "indDest",
      input.ibscbs.indDest ?? "0"
    )}<valores><trib><gIBSCBS>${tag("CST", cstClean)}${tag(
      "cClassTrib",
      cClassClean
    )}</gIBSCBS></trib></valores></IBSCBS>`;

    // Regra E1515 + E1530 (NT 009 / LC 214/2025):
    // - Grupo irmao <IBSCBS> (TCRTCIBSCBS) dentro de <Rps> e obrigatorio na TINUS 2.03.
    // - vBC = vServ - vDeducoes - descIncond - vISSQN - vPIS - vCOFINS (em 2026; a partir de 2027 sem PIS/COFINS).
    // - Aliquotas teste RTC 2026: IBS UF 0.10%, IBS Mun 0.00%, CBS 0.90%.
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    const competenceYear = input.competenceDate.getUTCFullYear();
    const pisCofinsExcl =
      competenceYear <= 2026 ? (v.vPis ?? 0) + (v.vCofins ?? 0) : 0;
    const vBcIbs = round2(
      Math.max(
        0,
        v.vServ -
          (v.vDeducoes ?? 0) -
          (v.descIncond ?? 0) -
          (valorIss ?? 0) -
          pisCofinsExcl
      )
    );
    const pRed =
      cstClean === "200"
        ? cClassClean === "200052" || cClassClean === "200056"
          ? 30
          : 60
        : 0;
    const factor = 1 - pRed / 100;
    const pIbsUf = 0.1;
    const pIbsMun = 0.0;
    const pCbs = 0.9;
    const pAliqEfetUf = round2(pIbsUf * factor);
    const pAliqEfetMun = round2(pIbsMun * factor);
    const pAliqEfetCbs = round2(pCbs * factor);
    const vIbsUf = round2(vBcIbs * (pAliqEfetUf / 100));
    const vIbsMun = round2(vBcIbs * (pAliqEfetMun / 100));
    const vIbsTot = round2(vIbsUf + vIbsMun);
    const vCbs = round2(vBcIbs * (pAliqEfetCbs / 100));
    const cLocIncidIbs = (
      input.ibscbs.cLocalidadeIncid ||
      cMunPrest ||
      cMunIncid
    )
      .replace(/\D/g, "")
      .padStart(7, "0");
    const xLocIncid = (input.ibscbs.xLocalidadeIncid || "OLINDA/PE").toUpperCase();

    // Regra E1555 (NT 009): vTotNF = vLiq (em 2026); a partir de 2027 = vLiq + vCBS + vIBSTot.
    // Na TINUS Olinda (ABRASF 2.03 -> Padrão Nacional v1.01 / NT 007), ValorCsll (<vRetCSLL>) carrega
    // as Contribuições Sociais Retidas consolidadas (PIS + COFINS + CSLL = CSRF), de modo que
    // vTotalRet = ISS retido + INSS + IRRF + CSRF e vLiq = vServ - descontos - vTotalRet.
    const issRetVal = v.issRetained ? (valorIss ?? 0) : 0;
    const totalRet = round2(
      issRetVal +
        (v.vInss ?? 0) +
        (v.vIr ?? 0) +
        (v.vCsll ?? 0)
    );
    const vLiq = round2(
      Math.max(0, v.vServ - (v.descIncond ?? 0) - (v.descCond ?? 0) - totalRet)
    );
    const vTotNf =
      competenceYear <= 2026 ? vLiq : round2(vLiq + vCbs + vIbsTot);

    ibsCbsNfseXml = `<IBSCBS>${tag("cLocalidadeIncid", cLocIncidIbs)}${tag(
      "xLocalidadeIncid",
      xLocIncid
    )}<valores>${tag("vBC", money(vBcIbs))}<uf>${tag("pIBSUF", pIbsUf.toFixed(2))}${
      pRed > 0 ? tag("pRedAliqUF", pRed.toFixed(2)) : ""
    }${tag("pAliqEfetUF", pAliqEfetUf.toFixed(2))}</uf><mun>${tag(
      "pIBSMun",
      pIbsMun.toFixed(2)
    )}${pRed > 0 ? tag("pRedAliqMun", pRed.toFixed(2)) : ""}${tag(
      "pAliqEfetMun",
      pAliqEfetMun.toFixed(2)
    )}</mun><fed>${tag("pCBS", pCbs.toFixed(2))}${
      pRed > 0 ? tag("pRedAliqCBS", pRed.toFixed(2)) : ""
    }${tag("pAliqEfetCBS", pAliqEfetCbs.toFixed(2))}</fed></valores><totCIBS>${tag(
      "vTotNF",
      money(vTotNf)
    )}<gIBS>${tag("vIBSTot", money(vIbsTot))}<gIBSUFTot>${tag(
      "vIBSUF",
      money(vIbsUf)
    )}</gIBSUFTot><gIBSMunTot>${tag("vIBSMun", money(vIbsMun))}</gIBSMunTot></gIBS><gCBS>${tag(
      "vCBS",
      money(vCbs)
    )}</gCBS></totCIBS></IBSCBS>`;
  }

  const rpsInfXml = `<Rps><IdentificacaoRps>${tag("Numero", rpsNumStr)}${tag(
    "Serie",
    serieClean
  )}${tag("Tipo", "1")}</IdentificacaoRps>${tag(
    "DataEmissao",
    formatIsoDate(input.issueDate)
  )}${tag("Status", "1")}</Rps>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?><GerarNfseEnvio xmlns="${TINUS_ABRASF_NS}"><Rps><InfDeclaracaoPrestacaoServico Id="${rpsId}">${rpsInfXml}${tag(
    "Competencia",
    formatIsoDate(input.competenceDate)
  )}${servicoXml}${prestadorXml}${tomadorXml}${regEspXml}${tag(
    "OptanteSimplesNacional",
    isSimples ? "1" : "2"
  )}${tag("IncentivoFiscal", "2")}${regApSnXml}${ibsCbsXml}</InfDeclaracaoPrestacaoServico>${ibsCbsNfseXml}</Rps></GerarNfseEnvio>`;

  return { rpsId, xml };
}

/**
 * Gera o XML interno do CancelarNfseEnvio (ABRASF 2.03 TINUS Olinda) pronto para assinatura
 * XMLDSIG Enveloped na tag <InfPedidoCancelamento>.
 */
export function buildTinusCancelarNfseXml(input: TinusCancelInput): {
  cancelId: string;
  xml: string;
} {
  const cnpj = normalizeDocument(input.prestadorCnpj);
  const im = input.prestadorIm?.replace(/\D/g, "") || undefined;
  const numClean = input.nfseNumber.replace(/\D/g, "");
  const cancelId = `CANC_${cnpj}_${numClean}`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?><CancelarNfseEnvio xmlns="${TINUS_ABRASF_NS}"><Pedido><InfPedidoCancelamento Id="${cancelId}"><IdentificacaoNfse>${tag(
    "Numero",
    numClean
  )}${buildCpfCnpjXml("CNPJ", cnpj)}${tag("InscricaoMunicipal", im)}${tag(
    "CodigoMunicipio",
    input.municipalityCode.replace(/\D/g, "").padStart(7, "0")
  )}</IdentificacaoNfse>${tag("CodigoCancelamento", input.codigoCancelamento)}${tag(
    "ADNChave",
    input.adnChave
  )}${tag("ADNCodMotivo", input.adnCodMotivo)}${tag(
    "ADNMotivo",
    input.adnMotivo.slice(0, 255)
  )}</InfPedidoCancelamento></Pedido></CancelarNfseEnvio>`;

  return { cancelId, xml };
}

export function buildTinusConsultarNfseRpsXml(params: {
  rpsNumber: bigint | number;
  rpsSeries: string;
  prestadorCnpj: string;
  prestadorIm: string;
}): string {
  const cnpj = normalizeDocument(params.prestadorCnpj);
  const im = params.prestadorIm.replace(/\D/g, "");
  const serieClean = params.rpsSeries.replace(/[^0-9A-Za-z]/g, "").slice(0, 5) || "1";

  return `<?xml version="1.0" encoding="UTF-8"?><ConsultarNfseRpsEnvio xmlns="${TINUS_ABRASF_NS}"><IdentificacaoRps>${tag(
    "Numero",
    params.rpsNumber.toString()
  )}${tag("Serie", serieClean)}${tag(
    "Tipo",
    "1"
  )}</IdentificacaoRps><Prestador>${buildCpfCnpjXml("CNPJ", cnpj)}${tag(
    "InscricaoMunicipal",
    im
  )}</Prestador></ConsultarNfseRpsEnvio>`;
}

/**
 * Envolve o conteudo XML interno (sem a tag raiz repetida) no Envelope SOAP 1.1
 * exatamente como definido em olinda_203_prod.wsdl (Document/Literal).
 */
export function wrapTinusSoapEnvelope(
  operation: TinusOperation,
  signedRootXml: string
): string {
  // Remove declaracao XML e a tag raiz externa (<GerarNfseEnvio ...>...</GerarNfseEnvio>)
  // porque o elemento <nfse:nfseDadosMsg> ja representa o tipo ns2:GerarNfseEnvio no WSDL.
  const withoutDecl = signedRootXml.replace(/^\s*<\?xml[^>]*\?>\s*/i, "").trim();
  const rootMatch = withoutDecl.match(/^<([A-Za-z0-9_:-]+)[^>]*>([\s\S]*)<\/\1>\s*$/);
  const innerBody = rootMatch ? rootMatch[2] : withoutDecl;

  return `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:nfse="${TINUS_SOAP_NS}"><soapenv:Header/><soapenv:Body><nfse:${operation}><nfse:nfseDadosMsg xmlns="${TINUS_ABRASF_NS}">${innerBody}</nfse:nfseDadosMsg></nfse:${operation}></soapenv:Body></soapenv:Envelope>`;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
});

function toArray<T>(v: T | T[] | undefined | null): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function asNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Faz parse do retorno SOAP da TINUS (<outputXML> contendo CompNfse ou ListaMensagemRetorno).
 */
export function parseTinusSoapResponse(soapXml: string): TinusParsedResponse {
  const errors: TinusParsedMessage[] = [];
  if (!soapXml.trim()) {
    return {
      ok: false,
      outputXml: "",
      errors: [{ codigo: "EMPTY_RESPONSE", descricao: "Resposta vazia do servidor TINUS." }],
    };
  }

  // Extrai <outputXML> diretamente (pode vir escapado com &lt;...&gt; ou XML literal)
  const outMatch = soapXml.match(/<(?:\w+:)?outputXML[^>]*>([\s\S]*?)<\/(?:\w+:)?outputXML>/i);
  const rawOutput = outMatch ? unescapeXmlEntities(outMatch[1].trim()) : soapXml;

  // Verifica SOAP Fault
  if (/<(?:\w+:)?Fault\b/i.test(soapXml) && !outMatch) {
    const faultStr = soapXml.match(/<faultstring[^>]*>([\s\S]*?)<\/faultstring>/i)?.[1]?.trim();
    const faultCode = soapXml.match(/<faultcode[^>]*>([\s\S]*?)<\/faultcode>/i)?.[1]?.trim();
    return {
      ok: false,
      outputXml: soapXml,
      errors: [
        {
          codigo: faultCode || "SOAP_FAULT",
          descricao: faultStr || "SOAP Fault retornado pela TINUS.",
        },
      ],
    };
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = xmlParser.parse(rawOutput) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      outputXml: rawOutput,
      errors: [
        {
          codigo: "PARSE_ERROR",
          descricao: "Nao foi possivel interpretar o XML retornado pela TINUS.",
        },
      ],
    };
  }

  // Desembrulha <Envelope><Body> quando a TINUS retorna a resposta diretamente no Body sem <outputXML>
  const envelope = parsed.Envelope as Record<string, unknown> | undefined;
  const body = (envelope?.Body as Record<string, unknown> | undefined) ?? parsed;

  const root =
    (body.GerarNfseResposta as Record<string, unknown> | undefined) ??
    (body.EnviarLoteRpsSincronoResposta as Record<string, unknown> | undefined) ??
    (body.ConsultarNfseRpsResposta as Record<string, unknown> | undefined) ??
    (body.CancelarNfseResposta as Record<string, unknown> | undefined) ??
    body;

  const fixMojibake = (s: string) => {
    if (!/[ÃÂ]/.test(s)) return s;
    try {
      return Buffer.from(s, "latin1").toString("utf8");
    } catch {
      return s;
    }
  };

  // Coleta mensagens de erro/retorno
  const listaMsg =
    (root.ListaMensagemRetorno as Record<string, unknown> | undefined) ??
    (root.ListaMensagemRetornoLote as Record<string, unknown> | undefined);

  if (listaMsg) {
    const msgs = toArray(
      listaMsg.MensagemRetorno as
        | { Codigo?: string; Mensagem?: string; Correcao?: string }
        | { Codigo?: string; Mensagem?: string; Correcao?: string }[]
    );
    for (const m of msgs) {
      errors.push({
        codigo: String(m.Codigo ?? "TINUS_ERR"),
        descricao: fixMojibake(String(m.Mensagem ?? "Erro retornado pela prefeitura.")),
        complemento: m.Correcao ? fixMojibake(String(m.Correcao)) : undefined,
      });
    }
  }

  // Verifica confirmacao de cancelamento
  const retCanc = root.RetCancelamento as Record<string, unknown> | undefined;
  const nfseCanc = retCanc?.NfseCancelamento as Record<string, unknown> | undefined;
  if (nfseCanc?.Confirmacao) {
    return {
      ok: true,
      outputXml: rawOutput,
      cancelled: true,
      errors,
    };
  }

  // Verifica NFS-e emitida (ListaNfse -> CompNfse -> Nfse -> infNFSe [Padrao Nacional v1.01] ou InfNfse [ABRASF])
  const listaNfse = root.ListaNfse as Record<string, unknown> | undefined;
  const compNfseRaw = listaNfse?.CompNfse ?? root.CompNfse;
  const compNfse = Array.isArray(compNfseRaw)
    ? (compNfseRaw[0] as Record<string, unknown> | undefined)
    : (compNfseRaw as Record<string, unknown> | undefined);
  const nfse = (compNfse?.Nfse ?? compNfse?.NFSe) as Record<string, unknown> | undefined;

  // Caso 1: TINUS Olinda retorna Padrao Nacional v1.01 (<s01:Nfse versao="1.01"><infNFSe Id="NFS...">)
  const infNFSeNat = nfse?.infNFSe as Record<string, unknown> | undefined;
  if (infNFSeNat) {
    const rawId = String(infNFSeNat["@_Id"] ?? "");
    const accessKey = rawId.replace(/^NFS/i, "");
    const nfseNumber = infNFSeNat.nNFSe ? String(infNFSeNat.nNFSe) : undefined;
    const dhEmissao = infNFSeNat.dhProc ? String(infNFSeNat.dhProc) : undefined;
    const valoresNat = infNFSeNat.valores as Record<string, unknown> | undefined;

    // Extrai o bloco <s01:Nfse ...>...</s01:Nfse> normalizado como <NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01">
    // para compatibilidade total com parseAuthorizedNfseXml e DANFSe v2.0!
    const nfseBlockMatch = rawOutput.match(
      /<(?:\w+:)?Nfse\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?Nfse>/i
    );
    const cleanNfseXml = nfseBlockMatch
      ? `<?xml version="1.0" encoding="UTF-8"?><NFSe xmlns="${TINUS_SPED_NS}" versao="1.01">${nfseBlockMatch[2]}</NFSe>`
      : rawOutput;

    return {
      ok: Boolean(nfseNumber || accessKey),
      outputXml: rawOutput,
      nfseXml: cleanNfseXml,
      nfseNumber,
      accessKey: accessKey || (nfseNumber ? `TINUS_2609600_${nfseNumber}` : undefined),
      dhEmissao,
      issValue: asNum(valoresNat?.vISSQN),
      issRate: asNum(valoresNat?.pAliqAplic),
      netValue: asNum(valoresNat?.vLiq),
      errors,
    };
  }

  // Caso 2: ABRASF 2.03 classico (<Nfse><InfNfse>)
  const infNfse = nfse?.InfNfse as Record<string, unknown> | undefined;

  if (infNfse) {
    const nfseNumber = infNfse.Numero ? String(infNfse.Numero) : undefined;
    const verificationCode = infNfse.CodigoVerificacao
      ? String(infNfse.CodigoVerificacao)
      : undefined;
    const dhEmissao = infNfse.DataEmissao ? String(infNfse.DataEmissao) : undefined;
    const valoresNfse = infNfse.ValoresNfse as Record<string, unknown> | undefined;
    const adnChave = infNfse.ADNChave
      ? String(infNfse.ADNChave)
      : infNfse["@_Id"]
        ? String(infNfse["@_Id"])
        : undefined;

    return {
      ok: Boolean(nfseNumber),
      outputXml: rawOutput,
      nfseXml: rawOutput,
      nfseNumber,
      verificationCode,
      accessKey: adnChave || (nfseNumber ? `TINUS_2609600_${nfseNumber}` : undefined),
      dhEmissao,
      issValue: asNum(valoresNfse?.ValorIss),
      issRate: asNum(valoresNfse?.Aliquota),
      netValue: asNum(valoresNfse?.ValorLiquidoNfse),
      errors,
    };
  }

  return {
    ok: false,
    outputXml: rawOutput,
    errors:
      errors.length > 0
        ? errors
        : [{ codigo: "NO_NFSE", descricao: "Resposta TINUS nao retornou NFS-e autorizada." }],
  };
}
