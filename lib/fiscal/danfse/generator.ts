import fs from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import db from "@/lib/db";
import { formatCnpj } from "@/lib/fiscal/cnpj";
import { parseAuthorizedNfseXml, type ParsedNfseXml } from "@/lib/fiscal/xml/nfse-parser";
import { buildLeiTransparencia } from "@/lib/fiscal/lei-transparencia";

export type DanfseDocumentStatus =
  | "AUTHORIZED"
  | "CANCELLED"
  | "SUBSTITUTED"
  | "DRAFT"
  | "REJECTED";

export interface DanfseRenderInput {
  nfse: ParsedNfseXml;
  status?: DanfseDocumentStatus;
  prestadorUf?: string;
  tomadorMunicipio?: string;
  tomadorUf?: string;
  locPrestUf?: string;
  locPrestPais?: string;
  locIncidUf?: string;
  locIncidPais?: string;
  logoPngBuffer?: Buffer | null;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN = 18;
const CONTENT_W = A4_WIDTH - MARGIN * 2;

const COLOR_BORDER = rgb(0.35, 0.38, 0.42);
const COLOR_DARK = rgb(0.08, 0.09, 0.11);
const COLOR_LABEL = rgb(0.28, 0.31, 0.36);

function safeWinAnsi(text: string): string {
  // Mantem acentos PT-BR (Latin-1) e substitui eventuais caracteres fora da tabela WinAnsi
  return text.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function fmtMoney(val?: number | null): string {
  if (val === null || val === undefined) return "-";
  return `R$ ${val.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPct(val?: number | null): string {
  if (val === null || val === undefined) return "-";
  const str = Number.isInteger(val) ? String(val) : String(val).replace(".", ",");
  return `${str}%`;
}

function fmtDoc(doc?: string): string {
  if (!doc) return "-";
  const clean = doc.replace(/[^0-9A-Za-z]/g, "");
  if (clean.length === 14) return formatCnpj(clean);
  if (clean.length === 11) {
    return `${clean.slice(0, 3)}.${clean.slice(3, 6)}.${clean.slice(6, 9)}-${clean.slice(9)}`;
  }
  return doc;
}

function fmtCep(cep?: string): string {
  if (!cep) return "-";
  const d = cep.replace(/\D/g, "");
  if (d.length === 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}-${d.slice(5)}`;
  return cep;
}

function fmtTribNac(code?: string): string {
  if (!code) return "-";
  const d = code.replace(/\D/g, "");
  if (d.length === 6) return `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4, 6)}`;
  return code;
}

function fmtNbs(code?: string): string {
  if (!code) return "-";
  const d = code.replace(/\D/g, "");
  if (d.length === 9) {
    return `${d.slice(0, 1)}.${d.slice(1, 5)}.${d.slice(5, 7)}.${d.slice(7, 9)}`;
  }
  return code;
}

function fmtDateBr(iso?: string): string {
  if (!iso) return "-";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return iso;
}

function fmtDateTimeBr(iso?: string): string {
  if (!iso) return "-";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2}:\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]} ${m[4]}`;
  return fmtDateBr(iso);
}

function labelSimples(op?: string): string {
  if (op === "2") return "Optante - MEI";
  if (op === "3") return "Optante - ME/EPP";
  return "Não Optante";
}

function labelRegApSn(reg?: string): string {
  if (reg === "1") return "Tributos federais e municipal pelo SN";
  if (reg === "2") return "Tributos federais pelo SN e ISSQN fora do SN";
  if (reg === "3") return "Tributos federais e municipal fora do SN";
  return "Não Informado";
}

function labelTribIssqn(code?: string): string {
  if (code === "2") return "Imunidade";
  if (code === "3") return "Exportação de serviço";
  if (code === "4") return "Não Incidência";
  return "Operação tributável";
}

function labelRetIssqn(code?: string): string {
  if (code === "2") return "Retido pelo Tomador";
  if (code === "3") return "Retido pelo Intermediário";
  return "Não Retido";
}

function labelRegEsp(code?: string): string {
  const map: Record<string, string> = {
    "0": "Nenhum",
    "1": "Ato Cooperado (Cooperativa)",
    "2": "Estimativa",
    "3": "Microempresa Municipal",
    "4": "Notário ou Registrador",
    "5": "Profissional Autônomo",
    "6": "Sociedade de Profissionais",
  };
  return map[code ?? "0"] ?? "Nenhum";
}

export function labelTpRetPisCofins(code?: string): string {
  const map: Record<string, string> = {
    "0": "0 - PIS/COFINS/CSLL Não Retidos",
    "3": "3 - PIS/COFINS/CSLL Retidos",
    "4": "4 - PIS/COFINS Retidos, CSLL Não Retidos",
    "5": "5 - PIS Retido, COFINS/CSLL Não Retidos",
    "6": "6 - COFINS Retido, PIS/CSLL Não Retidos",
    "7": "7 - PIS Não Retido, COFINS/CSLL Retidos",
    "8": "8 - PIS/COFINS Não Retidos, CSLL Retido",
    "9": "9 - COFINS Não Retido, PIS/CSLL Retidos",
  };
  return map[code ?? "0"] ?? "0 - PIS/COFINS/CSLL Não Retidos";
}

function formatLocationTriple(city?: string, uf?: string, country?: string): string {
  const cleanCity = city?.trim() || "-";
  const cleanUf = uf?.trim() || "-";
  const cleanCountry = country?.trim() || "Brasil";
  return `${cleanCity} / ${cleanUf} / ${cleanCountry}`;
}

function fitTextToWidth(
  raw: string,
  font: PDFFont,
  initialSize: number,
  maxWidth: number,
  minSize = 5.6
): { text: string; size: number } {
  const text = safeWinAnsi(raw);
  let size = initialSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size = Math.max(minSize, Number((size - 0.3).toFixed(2)));
  }
  if (font.widthOfTextAtSize(text, size) <= maxWidth) {
    return { text, size };
  }
  const ellipsis = "...";
  let cut = text.length;
  while (cut > 1 && font.widthOfTextAtSize(`${text.slice(0, cut)}${ellipsis}`, size) > maxWidth) {
    cut--;
  }
  return { text: `${text.slice(0, cut).trimEnd()}${ellipsis}`, size };
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number, maxLines: number): string[] {
  const words = safeWinAnsi(text).replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (font.widthOfTextAtSize(last + "...", size) <= maxWidth) {
      // ok
    }
  }
  return lines;
}

async function loadDefaultLogo(): Promise<Buffer | null> {
  try {
    const logoPath = path.resolve(process.cwd(), "public", "assets", "nfse-logo.png");
    return await fs.readFile(logoPath);
  } catch {
    return null;
  }
}

export function buildDanfseQrUrl(accessKey: string, tpAmb: "1" | "2"): string {
  const tpc = tpAmb === "1" ? "1" : "2";
  return `https://www.nfse.gov.br/ConsultaPublica/?tpc=${tpc}&chave=${accessKey}`;
}

/**
 * Gera o PDF oficial DANFSe v2.0 (NT 008 v1.02) em folha A4 unica (retrato) com QR Code e marcas d'agua.
 */
export async function generateDanfsePdf(input: DanfseRenderInput): Promise<Buffer> {
  const { nfse } = input;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`DANFSe v2.0 - NFS-e ${nfse.nfseNumber}`);
  pdfDoc.setSubject(`Chave de Acesso ${nfse.accessKey}`);
  pdfDoc.setProducer("Emissor NFS-e Nacional SaaS");

  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const logoBuf =
    input.logoPngBuffer !== undefined ? input.logoPngBuffer : await loadDefaultLogo();

  const qrUrl = buildDanfseQrUrl(nfse.accessKey, nfse.tpAmb);
  const qrPngBuf = await QRCode.toBuffer(qrUrl, {
    type: "png",
    width: 180,
    margin: 1,
    errorCorrectionLevel: "M",
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuf);

  const drawText = (
    p: PDFPage,
    txt: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = COLOR_DARK
  ) => {
    p.drawText(safeWinAnsi(txt), {
      x,
      y,
      size,
      font: bold ? fontBold : fontRegular,
      color,
    });
  };

  const drawField = (
    label: string,
    value: string,
    x: number,
    topY: number,
    labelSize = 6.2,
    valSize = 7.4,
    boldVal = false,
    maxWidth?: number
  ) => {
    drawText(page, label, x, topY - labelSize, labelSize, true, COLOR_LABEL);
    const valText = value || "-";
    const font = boldVal ? fontBold : fontRegular;
    const fitted = maxWidth
      ? fitTextToWidth(valText, font, valSize, maxWidth)
      : { text: valText, size: valSize };
    drawText(
      page,
      fitted.text,
      x,
      topY - labelSize - valSize - 1.5,
      fitted.size,
      boldVal,
      COLOR_DARK
    );
  };

  const drawHLine = (y: number, thickness = 0.6) => {
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: A4_WIDTH - MARGIN, y },
      thickness,
      color: COLOR_BORDER,
    });
  };

  // Moldura externa A4 (NT 008: 0,5pt)
  const topEdge = A4_HEIGHT - MARGIN;
  const bottomEdge = MARGIN;
  page.drawRectangle({
    x: MARGIN,
    y: bottomEdge,
    width: CONTENT_W,
    height: topEdge - bottomEdge,
    borderColor: COLOR_BORDER,
    borderWidth: 0.7,
  });

  let y = topEdge;

  // ===========================================================================
  // BLOCO 1 — CABECALHO (Logo | DANFSe v2.0 | Municipio/Ambiente)
  // ===========================================================================
  const headerH = 44;
  if (logoBuf) {
    const logoImg = await pdfDoc.embedPng(logoBuf);
    const dims = logoImg.scaleToFit(120, 32);
    page.drawImage(logoImg, {
      x: MARGIN + 8,
      y: y - headerH + (headerH - dims.height) / 2,
      width: dims.width,
      height: dims.height,
    });
  } else {
    drawText(page, "NFSe", MARGIN + 10, y - 28, 18, true);
  }

  const title1 = "DANFSe v2.0";
  const title2 = "Documento Auxiliar da NFS-e";
  drawText(
    page,
    title1,
    MARGIN + CONTENT_W / 2 - fontBold.widthOfTextAtSize(title1, 10) / 2,
    y - 17,
    10,
    true
  );
  drawText(
    page,
    title2,
    MARGIN + CONTENT_W / 2 - fontBold.widthOfTextAtSize(title2, 9) / 2,
    y - 31,
    9,
    true
  );

  const rightColX = MARGIN + CONTENT_W - 175;
  const munHeader = nfse.xLocEmi
    ? `${nfse.xLocEmi}${input.prestadorUf ? `/${input.prestadorUf}` : ""}`
    : "-";
  drawText(page, `Município: ${munHeader}`, rightColX, y - 13, 7.8, true);
  const ambGerLabel =
    nfse.ambGer === "1" ? "Sistema Próprio do Município" : "Sefin Nacional";
  drawText(page, `Ambiente Gerador: ${ambGerLabel}`, rightColX, y - 25, 6.5, false, COLOR_LABEL);
  const tpAmbLabel = nfse.tpAmb === "1" ? "Produção" : "Homologação";
  drawText(page, `Tipo de Ambiente: ${tpAmbLabel}`, rightColX, y - 35, 6.5, false, COLOR_LABEL);

  y -= headerH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 2 — CHAVE DE ACESSO + IDENTIFICACAO + QR CODE
  // ===========================================================================
  const idH = 88;
  const padX = MARGIN + 6;
  drawField("CHAVE DE ACESSO DA NFS-E", nfse.accessKey || "-", padX, y - 4, 6.2, 7.6, true);

  const col1 = padX;
  const col2 = MARGIN + 148;
  const col3 = MARGIN + 290;

  drawField("NÚMERO DA NFS-E", nfse.nfseNumber || "-", col1, y - 24);
  drawField("COMPETÊNCIA DA NFS-E", fmtDateBr(nfse.competenceDate), col2, y - 24);
  drawField("DATA E HORA DA EMISSÃO DA NFS-E", fmtDateTimeBr(nfse.dhProc), col3, y - 24);

  drawField("NÚMERO DA DPS", nfse.dpsNumber || "-", col1, y - 45);
  drawField("SÉRIE DA DPS", nfse.dpsSeries || "-", col2, y - 45);
  drawField("DATA E HORA DA EMISSÃO DA DPS", fmtDateTimeBr(nfse.dhEmiDps), col3, y - 45);

  const situacao =
    input.status === "CANCELLED"
      ? "NFS-e Cancelada"
      : input.status === "SUBSTITUTED"
        ? "NFS-e Substituída"
        : "NFS-e Gerada";
  drawField("EMITENTE DA NFS-E", "Prestador de serviço", col1, y - 66);
  drawField("SITUAÇÃO DA NFS-E", situacao, col2, y - 66);
  drawField("FINALIDADE", "NFS-e regular", col3, y - 66);

  // QR Code a direita
  const qrSize = 54;
  const qrX = A4_WIDTH - MARGIN - qrSize - 32;
  const qrY = y - qrSize - 4;
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });

  const qrLegend = wrapText(
    "A autenticidade desta NFS-e pode ser verificada pela leitura deste código QR ou pela consulta da chave de acesso no portal nacional da NFS-e",
    fontRegular,
    5.4,
    126,
    4
  );
  qrLegend.forEach((line, idx) => {
    drawText(page, line, A4_WIDTH - MARGIN - 130, qrY - 7 - idx * 6.5, 5.4, false, COLOR_LABEL);
  });

  y -= idH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 3 — PRESTADOR / FORNECEDOR
  // ===========================================================================
  const prestH = 86;
  drawText(page, "PRESTADOR / FORNECEDOR", padX, y - 12, 7.2, true);
  drawField("CNPJ / CPF / NIF", fmtDoc(nfse.prestadorCnpj), MARGIN + 148, y - 4);
  drawField("Indicador Municipal (Inscrição)", nfse.prestadorIm || "-", MARGIN + 290, y - 4);
  drawField("Telefone", nfse.prestadorFone || "-", MARGIN + 432, y - 4);

  drawField("Nome / Nome Empresarial", nfse.prestadorNome || "-", padX, y - 25, 6.2, 7.4, false, 276);
  drawField("Município / Sigla UF", munHeader, MARGIN + 290, y - 25, 6.2, 7.4, false, 136);
  drawField(
    "Código IBGE / CEP",
    `${nfse.prestadorEnd?.cMun || "-"} / ${fmtCep(nfse.prestadorEnd?.cep)}`,
    MARGIN + 432,
    y - 25,
    6.2,
    7.4,
    false,
    122
  );

  drawField("Endereço", nfse.prestadorEnd?.formatted || "-", padX, y - 46, 6.2, 7.4, false, 276);
  drawField("E-mail", nfse.prestadorEmail || "-", MARGIN + 290, y - 46, 6.2, 7.4, false, 260);

  drawField(
    "Simples Nacional na Data de Competência",
    labelSimples(nfse.opSimpNac),
    padX,
    y - 66
  );
  drawField(
    "Regime de Apuração Tributária pelo SN",
    labelRegApSn(nfse.regApTribSN),
    MARGIN + 148,
    y - 66
  );

  y -= prestH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 4 — TOMADOR / ADQUIRENTE
  // ===========================================================================
  if (nfse.tomadorDocument || nfse.tomadorNome) {
    const tomaH = 66;
    drawText(page, "TOMADOR / ADQUIRENTE", padX, y - 12, 7.2, true);
    drawField("CNPJ / CPF / NIF", fmtDoc(nfse.tomadorDocument), MARGIN + 148, y - 4);
    drawField("Indicador Municipal (Inscrição)", nfse.tomadorIm || "-", MARGIN + 290, y - 4);
    drawField("Telefone", nfse.tomadorFone || "-", MARGIN + 432, y - 4);

    drawField("Nome / Nome Empresarial", nfse.tomadorNome || "-", padX, y - 25, 6.2, 7.4, false, 276);
    const tomaMunLabel = input.tomadorMunicipio
      ? `${input.tomadorMunicipio}${input.tomadorUf ? ` / ${input.tomadorUf}` : ""}`
      : "-";
    drawField("Município / Sigla UF", tomaMunLabel, MARGIN + 290, y - 25, 6.2, 7.4, false, 136);
    drawField(
      "Código IBGE / CEP",
      `${nfse.tomadorEnd?.cMun || "-"} / ${fmtCep(nfse.tomadorEnd?.cep)}`,
      MARGIN + 432,
      y - 25,
      6.2,
      7.4,
      false,
      122
    );

    drawField("Endereço", nfse.tomadorEnd?.formatted || "-", padX, y - 46, 6.2, 7.4, false, 276);
    drawField("E-mail", nfse.tomadorEmail || "-", MARGIN + 290, y - 46, 6.2, 7.4, false, 260);

    y -= tomaH;
  } else {
    const noTomaH = 18;
    const msg = "TOMADOR DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e";
    drawText(
      page,
      msg,
      MARGIN + CONTENT_W / 2 - fontRegular.widthOfTextAtSize(msg, 7.2) / 2,
      y - 12,
      7.2
    );
    y -= noTomaH;
  }
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCOS 5 & 6 — DESTINATARIO & INTERMEDIARIO
  // ===========================================================================
  for (const label of [
    "DESTINATÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e",
    "INTERMEDIÁRIO DA OPERAÇÃO NÃO IDENTIFICADO NA NFS-e",
  ]) {
    drawText(
      page,
      label,
      MARGIN + CONTENT_W / 2 - fontRegular.widthOfTextAtSize(label, 7.2) / 2,
      y - 12,
      7.2
    );
    y -= 17;
    drawHLine(y, 0.6);
  }

  // ===========================================================================
  // BLOCO 7 — SERVICO PRESTADO
  // ===========================================================================
  const servH = 92;
  drawText(page, "SERVIÇO PRESTADO", padX, y - 12, 7.2, true);
  drawField(
    "Código de Tributação Nacional / Municipal",
    `${fmtTribNac(nfse.cTribNac)} / ${nfse.cTribMun || "-"}`,
    MARGIN + 148,
    y - 4
  );
  drawField("Código da NBS", fmtNbs(nfse.cNbs), MARGIN + 290, y - 4);
  const locPrestTriple = formatLocationTriple(
    nfse.xLocPrestacao || nfse.xLocEmi,
    input.locPrestUf ?? input.prestadorUf,
    input.locPrestPais ?? "Brasil"
  );
  drawField(
    "Local da Prestação / Sigla UF / País",
    locPrestTriple,
    MARGIN + 432,
    y - 4,
    6.2,
    7.4,
    false,
    122
  );

  drawText(page, nfse.xTribNac || "-", padX, y - 34, 7.2);
  drawText(page, "Descrição do Serviço", padX, y - 46, 6.2, true, COLOR_LABEL);

  const descLines = wrapText(
    nfse.serviceDescription || "-",
    fontRegular,
    6.8,
    CONTENT_W - 14,
    5
  );
  descLines.forEach((line, idx) => {
    drawText(page, line, padX, y - 55 - idx * 8, 6.8);
  });

  y -= servH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 8 — TRIBUTACAO MUNICIPAL (ISSQN)
  // ===========================================================================
  const issH = 66;
  drawText(page, "TRIBUTAÇÃO MUNICIPAL (ISSQN)", padX, y - 12, 7.2, true);
  drawField(
    "Tipo de Tributação do ISSQN",
    labelTribIssqn(nfse.tribISSQN),
    MARGIN + 148,
    y - 4
  );
  const locIncidTriple = formatLocationTriple(
    nfse.xLocIncid || nfse.xLocPrestacao || nfse.xLocEmi,
    input.locIncidUf ?? input.locPrestUf ?? input.prestadorUf,
    input.locIncidPais ?? "Brasil"
  );
  drawField(
    "Município / Sigla UF / País de Incidência do ISSQN",
    locIncidTriple,
    MARGIN + 290,
    y - 4,
    6.2,
    7.4,
    false,
    260
  );

  drawField(
    "Regime Especial de Tributação do ISSQN",
    labelRegEsp(nfse.regEspTrib),
    padX,
    y - 25
  );
  drawField("Tipo de Imunidade do ISSQN", nfse.tpImunidade || "-", MARGIN + 148, y - 25);
  drawField("Suspensão da Exigibilidade do ISSQN", "-", MARGIN + 290, y - 25);
  drawField("Número Processo Suspensão", "-", MARGIN + 432, y - 25);

  drawField("BC ISSQN", fmtMoney(nfse.bcIssqn), padX, y - 46);
  drawField("Alíquota Aplicada", fmtPct(nfse.issRate), MARGIN + 148, y - 46);
  drawField("Retenção do ISSQN", labelRetIssqn(nfse.tpRetISSQN), MARGIN + 290, y - 46);
  drawField("ISSQN Apurado", fmtMoney(nfse.issValue), MARGIN + 432, y - 46);

  y -= issH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 9 — TRIBUTACAO FEDERAL (EXCETO CBS)
  // ===========================================================================
  const fedH = 46;
  drawText(page, "TRIBUTAÇÃO FEDERAL (EXCETO CBS)", padX, y - 12, 7.2, true);
  drawField("IRRF", fmtMoney(nfse.vRetIRRF), MARGIN + 148, y - 4);
  drawField("Contribuição Previdenciária - Retida", fmtMoney(nfse.vRetCP), MARGIN + 290, y - 4);
  drawField("Contribuições Sociais - Retidas", fmtMoney(nfse.vRetCSLL), MARGIN + 432, y - 4);

  drawField("PIS - Débito Apuração Própria", fmtMoney(nfse.vPis), padX, y - 25);
  drawField("COFINS - Débito Apuração Própria", fmtMoney(nfse.vCofins), MARGIN + 148, y - 25);
  drawField(
    "Descrição Contrib. Sociais - Retidas",
    labelTpRetPisCofins(nfse.tpRetPisCofins),
    MARGIN + 290,
    y - 25,
    6.2,
    7.4,
    false,
    260
  );

  y -= fedH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 10 — TRIBUTACAO IBS / CBS
  // ===========================================================================
  const ibs = nfse.ibscbsParsed;
  const ibsH = 86;
  drawText(page, "TRIBUTAÇÃO IBS / CBS", padX, y - 12, 7.2, true);
  drawField(
    "CST / cClassTrib",
    ibs?.cst || ibs?.cClassTrib ? `${ibs?.cst || "-"} / ${ibs?.cClassTrib || "-"}` : "-",
    MARGIN + 148,
    y - 4
  );
  drawField(
    "Indicador de Operação / Cód. IBGE Incidência / Município / UF",
    ibs?.cIndOp
      ? `${ibs.cIndOp} / ${ibs.cLocalidadeIncid || "-"} / ${ibs.xLocalidadeIncid || "-"}`
      : "-",
    MARGIN + 290,
    y - 4,
    6.2,
    7.4,
    false,
    260
  );

  drawField("Exclusões e Reduções da Base de Cálculo", fmtMoney(ibs?.vExclusoes), padX, y - 25);
  drawField("Base de Cálculo Após Exclusões/Reduções", fmtMoney(ibs?.vBC), MARGIN + 148, y - 25);
  drawField(
    "Red. Alíquota IBS / Red. Alíquota CBS",
    ibs?.pRedAliqUF !== undefined || ibs?.pRedAliqCBS !== undefined
      ? `${fmtPct(ibs?.pRedAliqUF)} / ${fmtPct(ibs?.pRedAliqMun)} / ${fmtPct(ibs?.pRedAliqCBS)}`
      : "-",
    MARGIN + 290,
    y - 25
  );
  drawField(
    "Alíquota IBS UF / IBS Mun",
    ibs?.pIBSUF !== undefined || ibs?.pIBSMun !== undefined
      ? `${fmtPct(ibs?.pIBSUF)} / ${fmtPct(ibs?.pIBSMun)}`
      : "-",
    MARGIN + 432,
    y - 25
  );

  drawField("Alíq. Efetiva Municipal - IBS", fmtPct(ibs?.pAliqEfetMun), padX, y - 46);
  drawField("Valor Apurado Municipal - IBS", fmtMoney(ibs?.vIBSMun), MARGIN + 148, y - 46);
  drawField("Alíq. Efetiva Estadual - IBS", fmtPct(ibs?.pAliqEfetUF), MARGIN + 290, y - 46);
  drawField("Valor Apurado Estadual - IBS", fmtMoney(ibs?.vIBSUF), MARGIN + 432, y - 46);

  drawField("Valor Total Apurado - IBS", fmtMoney(ibs?.vIBSTot), padX, y - 66);
  drawField("Alíquota - CBS", fmtPct(ibs?.pCBS), MARGIN + 148, y - 66);
  drawField("Alíquota Efetiva - CBS", fmtPct(ibs?.pAliqEfetCBS), MARGIN + 290, y - 66);
  drawField("Valor Total Apurado - CBS", fmtMoney(ibs?.vCBS), MARGIN + 432, y - 66);

  y -= ibsH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 11 — VALOR TOTAL DA NFS-E
  // ===========================================================================
  const totH = 46;
  drawText(page, "VALOR TOTAL DA NFS-E", padX, y - 12, 7.2, true);
  drawField("VALOR DA OPERAÇÃO / SERVIÇO", fmtMoney(nfse.serviceValue), MARGIN + 148, y - 4, 6.2, 7.6, true);
  drawField("Desconto Incondicionado", fmtMoney(nfse.descIncond), MARGIN + 290, y - 4);
  drawField("Desconto Condicionado", fmtMoney(nfse.descCond), MARGIN + 432, y - 4);

  drawField(
    "Total das Retenções (ISSQN / Federais)",
    fmtMoney(nfse.totalRetencoes ?? 0),
    padX,
    y - 25
  );
  drawField("VALOR LÍQUIDO DA NFS-e", fmtMoney(nfse.netValue), MARGIN + 148, y - 25, 6.2, 7.6, true);
  drawField("Total do IBS/CBS", fmtMoney(ibs?.vTotIBSCBS), MARGIN + 290, y - 25);
  drawField(
    "VALOR LÍQUIDO DA NFS-e + IBS/CBS",
    fmtMoney(ibs?.vTotNF ?? nfse.netValue),
    MARGIN + 432,
    y - 25,
    6.2,
    7.6,
    true
  );

  y -= totH;
  drawHLine(y, 0.8);

  // ===========================================================================
  // BLOCO 12 — INFORMACOES COMPLEMENTARES
  // ===========================================================================
  const footerH = 34;
  const footerTopY = bottomEdge + footerH;
  const availableCompH = Math.max(20, y - 22 - footerTopY - 4);
  const maxCompLines = Math.max(5, Math.floor(availableCompH / 8.5));
  drawText(page, "INFORMAÇÕES COMPLEMENTARES", padX, y - 11, 7.2, true);
  if (nfse.xInfComp) {
    const compLines = wrapText(nfse.xInfComp, fontRegular, 6.8, CONTENT_W - 14, maxCompLines);
    compLines.forEach((line, idx) => {
      drawText(page, line, padX, y - 22 - idx * 8.5, 6.8);
    });
  } else {
    drawText(page, "-", padX, y - 22, 6.8, false, COLOR_LABEL);
  }

  // ===========================================================================
  // BLOCO 13 — RODAPE (CANHOTO DE CIENTIFICACAO)
  // ===========================================================================
  drawHLine(footerTopY, 0.8);

  const div1X = MARGIN + 142;
  const div2X = MARGIN + 284;
  page.drawLine({
    start: { x: div1X, y: bottomEdge },
    end: { x: div1X, y: footerTopY },
    thickness: 0.6,
    color: COLOR_BORDER,
  });
  page.drawLine({
    start: { x: div2X, y: bottomEdge },
    end: { x: div2X, y: footerTopY },
    thickness: 0.6,
    color: COLOR_BORDER,
  });

  drawText(page, "DATA CIENTIFICAÇÃO", padX, footerTopY - 10, 6.2, true, COLOR_LABEL);
  drawText(page, "IDENTIFICAÇÃO E ASSINATURA", div1X + 6, footerTopY - 10, 6.2, true, COLOR_LABEL);
  drawField(
    "Nº NFS-e / CHAVE NFS-e",
    `${nfse.nfseNumber || "-"} / ${nfse.accessKey || "-"}`,
    div2X + 6,
    footerTopY - 4,
    6.2,
    6.6
  );

  // ===========================================================================
  // MARCAS D'AGUA OBRIGATORIAS (NT 008 v1.02)
  // ===========================================================================
  let watermark: string | null = null;
  let wmColor = rgb(0.75, 0.1, 0.1);
  if (input.status === "CANCELLED") {
    watermark = "NFS-e CANCELADA";
  } else if (input.status === "SUBSTITUTED") {
    watermark = "NFS-e SUBSTITUÍDA";
  } else if (nfse.tpAmb === "2") {
    watermark = "NFS-e SEM VALOR FISCAL";
    wmColor = rgb(0.45, 0.45, 0.45);
  }

  if (watermark) {
    const wmSize = 36;
    const textW = fontBold.widthOfTextAtSize(watermark, wmSize);
    page.drawText(safeWinAnsi(watermark), {
      x: A4_WIDTH / 2 - textW / 2.6,
      y: A4_HEIGHT / 2 - 40,
      size: wmSize,
      font: fontBold,
      color: wmColor,
      opacity: 0.18,
      rotate: degrees(35),
    });
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

/**
 * Gera sob demanda o PDF DANFSe v2.0 para uma Invoice do AvaliaPro a partir do XML salvo no banco.
 */
export async function generateDanfsePdfForInvoice(
  invoiceId: string
): Promise<{ pdfBuffer: Buffer; filename: string }> {
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      company: true,
      client: true,
      retentions: true,
    },
  });

  if (!invoice) {
    throw new Error("Nota fiscal não encontrada.");
  }

  if (!invoice.nfse_xml) {
    throw new Error(
      "Esta nota fiscal não possui XML autorizado armazenado para geração da DANFSe."
    );
  }

  const parsed = parseAuthorizedNfseXml(invoice.nfse_xml);
  if (!parsed) {
    throw new Error("Não foi possível interpretar o XML autorizado da NFS-e.");
  }

  // Inclui Informações Complementares editáveis antes do texto da Lei 12.741/2012
  const userComp = invoice.complementary_info?.trim().slice(0, 1200) || "";
  if (userComp && !(parsed.xInfComp || "").includes(userComp)) {
    parsed.xInfComp = parsed.xInfComp
      ? `${userComp}\n${parsed.xInfComp}`
      : userComp;
  }

  // Garante o texto da Lei 12.741/2012 ao final do bloco "INFORMAÇÕES COMPLEMENTARES" da DANFSe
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

  if (serviceRow && serviceRow.tot_trib_mode !== 4) {
    const ret = invoice.retentions;
    const nfseFederalTotal =
      (ret?.irpj ?? 0) +
      (ret?.csll ?? 0) +
      (ret?.cofins ?? 0) +
      (ret?.pis_pasep ?? 0) +
      (ret?.inss ?? 0);
    const leiTransp = buildLeiTransparencia({
      mode: serviceRow.tot_trib_mode,
      serviceValue: invoice.total_amount || invoice.base_amount || 0,
      nfseFederalTotal,
      nfseEstadualTotal: 0,
      nfseMunicipalTotal: invoice.iss_amount || 0,
      pctFederal: serviceRow.tot_trib_fed,
      pctEstadual: serviceRow.tot_trib_est,
      pctMunicipal: serviceRow.tot_trib_mun,
      pctSn: serviceRow.tot_trib_sn,
    });

    if (leiTransp.text && !(parsed.xInfComp || "").includes("12.741/2012")) {
      parsed.xInfComp = parsed.xInfComp
        ? `${parsed.xInfComp}\n${leiTransp.text}`
        : leiTransp.text;
    }
  }
  const filename = `DANFSe_${invoice.nfse_number || invoice.invoice_number || invoice.id}.pdf`;

  const status: DanfseDocumentStatus =
    invoice.status === "cancelada" || invoice.fiscal_status === "cancelled"
      ? "CANCELLED"
      : "AUTHORIZED";

  const prestadorUf = invoice.company.state?.toString() || "PE";
  const tomadorUf = invoice.client.state?.toString() || undefined;
  const locPrestUf = (invoice.service_location || prestadorUf).toUpperCase();

  // Tributação Municipal (ISSQN) permanece sempre no município da empresa emissora
  if (!parsed.xLocIncid) {
    parsed.xLocIncid = invoice.company.city || parsed.xLocEmi || undefined;
  }

  // Local da Prestação escolhido na emissão (ex: Paulo Afonso / BA / BR)
  if (invoice.service_municipality_name) {
    parsed.xLocPrestacao = invoice.service_municipality_name;
  }
  if (invoice.service_municipality_code) {
    parsed.cLocPrestacao = invoice.service_municipality_code;
    if (parsed.ibscbsParsed) {
      parsed.ibscbsParsed.cLocalidadeIncid =
        parsed.ibscbsParsed.cLocalidadeIncid || invoice.service_municipality_code;
      if (!parsed.ibscbsParsed.xLocalidadeIncid && invoice.service_municipality_name) {
        parsed.ibscbsParsed.xLocalidadeIncid = `${invoice.service_municipality_name.toUpperCase()} / ${locPrestUf}`;
      }
    }
  }

  // Tributação Municipal (ISSQN) permanece sempre no município da empresa emissora
  const pdfBuffer = await generateDanfsePdf({
    nfse: parsed,
    status,
    prestadorUf,
    tomadorMunicipio: invoice.client.city ?? undefined,
    tomadorUf,
    locPrestUf,
    locPrestPais: "BR",
    locIncidUf: prestadorUf,
    locIncidPais: "BR",
  });

  return { pdfBuffer, filename };
}
