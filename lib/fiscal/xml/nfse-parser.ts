import { XMLParser } from "fast-xml-parser";

export interface ParsedNfseAddress {
  cMun?: string;
  cep?: string;
  xLgr?: string;
  nro?: string;
  xCpl?: string;
  xBairro?: string;
  formatted?: string;
}

export interface ParsedNfseIbsCbs {
  cst?: string;
  cClassTrib?: string;
  cIndOp?: string;
  cLocalidadeIncid?: string;
  xLocalidadeIncid?: string;
  vBC?: number;
  vExclusoes?: number;
  pRedAliqUF?: number;
  pRedAliqMun?: number;
  pRedAliqCBS?: number;
  pIBSUF?: number;
  pIBSMun?: number;
  pAliqEfetUF?: number;
  pAliqEfetMun?: number;
  vIBSUF?: number;
  vIBSMun?: number;
  vIBSTot?: number;
  pCBS?: number;
  pAliqEfetCBS?: number;
  vCBS?: number;
  vTotIBSCBS?: number;
  vTotNF?: number;
}

export interface ParsedNfseXml {
  accessKey: string;
  nfseNumber: string;
  tpAmb: "1" | "2";
  ambGer?: string; // 1=Proprio Municipio, 2=Sefin Nacional
  dhProc?: string;
  dpsNumber?: string;
  dpsSeries?: string;
  dhEmiDps?: string;
  tpEmit?: string; // 1=Prestador, 2=Tomador, 3=Intermediario
  cStat?: string;
  finNFSe?: string;
  xLocEmi?: string;
  xLocPrestacao?: string;
  cLocIncid?: string;
  xLocIncid?: string;
  xTribNac?: string;
  xTribMun?: string;
  xNbs?: string;

  // Prestador
  prestadorCnpj?: string;
  prestadorNome?: string;
  prestadorIm?: string;
  prestadorFone?: string;
  prestadorEmail?: string;
  prestadorEnd?: ParsedNfseAddress;
  opSimpNac?: string; // 1=Nao Optante, 2=MEI, 3=ME/EPP
  regApTribSN?: string;
  regEspTrib?: string;

  // Tomador
  tomadorDocument?: string;
  tomadorNome?: string;
  tomadorIm?: string;
  tomadorFone?: string;
  tomadorEmail?: string;
  tomadorEnd?: ParsedNfseAddress;

  // Servico
  competenceDate?: string;
  cLocPrestacao?: string;
  cTribNac?: string;
  cTribMun?: string;
  cNbs?: string;
  serviceDescription?: string;

  // Valores & Tributos Municipais/Federais
  serviceValue: number;
  descIncond?: number;
  descCond?: number;
  bcIssqn?: number;
  tribISSQN?: string;
  tpRetISSQN?: string;
  tpImunidade?: string;
  issRate?: number;
  issValue?: number;
  totalRetencoes?: number;
  netValue: number;

  vRetIRRF?: number;
  vRetCP?: number;
  vRetCSLL?: number;
  vPis?: number;
  vCofins?: number;
  tpRetPisCofins?: string;

  xInfComp?: string;
  ibscbs?: Record<string, unknown>;
  ibscbsParsed?: ParsedNfseIbsCbs;
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  trimValues: true,
});

function toNumber(val: unknown): number | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  const n = Number(String(val).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function toStr(val: unknown): string | undefined {
  if (val === null || val === undefined || val === "") return undefined;
  return String(val).trim();
}

function parseAddress(raw: Record<string, unknown> | undefined): ParsedNfseAddress | undefined {
  if (!raw) return undefined;
  const endNac = (raw.endNac ?? raw) as Record<string, unknown>;
  const cMun = toStr(endNac?.cMun);
  const cep = toStr(endNac?.CEP);
  const xLgr = toStr(raw.xLgr);
  const nro = toStr(raw.nro);
  const xCpl = toStr(raw.xCpl);
  const xBairro = toStr(raw.xBairro);
  const parts = [xLgr, nro, xCpl, xBairro].filter(Boolean);
  return {
    cMun,
    cep,
    xLgr,
    nro,
    xCpl,
    xBairro,
    formatted: parts.length > 0 ? parts.join(", ") : undefined,
  };
}

export function parseAuthorizedNfseXml(xml: string): ParsedNfseXml | null {
  const parsed = parser.parse(xml);
  const infNFSe = parsed?.NFSe?.infNFSe;
  if (!infNFSe) return null;

  const rawId = String(infNFSe["@_Id"] ?? "");
  const accessKey = rawId.replace(/^NFS/i, "");

  const dps = infNFSe?.DPS?.infDPS;
  const emit = infNFSe?.emit;
  const valores = infNFSe?.valores;
  const prest = dps?.prest;
  const toma = dps?.toma;
  const cServ = dps?.serv?.cServ;
  const tribMun = dps?.valores?.trib?.tribMun;
  const tribFed = dps?.valores?.trib?.tribFed;
  const piscofins = tribFed?.piscofins;
  const vDesc = dps?.valores?.vDescCondIncond;

  const serviceValue =
    toNumber(dps?.valores?.vServPrest?.vServ) ??
    toNumber(valores?.vLiq) ??
    0;
  const netValue = toNumber(valores?.vLiq) ?? serviceValue;

  const nfseIbs = infNFSe?.IBSCBS;
  const dpsIbs = dps?.IBSCBS;
  let ibscbsParsed: ParsedNfseIbsCbs | undefined;
  if (nfseIbs || dpsIbs) {
    const sitClas = dpsIbs?.valores?.trib?.gIBSCBS;
    const ibsVals = nfseIbs?.valores;
    const totCibs = nfseIbs?.totCIBS;
    const gIbs = totCibs?.gIBS;
    const gCbs = totCibs?.gCBS;
    const vIbsTot = toNumber(gIbs?.vIBSTot);
    const vCbs = toNumber(gCbs?.vCBS);
    ibscbsParsed = {
      cst: toStr(sitClas?.CST),
      cClassTrib: toStr(sitClas?.cClassTrib),
      cIndOp: toStr(dpsIbs?.cIndOp),
      cLocalidadeIncid: toStr(nfseIbs?.cLocalidadeIncid),
      xLocalidadeIncid: toStr(nfseIbs?.xLocalidadeIncid),
      vBC: toNumber(ibsVals?.vBC),
      vExclusoes: toNumber(ibsVals?.vCalcReeRepRes),
      pRedAliqUF: toNumber(ibsVals?.uf?.pRedAliqUF),
      pRedAliqMun: toNumber(ibsVals?.mun?.pRedAliqMun),
      pRedAliqCBS: toNumber(ibsVals?.fed?.pRedAliqCBS),
      pIBSUF: toNumber(ibsVals?.uf?.pIBSUF),
      pIBSMun: toNumber(ibsVals?.mun?.pIBSMun),
      pAliqEfetUF: toNumber(ibsVals?.uf?.pAliqEfetUF),
      pAliqEfetMun: toNumber(ibsVals?.mun?.pAliqEfetMun),
      vIBSUF: toNumber(gIbs?.gIBSUFTot?.vIBSUF),
      vIBSMun: toNumber(gIbs?.gIBSMunTot?.vIBSMun),
      vIBSTot: vIbsTot,
      pCBS: toNumber(ibsVals?.fed?.pCBS),
      pAliqEfetCBS: toNumber(ibsVals?.fed?.pAliqEfetCBS),
      vCBS: vCbs,
      vTotIBSCBS:
        vIbsTot !== undefined || vCbs !== undefined
          ? Number(((vIbsTot ?? 0) + (vCbs ?? 0)).toFixed(2))
          : undefined,
      vTotNF: toNumber(totCibs?.vTotNF),
    };
  }

  return {
    accessKey,
    nfseNumber: String(infNFSe.nNFSe ?? ""),
    tpAmb: toStr(dps?.tpAmb) === "1" ? "1" : "2",
    ambGer: toStr(infNFSe.ambGer),
    dhProc: toStr(infNFSe.dhProc),
    dpsNumber: toStr(dps?.nDPS),
    dpsSeries: toStr(dps?.serie),
    dhEmiDps: toStr(dps?.dhEmi),
    tpEmit: toStr(dps?.tpEmit),
    cStat: toStr(infNFSe.cStat),
    finNFSe: toStr(dpsIbs?.finNFSe),
    xLocEmi: toStr(infNFSe.xLocEmi),
    xLocPrestacao: toStr(infNFSe.xLocPrestacao),
    cLocIncid: toStr(infNFSe.cLocIncid),
    xLocIncid: toStr(infNFSe.xLocIncid),
    xTribNac: toStr(infNFSe.xTribNac),
    xTribMun: toStr(infNFSe.xTribMun),
    xNbs: toStr(infNFSe.xNBS),

    prestadorCnpj: toStr(emit?.CNPJ ?? prest?.CNPJ ?? emit?.CPF ?? prest?.CPF),
    prestadorNome: toStr(emit?.xNome ?? prest?.xNome),
    prestadorIm: toStr(emit?.IM ?? prest?.IM),
    prestadorFone: toStr(emit?.fone ?? prest?.fone),
    prestadorEmail: toStr(emit?.email ?? prest?.email),
    prestadorEnd: parseAddress(emit?.enderNac ?? prest?.end),
    opSimpNac: toStr(prest?.regTrib?.opSimpNac),
    regApTribSN: toStr(prest?.regTrib?.regApTribSN),
    regEspTrib: toStr(prest?.regTrib?.regEspTrib),

    tomadorDocument: toStr(toma?.CNPJ ?? toma?.CPF ?? toma?.NIF),
    tomadorNome: toStr(toma?.xNome),
    tomadorIm: toStr(toma?.IM),
    tomadorFone: toStr(toma?.fone),
    tomadorEmail: toStr(toma?.email),
    tomadorEnd: parseAddress(toma?.end),

    competenceDate: toStr(dps?.dCompet),
    cLocPrestacao: toStr(dps?.serv?.locPrest?.cLocPrestacao),
    cTribNac: toStr(cServ?.cTribNac),
    cTribMun: toStr(cServ?.cTribMun),
    cNbs: toStr(cServ?.cNBS),
    serviceDescription: toStr(cServ?.xDescServ),

    serviceValue,
    descIncond: toNumber(vDesc?.vDescIncond),
    descCond: toNumber(vDesc?.vDescCond),
    bcIssqn: toNumber(valores?.vBC) ?? serviceValue,
    tribISSQN: toStr(tribMun?.tribISSQN),
    tpRetISSQN: toStr(tribMun?.tpRetISSQN),
    tpImunidade: toStr(tribMun?.tpImunidade),
    issRate: toNumber(valores?.pAliqAplic) ?? toNumber(tribMun?.pAliq),
    issValue: toNumber(valores?.vISSQN),
    totalRetencoes: toNumber(valores?.vTotalRet) ?? 0,
    netValue,

    vRetIRRF: toNumber(tribFed?.vRetIRRF),
    vRetCP: toNumber(tribFed?.vRetCP),
    vRetCSLL: toNumber(tribFed?.vRetCSLL),
    vPis: toNumber(piscofins?.vPis),
    vCofins: toNumber(piscofins?.vCofins),
    tpRetPisCofins: toStr(piscofins?.tpRetPisCofins),

    xInfComp: toStr(dps?.serv?.infoCompl?.xInfComp ?? infNFSe.xOutInf),
    ibscbs: nfseIbs ?? dpsIbs ?? undefined,
    ibscbsParsed,
  };
}
