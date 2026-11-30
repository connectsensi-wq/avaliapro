import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export interface EncryptedPayload {
  ciphertext: string; // base64
  iv: string; // base64
  authTag: string; // base64
}

function getMasterKeyBuffer(): Buffer {
  const hex = process.env.CERT_MASTER_KEY?.trim();
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      "Variável de ambiente CERT_MASTER_KEY ausente ou inválida (deve conter 64 caracteres hexadecimais para AES-256-GCM)."
    );
  }
  return Buffer.from(hex, "hex");
}

export function encryptBuffer(plaintext: Buffer): EncryptedPayload {
  const key = getMasterKeyBuffer();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: ciphertext.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptBuffer(payload: EncryptedPayload): Buffer {
  const key = getMasterKeyBuffer();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(payload.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(payload.authTag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64")),
    decipher.final(),
  ]);
}

export function encryptText(text: string): EncryptedPayload {
  return encryptBuffer(Buffer.from(text, "utf8"));
}

export function decryptText(payload: EncryptedPayload): string {
  return decryptBuffer(payload).toString("utf8");
}
