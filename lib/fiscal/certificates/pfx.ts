import forge from "node-forge";
import { normalizeDocument } from "@/lib/fiscal/cnpj";

export interface ParsedPfxCertificate {
  certPem: string;
  keyPem: string;
  caChainPem: string[];
  subjectCn: string;
  issuerCn: string;
  serialNumber: string;
  validFrom: Date;
  validUntil: Date;
  documentNumber: string; // CNPJ (14) ou CPF (11) extraido do certificado
  isExpired: boolean;
  daysUntilExpiry: number;
}

const ICP_BRASIL_OID_CNPJ = "2.16.76.1.3.3";
const ICP_BRASIL_OID_CPF = "2.16.76.1.3.1";

function extractDocumentFromSan(cert: forge.pki.Certificate): string | null {
  const sanExt = cert.extensions.find(
    (ext) => ext.name === "subjectAltName" || ext.id === "2.5.29.17"
  ) as { altNames?: Array<{ type: number; value?: unknown }> } | undefined;

  if (!sanExt?.altNames) return null;

  for (const alt of sanExt.altNames) {
    // otherName (type 0) -> ASN.1 SEQUENCE { OID, [0] EXPLICIT value }
    if (alt.type === 0 && alt.value && typeof alt.value === "object") {
      const asn1 = alt.value as forge.asn1.Asn1;
      const children = Array.isArray(asn1.value) ? asn1.value : [];
      if (children.length >= 2) {
        const oid = forge.asn1.derToOid(String(children[0].value));
        if (oid === ICP_BRASIL_OID_CNPJ || oid === ICP_BRASIL_OID_CPF) {
          const inner = children[1];
          const rawVal = extractPrintableAsn1String(inner);
          if (oid === ICP_BRASIL_OID_CNPJ) {
            const clean = normalizeDocument(rawVal);
            if (clean.length >= 14) return clean.slice(0, 14);
          } else if (oid === ICP_BRASIL_OID_CPF) {
            // OID 2.16.76.1.3.1: DDMMAAAA (8) + CPF (11) + ...
            const digits = rawVal.replace(/\D/g, "");
            if (digits.length >= 19) return digits.slice(8, 19);
            if (digits.length >= 11) return digits.slice(0, 11);
          }
        }
      }
    }
  }
  return null;
}

function extractPrintableAsn1String(node: forge.asn1.Asn1): string {
  if (typeof node.value === "string") return node.value;
  if (Array.isArray(node.value)) {
    return node.value.map(extractPrintableAsn1String).join("");
  }
  return "";
}

function extractDocumentFromCn(cn: string): string {
  // Padrao ICP-Brasil frequente: "RAZAO SOCIAL LTDA:12345678000199"
  const colonMatch = cn.match(/:([0-9A-Za-z]{11,14})$/);
  if (colonMatch) {
    return normalizeDocument(colonMatch[1]);
  }
  const digits = cn.replace(/\D/g, "");
  if (digits.length === 14 || digits.length === 11) return digits;
  return "";
}

export function parsePfxCertificate(
  pfxBuffer: Buffer,
  password: string
): ParsedPfxCertificate {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const p12Der = forge.util.createBuffer(pfxBuffer.toString("binary"));
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);
  } catch (err) {
    throw new Error(
      `Falha ao abrir certificado PKCS#12 (.pfx/.p12): senha incorreta ou arquivo corrompido (${
        err instanceof Error ? err.message : "erro desconhecido"
      })`
    );
  }

  const keyBags =
    p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
      forge.pki.oids.pkcs8ShroudedKeyBag
    ] ??
    p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ??
    [];

  const certBags =
    p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];

  const privateKey = keyBags.find((b) => b.key)?.key;
  if (!privateKey) {
    throw new Error("Certificado PFX nao contem chave privada.");
  }

  const certs = certBags
    .map((b) => b.cert)
    .filter((c): c is forge.pki.Certificate => Boolean(c));

  if (certs.length === 0) {
    throw new Error("Certificado PFX nao contem certificado X.509.");
  }

  // Seleciona o certificado leaf (nao-CA) correspondente a chave privada
  const leafCert =
    certs.find((c) => {
      const bc = c.getExtension("basicConstraints") as { cA?: boolean } | null;
      return !bc?.cA;
    }) ?? certs[0];

  const caChainPem = certs
    .filter((c) => c !== leafCert)
    .map((c) => forge.pki.certificateToPem(c));

  const subjectCn = String(leafCert.subject.getField("CN")?.value ?? "Sem CN");
  const issuerCn = String(leafCert.issuer.getField("CN")?.value ?? "Emissor desconhecido");
  const serialNumber = leafCert.serialNumber;
  const validFrom = leafCert.validity.notBefore;
  const validUntil = leafCert.validity.notAfter;
  const now = Date.now();
  const daysUntilExpiry = Math.floor(
    (validUntil.getTime() - now) / (1000 * 60 * 60 * 24)
  );
  const isExpired = validUntil.getTime() < now;

  const documentNumber =
    extractDocumentFromSan(leafCert) ?? extractDocumentFromCn(subjectCn);

  return {
    certPem: forge.pki.certificateToPem(leafCert),
    keyPem: forge.pki.privateKeyToPem(privateKey),
    caChainPem,
    subjectCn,
    issuerCn,
    serialNumber,
    validFrom,
    validUntil,
    documentNumber,
    isExpired,
    daysUntilExpiry,
  };
}

/**
 * Gera um certificado PKCS#12 (.pfx) autoassinado em memoria exclusivamente para testes automatizados.
 */
export function createSelfSignedTestPfx(options: {
  cn: string;
  password: string;
  validDays?: number;
}): Buffer {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 60_000);
  cert.validity.notAfter = new Date(
    Date.now() + (options.validDays ?? 365) * 24 * 60 * 60 * 1000
  );
  const attrs = [
    { name: "commonName", value: options.cn },
    { name: "countryName", value: "BR" },
    { name: "organizationName", value: "Teste NFS-e Nacional" },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: "basicConstraints", cA: false },
    { name: "keyUsage", digitalSignature: true, nonRepudiation: true },
    { name: "extKeyUsage", clientAuth: true },
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], options.password, {
    algorithm: "3des",
  });
  const p12Der = forge.asn1.toDer(p12Asn1).getBytes();
  return Buffer.from(p12Der, "binary");
}
