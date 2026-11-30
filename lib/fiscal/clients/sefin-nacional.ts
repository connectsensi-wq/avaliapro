import type { NfseEnvironment } from "@/lib/fiscal/types";
import { getNfseEndpoints } from "@/lib/fiscal/endpoints";
import { gzipToBase64, gunzipFromBase64 } from "@/lib/fiscal/compression";
import {
  fiscalHttpsRequest,
  type MtlsCredentials,
} from "@/lib/fiscal/http/mtls-client";

export interface MensagemProcessamento {
  codigo?: string;
  descricao?: string;
  complemento?: string;
  Codigo?: string;
  Descricao?: string;
  Complemento?: string;
}

export function normalizeMensagensProcessamento(
  raw?: MensagemProcessamento[] | MensagemProcessamento | null
): MensagemProcessamento[] | undefined {
  if (!raw) return undefined;
  const list = Array.isArray(raw) ? raw : [raw];
  const normalized = list
    .filter(Boolean)
    .map((m) => ({
      codigo: m.codigo ?? m.Codigo,
      descricao: m.descricao ?? m.Descricao,
      complemento: m.complemento ?? m.Complemento,
    }));
  return normalized.length > 0 ? normalized : undefined;
}

export interface SefinNfsePostSuccess {
  tipoAmbiente: 1 | 2;
  versaoAplicativo: string;
  dataHoraProcessamento: string;
  idDps: string;
  chaveAcesso: string;
  nfseXmlGZipB64: string;
  alertas?: MensagemProcessamento[];
}

export interface SefinNfsePostError {
  tipoAmbiente: 1 | 2;
  versaoAplicativo: string;
  dataHoraProcessamento: string;
  idDPS?: string;
  erros?: MensagemProcessamento[];
  erro?: MensagemProcessamento;
}

export interface SefinNfseGetSuccess {
  tipoAmbiente: 1 | 2;
  versaoAplicativo: string;
  dataHoraProcessamento: string;
  chaveAcesso: string;
  nfseXmlGZipB64: string;
}

export interface SefinDpsGetSuccess {
  tipoAmbiente: 1 | 2;
  versaoAplicativo: string;
  dataHoraProcessamento: string;
  idDps: string;
  chaveAcesso: string;
}

export interface SefinEventoSuccess {
  tipoAmbiente: 1 | 2;
  versaoAplicativo: string;
  dataHoraProcessamento: string;
  eventoXmlGZipB64: string;
}

export async function sefinEmitirNfse(
  dpsXmlAssinado: string,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  const dpsXmlGZipB64 = gzipToBase64(dpsXmlAssinado);

  const res = await fiscalHttpsRequest<SefinNfsePostSuccess & SefinNfsePostError>({
    method: "POST",
    url: `${base}/nfse`,
    body: { dpsXmlGZipB64 },
    credentials,
  });

  const nfseXml =
    res.ok && res.data?.nfseXmlGZipB64
      ? gunzipFromBase64(res.data.nfseXmlGZipB64)
      : null;

  return {
    ...res,
    nfseXml,
  };
}

export async function sefinConsultarNfse(
  chaveAcesso: string,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  const res = await fiscalHttpsRequest<SefinNfseGetSuccess & SefinNfsePostError>({
    method: "GET",
    url: `${base}/nfse/${encodeURIComponent(chaveAcesso)}`,
    credentials,
  });

  const nfseXml =
    res.ok && res.data?.nfseXmlGZipB64
      ? gunzipFromBase64(res.data.nfseXmlGZipB64)
      : null;

  return { ...res, nfseXml };
}

export async function sefinConsultarDps(
  idDps: string,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  return fiscalHttpsRequest<SefinDpsGetSuccess & SefinNfsePostError>({
    method: "GET",
    url: `${base}/dps/${encodeURIComponent(idDps)}`,
    credentials,
  });
}

export async function sefinVerificarDpsExiste(
  idDps: string,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  return fiscalHttpsRequest<null>({
    method: "HEAD",
    url: `${base}/dps/${encodeURIComponent(idDps)}`,
    credentials,
  });
}

export async function sefinRegistrarEvento(
  chaveAcesso: string,
  pedRegEventoXmlAssinado: string,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  const pedidoRegistroEventoXmlGZipB64 = gzipToBase64(pedRegEventoXmlAssinado);

  const res = await fiscalHttpsRequest<SefinEventoSuccess & SefinNfsePostError>({
    method: "POST",
    url: `${base}/nfse/${encodeURIComponent(chaveAcesso)}/eventos`,
    body: { pedidoRegistroEventoXmlGZipB64 },
    credentials,
  });

  const eventoXml =
    res.ok && res.data?.eventoXmlGZipB64
      ? gunzipFromBase64(res.data.eventoXmlGZipB64)
      : null;

  return { ...res, eventoXml };
}

export async function sefinConsultarEvento(
  chaveAcesso: string,
  tipoEvento: number,
  numSeqEvento: number,
  environment: NfseEnvironment,
  credentials: MtlsCredentials
) {
  const base = getNfseEndpoints(environment).sefinNacional;
  const res = await fiscalHttpsRequest<SefinEventoSuccess & SefinNfsePostError>({
    method: "GET",
    url: `${base}/nfse/${encodeURIComponent(chaveAcesso)}/eventos/${tipoEvento}/${numSeqEvento}`,
    credentials,
  });

  const eventoXml =
    res.ok && res.data?.eventoXmlGZipB64
      ? gunzipFromBase64(res.data.eventoXmlGZipB64)
      : null;

  return { ...res, eventoXml };
}
