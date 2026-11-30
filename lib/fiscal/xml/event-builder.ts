import type { NfseEnvironment } from "@/lib/fiscal/types";
import { normalizeDocument } from "@/lib/fiscal/cnpj";
import { toTpAmb } from "@/lib/fiscal/endpoints";
import {
  APP_VER_APLIC,
  NFSE_NAMESPACE,
  formatBrazilDateTime,
} from "@/lib/fiscal/xml/dps-builder";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Monta ID do Pedido de Registro de Evento (TSIdPedRegEvt: "PRE" + 56 digitos = chNFSe(50) + tpEvento(6))
 */
export function buildPedRegEvtId(chNFSe: string, eventCode: number): string {
  const key = chNFSe.replace(/\D/g, "");
  if (key.length !== 50) {
    throw new Error(`chNFSe deve ter 50 digitos (recebido ${key.length}).`);
  }
  const code = String(eventCode).padStart(6, "0");
  return `PRE${key}${code}`;
}

function buildAuthorTag(authorDocument: string): string {
  const clean = normalizeDocument(authorDocument);
  if (clean.length === 11) {
    return `<CPFAutor>${escapeXml(clean)}</CPFAutor>`;
  }
  return `<CNPJAutor>${escapeXml(clean)}</CNPJAutor>`;
}

export interface CancelamentoEventInput {
  environment: NfseEnvironment;
  verAplic?: string;
  dhEvento: Date;
  authorDocument: string; // CNPJ ou CPF
  chNFSe: string; // 50 digitos
  cMotivo: "1" | "2" | "9"; // 1=Erro Emissao, 2=Servico nao prestado, 9=Outros
  xMotivo: string; // min 15 chars
}

export function buildCancelamentoEventXml(input: CancelamentoEventInput): {
  pedRegId: string;
  eventCode: number;
  xml: string;
} {
  const eventCode = 101101;
  const pedRegId = buildPedRegEvtId(input.chNFSe, eventCode);

  const xml = `<?xml version="1.0" encoding="UTF-8"?><pedRegEvento xmlns="${NFSE_NAMESPACE}" versao="1.01"><infPedReg Id="${pedRegId}"><tpAmb>${toTpAmb(
    input.environment
  )}</tpAmb><verAplic>${escapeXml(
    input.verAplic ?? APP_VER_APLIC
  )}</verAplic><dhEvento>${formatBrazilDateTime(
    input.dhEvento
  )}</dhEvento>${buildAuthorTag(input.authorDocument)}<chNFSe>${escapeXml(
    input.chNFSe
  )}</chNFSe><e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>${
    input.cMotivo
  }</cMotivo><xMotivo>${escapeXml(input.xMotivo)}</xMotivo></e101101></infPedReg></pedRegEvento>`;

  return { pedRegId, eventCode, xml };
}

export type ManifestacaoTipo =
  | "CONFIRMACAO_PRESTADOR"
  | "CONFIRMACAO_TOMADOR"
  | "REJEICAO_PRESTADOR"
  | "REJEICAO_TOMADOR";

const MANIFESTACAO_META: Record<
  ManifestacaoTipo,
  { code: number; tag: string; xDesc: string; isRejection: boolean }
> = {
  CONFIRMACAO_PRESTADOR: {
    code: 202201,
    tag: "e202201",
    xDesc: "Manifestação de NFS-e - Confirmação do Prestador",
    isRejection: false,
  },
  CONFIRMACAO_TOMADOR: {
    code: 203202,
    tag: "e203202",
    xDesc: "Manifestação de NFS-e - Confirmação do Tomador",
    isRejection: false,
  },
  REJEICAO_PRESTADOR: {
    code: 202205,
    tag: "e202205",
    xDesc: "Manifestação de NFS-e - Rejeição do Prestador",
    isRejection: true,
  },
  REJEICAO_TOMADOR: {
    code: 203206,
    tag: "e203206",
    xDesc: "Manifestação de NFS-e - Rejeição do Tomador",
    isRejection: true,
  },
};

export interface ManifestacaoEventInput {
  environment: NfseEnvironment;
  verAplic?: string;
  dhEvento: Date;
  authorDocument: string;
  chNFSe: string;
  tipo: ManifestacaoTipo;
  cMotivo?: "1" | "2" | "3" | "4" | "5" | "9"; // obrigatorio nas rejeicoes
  xMotivo?: string;
}

export function buildManifestacaoEventXml(input: ManifestacaoEventInput): {
  pedRegId: string;
  eventCode: number;
  xml: string;
} {
  const meta = MANIFESTACAO_META[input.tipo];
  const pedRegId = buildPedRegEvtId(input.chNFSe, meta.code);

  let eventBody = `<xDesc>${meta.xDesc}</xDesc>`;
  if (meta.isRejection) {
    if (!input.cMotivo) {
      throw new Error("cMotivo e obrigatorio para eventos de rejeicao.");
    }
    eventBody += `<cMotivo>${input.cMotivo}</cMotivo>`;
    if (input.xMotivo) {
      eventBody += `<xMotivo>${escapeXml(input.xMotivo)}</xMotivo>`;
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?><pedRegEvento xmlns="${NFSE_NAMESPACE}" versao="1.01"><infPedReg Id="${pedRegId}"><tpAmb>${toTpAmb(
    input.environment
  )}</tpAmb><verAplic>${escapeXml(
    input.verAplic ?? APP_VER_APLIC
  )}</verAplic><dhEvento>${formatBrazilDateTime(
    input.dhEvento
  )}</dhEvento>${buildAuthorTag(input.authorDocument)}<chNFSe>${escapeXml(
    input.chNFSe
  )}</chNFSe><${meta.tag}>${eventBody}</${meta.tag}></infPedReg></pedRegEvento>`;

  return { pedRegId, eventCode: meta.code, xml };
}
