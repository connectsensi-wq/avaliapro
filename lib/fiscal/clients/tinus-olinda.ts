import type { NfseEnvironment } from "@/lib/fiscal/types";
import {
  fiscalHttpsRequest,
  type MtlsCredentials,
} from "@/lib/fiscal/http/mtls-client";
import {
  TINUS_SOAP_NS,
  parseTinusSoapResponse,
  wrapTinusSoapEnvelope,
  type TinusOperation,
  type TinusParsedResponse,
} from "@/lib/fiscal/xml/tinus-abrasf203-builder";

export const TINUS_OLINDA_ENDPOINTS = {
  PRODUCAO:
    process.env.TINUS_OLINDA_PROD_URL ??
    "https://www.tinus.com.br/csp/olinda/WSNFSE203.Service2.nfseSOAP.cls",
  PRODUCAO_RESTRITA:
    process.env.TINUS_OLINDA_HOMOLOG_URL ??
    "https://www2.tinus.com.br/csp/testeoli/WSNFSE203.Service2.nfseSOAP.cls",
} as const;

export function getTinusOlindaUrl(environment: NfseEnvironment): string {
  return environment === "PRODUCAO"
    ? TINUS_OLINDA_ENDPOINTS.PRODUCAO
    : TINUS_OLINDA_ENDPOINTS.PRODUCAO_RESTRITA;
}

export async function callTinusOlindaSoap(params: {
  operation: TinusOperation;
  signedInnerXml: string;
  environment: NfseEnvironment;
  credentials: MtlsCredentials;
}): Promise<{
  httpStatus: number;
  soapRequest: string;
  soapResponse: string;
  parsed: TinusParsedResponse;
}> {
  const url = getTinusOlindaUrl(params.environment);
  const soapRequest = wrapTinusSoapEnvelope(params.operation, params.signedInnerXml);
  const soapAction = `${TINUS_SOAP_NS}/WSNFSE203.Service2.nfseSOAP.${params.operation}`;

  const res = await fiscalHttpsRequest<string>({
    method: "POST",
    url,
    body: soapRequest,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      Accept: "text/xml, application/xml, */*",
      SOAPAction: `"${soapAction}"`,
    },
    credentials: params.credentials,
    timeoutMs: 45_000,
  });

  const parsed = parseTinusSoapResponse(res.rawBody);
  return {
    httpStatus: res.status,
    soapRequest,
    soapResponse: res.rawBody,
    parsed,
  };
}
