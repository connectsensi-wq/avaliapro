import { SignedXml } from "xml-crypto";
import { DOMParser } from "@xmldom/xmldom";

export type SignatureAlgorithm = "rsa-sha256" | "rsa-sha1";

export interface SignXmlOptions {
  tagToSign:
    | "infDPS"
    | "infPedReg"
    | "InfDeclaracaoPrestacaoServico"
    | "InfPedidoCancelamento"
    | "LoteRps";
  certPem: string;
  keyPem: string;
  algorithm?: SignatureAlgorithm;
}

const ALG_URIS = {
  "rsa-sha256": {
    signature: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
    digest: "http://www.w3.org/2001/04/xmlenc#sha256",
  },
  "rsa-sha1": {
    signature: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
    digest: "http://www.w3.org/2000/09/xmldsig#sha1",
  },
} as const;

const C14N_URI = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const ENVELOPED_URI = "http://www.w3.org/2000/09/xmldsig#enveloped-signature";

const SIGNATURE_PARENT_TAG: Record<SignXmlOptions["tagToSign"], string> = {
  infDPS: "DPS",
  infPedReg: "pedRegEvento",
  InfDeclaracaoPrestacaoServico: "Rps",
  InfPedidoCancelamento: "Pedido",
  LoteRps: "EnviarLoteRpsSincronoEnvio",
};

/**
 * Assina XML no padrao XMLDSIG Enveloped (Sefin Nacional v1.01 e ABRASF 2.03 / TINUS),
 * referenciando o atributo Id da tag informada e inserindo <Signature> no elemento pai correto.
 */
export function signXmlEnveloped(xml: string, options: SignXmlOptions): string {
  const alg = ALG_URIS[options.algorithm ?? "rsa-sha256"];
  const rootTag = SIGNATURE_PARENT_TAG[options.tagToSign];

  const sig = new SignedXml({
    privateKey: options.keyPem,
    publicCert: options.certPem,
    signatureAlgorithm: alg.signature,
    canonicalizationAlgorithm: C14N_URI,
  });

  sig.addReference({
    xpath: `//*[local-name(.)='${options.tagToSign}']`,
    transforms: [ENVELOPED_URI, C14N_URI],
    digestAlgorithm: alg.digest,
  });

  sig.computeSignature(xml, {
    location: {
      reference: `//*[local-name(.)='${rootTag}']`,
      action: "append",
    },
  });

  return sig.getSignedXml();
}

export function verifyXmlSignature(signedXml: string, certPem: string): boolean {
  const doc = new DOMParser().parseFromString(signedXml, "text/xml");
  const signatureNode = doc.getElementsByTagNameNS(
    "http://www.w3.org/2000/09/xmldsig#",
    "Signature"
  )[0];
  if (!signatureNode) return false;

  const verifier = new SignedXml({ publicCert: certPem });
  verifier.loadSignature(signatureNode.toString());
  return verifier.checkSignature(signedXml);
}
