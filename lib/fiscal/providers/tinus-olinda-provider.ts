import type { NfseEnvironment } from "@/lib/fiscal/types";
import type { MtlsCredentials } from "@/lib/fiscal/http/mtls-client";
import { callTinusOlindaSoap } from "@/lib/fiscal/clients/tinus-olinda";
import type {
  NfseProvider,
  ProviderEventResult,
  ProviderIssueResult,
} from "@/lib/fiscal/providers/types";

export class TinusOlindaProvider implements NfseProvider {
  readonly key = "tinus_olinda";

  async issue(
    signedRpsXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderIssueResult> {
    const res = await callTinusOlindaSoap({
      operation: "GerarNfseEnvio",
      signedInnerXml: signedRpsXml,
      environment,
      credentials,
    });

    const mappedErrors = (res.parsed.errors ?? []).map((e) => ({
      Codigo: e.codigo,
      Descricao: e.descricao,
      Complemento: e.complemento,
    }));

    return {
      ok: res.parsed.ok,
      httpStatus: res.httpStatus,
      accessKey: res.parsed.accessKey,
      nfseXml: res.parsed.nfseXml,
      errors: mappedErrors,
      rawResponse: {
        httpStatus: res.httpStatus,
        nfseNumber: res.parsed.nfseNumber,
        verificationCode: res.parsed.verificationCode,
        outputXml: res.parsed.outputXml,
      },
    };
  }

  async registerEvent(
    _accessKey: string,
    signedCancelXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderEventResult> {
    const res = await callTinusOlindaSoap({
      operation: "CancelarNfseEnvio",
      signedInnerXml: signedCancelXml,
      environment,
      credentials,
    });

    const mappedErrors = (res.parsed.errors ?? []).map((e) => ({
      Codigo: e.codigo,
      Descricao: e.descricao,
      Complemento: e.complemento,
    }));

    return {
      ok: res.parsed.ok && Boolean(res.parsed.cancelled),
      httpStatus: res.httpStatus,
      eventoXml: res.parsed.outputXml,
      errors: mappedErrors,
      rawResponse: {
        httpStatus: res.httpStatus,
        cancelled: res.parsed.cancelled,
        outputXml: res.parsed.outputXml,
      },
    };
  }

  async queryByRps(
    consultarRpsXml: string,
    environment: NfseEnvironment,
    credentials: MtlsCredentials
  ): Promise<ProviderIssueResult> {
    const res = await callTinusOlindaSoap({
      operation: "ConsultarNfseRpsEnvio",
      signedInnerXml: consultarRpsXml,
      environment,
      credentials,
    });

    const mappedErrors = (res.parsed.errors ?? []).map((e) => ({
      Codigo: e.codigo,
      Descricao: e.descricao,
      Complemento: e.complemento,
    }));

    return {
      ok: res.parsed.ok,
      httpStatus: res.httpStatus,
      accessKey: res.parsed.accessKey,
      nfseXml: res.parsed.nfseXml,
      errors: mappedErrors,
      rawResponse: {
        httpStatus: res.httpStatus,
        nfseNumber: res.parsed.nfseNumber,
        verificationCode: res.parsed.verificationCode,
        outputXml: res.parsed.outputXml,
      },
    };
  }

  async queryByAccessKey() {
    return {
      ok: false,
      httpStatus: 501,
      rawResponse: {
        error: "Consulta por chave nao suportada diretamente na TINUS; utilize ConsultarNfseRpsEnvio.",
      },
    };
  }
}
