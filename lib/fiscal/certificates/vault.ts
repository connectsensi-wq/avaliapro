import db from "@/lib/db";
import {
  decryptBuffer,
  decryptText,
  encryptBuffer,
  encryptText,
} from "@/lib/fiscal/crypto";
import {
  parsePfxCertificate,
  type ParsedPfxCertificate,
} from "@/lib/fiscal/certificates/pfx";
import { normalizeDocument } from "@/lib/fiscal/cnpj";

export interface LoadedCompanyCertificate {
  certificateId: string;
  companyId: string;
  pfxBuffer: Buffer;
  passphrase: string;
  parsed: ParsedPfxCertificate;
}

export async function saveCompanyCertificateA1(params: {
  companyId: string;
  pfxBuffer: Buffer;
  passphrase: string;
  label?: string;
  createdBy?: string | null;
}) {
  const company = await db.company.findUnique({
    where: { id: params.companyId },
    select: { id: true, document: true, name: true },
  });

  if (!company) {
    throw new Error("Empresa não encontrada.");
  }

  const parsed = parsePfxCertificate(params.pfxBuffer, params.passphrase);
  if (parsed.isExpired) {
    throw new Error(
      `Certificado expirado em ${parsed.validUntil.toLocaleDateString("pt-BR")}.`
    );
  }

  const companyDoc = normalizeDocument(company.document);
  if (parsed.documentNumber && companyDoc && parsed.documentNumber !== companyDoc) {
    throw new Error(
      `O CNPJ do certificado (${parsed.documentNumber}) não corresponde ao CNPJ da empresa (${companyDoc}).`
    );
  }

  const encPfx = encryptBuffer(params.pfxBuffer);
  const encPass = encryptText(params.passphrase);

  const created = await db.$transaction(async (tx) => {
    await tx.companyCertificate.updateMany({
      where: { companyId: params.companyId, is_active: true },
      data: { is_active: false },
    });

    return tx.companyCertificate.create({
      data: {
        companyId: params.companyId,
        label: params.label?.trim() || parsed.subjectCn,
        subject_cn: parsed.subjectCn,
        cnpj_cert: parsed.documentNumber || null,
        serial_number: parsed.serialNumber,
        issuer: parsed.issuerCn,
        valid_from: parsed.validFrom,
        valid_to: parsed.validUntil,
        pfx_ciphertext: encPfx.ciphertext,
        pfx_iv: encPfx.iv,
        pfx_auth_tag: encPfx.authTag,
        pass_ciphertext: encPass.ciphertext,
        pass_iv: encPass.iv,
        pass_auth_tag: encPass.authTag,
        is_active: true,
        created_by: params.createdBy ?? null,
      },
      select: {
        id: true,
        companyId: true,
        label: true,
        subject_cn: true,
        cnpj_cert: true,
        serial_number: true,
        issuer: true,
        valid_from: true,
        valid_to: true,
        is_active: true,
        created_at: true,
      },
    });
  });

  return created;
}

export async function loadActiveCompanyCertificate(
  companyId: string
): Promise<LoadedCompanyCertificate> {
  const cert = await db.companyCertificate.findFirst({
    where: { companyId, is_active: true },
    orderBy: { created_at: "desc" },
  });

  if (!cert) {
    throw new Error(
      "Nenhum certificado digital A1 ativo encontrado para esta empresa. Faça o upload na aba Empresas."
    );
  }

  if (cert.valid_to < new Date()) {
    throw new Error(
      `O certificado digital A1 da empresa expirou em ${cert.valid_to.toLocaleDateString("pt-BR")}.`
    );
  }

  const pfxBuffer = decryptBuffer({
    ciphertext: cert.pfx_ciphertext,
    iv: cert.pfx_iv,
    authTag: cert.pfx_auth_tag,
  });

  const passphrase = decryptText({
    ciphertext: cert.pass_ciphertext,
    iv: cert.pass_iv,
    authTag: cert.pass_auth_tag,
  });

  const parsed = parsePfxCertificate(pfxBuffer, passphrase);

  return {
    certificateId: cert.id,
    companyId: cert.companyId,
    pfxBuffer,
    passphrase,
    parsed,
  };
}
