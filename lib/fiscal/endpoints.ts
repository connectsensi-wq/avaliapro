import type { NfseEnvironment } from "@/lib/fiscal/types";

export interface NfseEndpoints {
  sefinNacional: string;
  adnParametrizacao: string;
  adnContribuintes: string;
}

const ENDPOINTS_BY_ENV: Record<NfseEnvironment, NfseEndpoints> = {
  PRODUCAO_RESTRITA: {
    sefinNacional: "https://sefin.producaorestrita.nfse.gov.br/SefinNacional",
    adnParametrizacao: "https://adn.producaorestrita.nfse.gov.br/parametrizacao",
    adnContribuintes: "https://adn.producaorestrita.nfse.gov.br/contribuintes",
  },
  PRODUCAO: {
    sefinNacional: "https://sefin.nfse.gov.br/SefinNacional",
    adnParametrizacao: "https://adn.nfse.gov.br/parametrizacao",
    adnContribuintes: "https://adn.nfse.gov.br/contribuintes",
  },
};

export function getNfseEndpoints(environment: NfseEnvironment): NfseEndpoints {
  return ENDPOINTS_BY_ENV[environment];
}

export function toTpAmb(environment: NfseEnvironment): "1" | "2" {
  return environment === "PRODUCAO" ? "1" : "2";
}
