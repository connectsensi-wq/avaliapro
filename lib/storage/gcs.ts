import { Storage } from "@google-cloud/storage";

export type ProfessionalDocType = "residence" | "cnh" | "council";

export const MAX_DOC_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const DOC_META: Record<
  ProfessionalDocType,
  {
    label: string;
    description: string;
    filenamePrefix: string;
    dbField: "doc_residence_key" | "doc_cnh_key" | "doc_council_key";
  }
> = {
  residence: {
    label: "Comprovante de Residência",
    description: "Conta de água, luz, internet ou contrato recente em PDF",
    filenamePrefix: "Comprovante_Residencia",
    dbField: "doc_residence_key",
  },
  cnh: {
    label: "Carteira Nacional de Habilitação (CNH)",
    description: "Documento legível em PDF (frente e verso ou CNH digital)",
    filenamePrefix: "CNH",
    dbField: "doc_cnh_key",
  },
  council: {
    label: "Carteira do Conselho",
    description: "CRM, CREFITO, CRP, CRN, COREN, etc. em PDF",
    filenamePrefix: "Carteira_Conselho",
    dbField: "doc_council_key",
  },
};

export function isValidDocType(value: string): value is ProfessionalDocType {
  return value === "residence" || value === "cnh" || value === "council";
}

let cachedStorage: Storage | null = null;

function getGcsClient(): { storage: Storage; bucketName: string } {
  const bucketName = process.env.GCS_BUCKET_NAME?.trim();
  const clientEmail = process.env.GCS_CLIENT_EMAIL?.trim();
  const rawPrivateKey = process.env.GCS_PRIVATE_KEY?.trim();
  const projectId = process.env.GCS_PROJECT_ID?.trim();

  if (!bucketName || !clientEmail || !rawPrivateKey) {
    throw new Error(
      "Google Cloud Storage não configurado no servidor (GCS_BUCKET_NAME, GCS_CLIENT_EMAIL, GCS_PRIVATE_KEY)."
    );
  }

  if (!cachedStorage) {
    const privateKey = rawPrivateKey.replace(/\\n/g, "\n");
    cachedStorage = new Storage({
      projectId,
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
    });
  }

  return { storage: cachedStorage, bucketName };
}

export function buildProfessionalDocKey(
  professionalId: string,
  docType: ProfessionalDocType
): string {
  const safeId = professionalId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `professionals/${safeId}/${DOC_META[docType].filenamePrefix.toLowerCase()}.pdf`;
}

export async function getUploadSignedUrl(params: {
  objectKey: string;
  contentType?: string;
  expiresInMinutes?: number;
}): Promise<string> {
  const { storage, bucketName } = getGcsClient();
  const file = storage.bucket(bucketName).file(params.objectKey);
  const expires = Date.now() + (params.expiresInMinutes ?? 10) * 60 * 1000;

  const [url] = await file.getSignedUrl({
    version: "v4",
    action: "write",
    expires,
    contentType: params.contentType || "application/pdf",
  });

  return url;
}

export async function getDownloadSignedUrl(params: {
  objectKey: string;
  downloadFilename: string;
  inline?: boolean;
  expiresInMinutes?: number;
}): Promise<string> {
  const { storage, bucketName } = getGcsClient();
  const file = storage.bucket(bucketName).file(params.objectKey);
  const expires = Date.now() + (params.expiresInMinutes ?? 5) * 60 * 1000;
  const safeName = params.downloadFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const disposition = params.inline
    ? `inline; filename="${safeName}"`
    : `attachment; filename="${safeName}"`;

  const [url] = await file.getSignedUrl({
    version: "v4",
    action: "read",
    expires,
    responseDisposition: disposition,
    responseType: "application/pdf",
  });

  return url;
}

export async function checkGcsObjectExists(objectKey: string): Promise<boolean> {
  const { storage, bucketName } = getGcsClient();
  const [exists] = await storage.bucket(bucketName).file(objectKey).exists();
  return Boolean(exists);
}

export function slugifyName(name: string): string {
  return (name || "profissional")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
}
