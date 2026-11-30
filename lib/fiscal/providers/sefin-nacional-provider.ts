import type { NfseEnvironment } from "@/lib/fiscal/types";
import type { MtlsCredentials } from "@/lib/fiscal/http/mtls-client";
import {
  normalizeMensagensProcessamento,
  sefinEmitirNfse,
  sefinRegistrarEvento,
  sefinConsultarNfse,
} from "@/lib/fiscal/clients/sefin-nacional";
import type {
  NfseProvider,
  ProviderEventResult,
  ProviderIssueResult,
} from "@/lib/fiscal/providers/types";
import { TinusOlindaProvider } from "@/lib/fiscal/providers/tinus-olinda-provider";

export class SefinNacionalProvider implements NfseProvider {
  readonly key = "sefin_nacional";

  async issue(
    signedDpsXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderIssueResult> {
    const res = await sefinEmitirNfse(signedDpsXml, environment, credentials);
    const errors = normalizeMensagensProcessamento(
      res.data?.erros ?? res.data?.erro
    );
    const alerts = normalizeMensagensProcessamento(res.data?.alertas);

    return {
      ok: res.ok && Boolean(res.data?.chaveAcesso),
      httpStatus: res.status,
      accessKey: res.data?.chaveAcesso,
      dpsId: res.data?.idDps ?? res.data?.idDPS,
      nfseXml: res.nfseXml,
      alerts,
      errors,
      rawResponse: res.data ?? res.rawBody,
    };
  }

  async registerEvent(
    accessKey: string,
    signedEventXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderEventResult> {
    const res = await sefinRegistrarEvento(
      accessKey,
      signedEventXml,
      environment,
      credentials
    );
    const errors = normalizeMensagensProcessamento(
      res.data?.erros ?? res.data?.erro
    );

    return {
      ok: res.ok,
      httpStatus: res.status,
      eventoXml: res.eventoXml,
      errors,
      rawResponse: res.data ?? res.rawBody,
    };
  }

  async queryByAccessKey(
    accessKey: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ) {
    const res = await sefinConsultarNfse(accessKey, environment, credentials);
    return {
      ok: res.ok,
      httpStatus: res.status,
      nfseXml: res.nfseXml,
      rawResponse: res.data ?? res.rawBody,
    };
  }
}

const PROVIDERS: Record<string, NfseProvider> = {
  sefin_nacional: new SefinNacionalProvider(),
  tinus_olinda: new TinusOlindaProvider(),
};

export function getNfseProvider(providerKey = "sefin_nacional"): NfseProvider {
  const provider = PROVIDERS[providerKey];
  if (!provider) {
    throw new Error(`Provedor fiscal "${providerKey}" nao registrado.`);
  }
  return provider;
}
