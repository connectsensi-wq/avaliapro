import type { NfseEnvironment } from "@/lib/fiscal/types";
import type { MtlsCredentials } from "@/lib/fiscal/http/mtls-client";
import type { MensagemProcessamento } from "@/lib/fiscal/clients/sefin-nacional";

export interface ProviderIssueResult {
  ok: boolean;
  httpStatus: number;
  accessKey?: string;
  dpsId?: string;
  nfseXml?: string | null;
  alerts?: MensagemProcessamento[];
  errors?: MensagemProcessamento[];
  rawResponse?: unknown;
}

export interface ProviderEventResult {
  ok: boolean;
  httpStatus: number;
  eventoXml?: string | null;
  errors?: MensagemProcessamento[];
  rawResponse?: unknown;
}

export interface NfseProvider {
  readonly key: string;
  issue(
    signedDpsXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderIssueResult>;
  registerEvent(
    accessKey: string,
    signedEventXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderEventResult>;
  queryByAccessKey(
    accessKey: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<{ ok: boolean; httpStatus: number; nfseXml?: string | null; rawResponse?: unknown }>;
}
