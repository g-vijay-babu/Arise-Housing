import crypto from "node:crypto";

export interface EnvelopeCipherPayload {
  v: 1;
  alg: "AES-256-GCM";
  keyVersion: string;
  aad: string;
  wrappedDek: string;
  dekNonce: string;
  dataNonce: string;
  ciphertext: string;
}

export interface KmsKeyProvider {
  getActiveVersion(): string;
  getKek(version: string): Buffer;
}

const DEFAULT_DEV_EPHEMERAL_KEYS = new Map<string, Buffer>();

function decodeKeyMaterial(raw: string, version: string): Buffer {
  const trimmed = raw.trim();
  let buf: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    buf = Buffer.from(trimmed, "hex");
  } else {
    buf = Buffer.from(trimmed, "base64");
  }
  if (buf.length !== 32) {
    throw new Error(`KMS KEK for version "${version}" must decode to exactly 32 bytes (256 bits).`);
  }
  return buf;
}

export function createEnvKmsProvider(): KmsKeyProvider {
  return {
    getActiveVersion(): string {
      return process.env.ARISE_KMS_ACTIVE_KEY_VERSION || "v1";
    },
    getKek(version: string): Buffer {
      const envKeyName = `ARISE_KMS_KEK_${version.toUpperCase()}`;
      const configured = process.env[envKeyName];
      if (configured && !configured.startsWith("replace-with-")) {
        return decodeKeyMaterial(configured, version);
      }
      if (process.env.NODE_ENV === "production") {
        throw new Error(`Missing production KMS KEK environment variable: ${envKeyName}`);
      }
      // Non-production ephemeral process-local key (never hardcoded in source)
      let ephemeral = DEFAULT_DEV_EPHEMERAL_KEYS.get(version);
      if (!ephemeral) {
        ephemeral = crypto.randomBytes(32);
        DEFAULT_DEV_EPHEMERAL_KEYS.set(version, ephemeral);
      }
      return ephemeral;
    },
  };
}

function aesGcmEncrypt(key: Buffer, plaintext: Buffer, aad: string): { nonce: Buffer; ciphertextWithTag: Buffer } {
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    nonce,
    ciphertextWithTag: Buffer.concat([encrypted, tag]),
  };
}

function aesGcmDecrypt(key: Buffer, nonce: Buffer, ciphertextWithTag: Buffer, aad: string): Buffer {
  if (ciphertextWithTag.length < 16) {
    throw new Error("Invalid AES-256-GCM payload: missing authentication tag.");
  }
  const tag = ciphertextWithTag.subarray(ciphertextWithTag.length - 16);
  const encrypted = ciphertextWithTag.subarray(0, ciphertextWithTag.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, nonce);
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

/**
 * Encrypts sensitive data using AES-256-GCM Envelope Encryption:
 * - Random 256-bit DEK per record
 * - Unique 96-bit nonces for both DEK wrap and data encryption
 * - Authenticated Additional Data (AAD) binding (`table:record_id:purpose`)
 * - Versioned KEK managed via KMS provider
 */
export function encryptWithEnvelope(
  plaintext: string,
  aad: string,
  kms: KmsKeyProvider = createEnvKmsProvider()
): string {
  if (!aad || aad.trim().length < 3) {
    throw new Error("AAD context binding is required for envelope encryption.");
  }
  const keyVersion = kms.getActiveVersion();
  const kek = kms.getKek(keyVersion);
  const dek = crypto.randomBytes(32);

  try {
    const wrapped = aesGcmEncrypt(kek, dek, `dek:${keyVersion}:${aad}`);
    const data = aesGcmEncrypt(dek, Buffer.from(plaintext, "utf8"), aad);

    const payload: EnvelopeCipherPayload = {
      v: 1,
      alg: "AES-256-GCM",
      keyVersion,
      aad,
      wrappedDek: wrapped.ciphertextWithTag.toString("base64"),
      dekNonce: wrapped.nonce.toString("base64"),
      dataNonce: data.nonce.toString("base64"),
      ciphertext: data.ciphertextWithTag.toString("base64"),
    };
    return JSON.stringify(payload);
  } finally {
    dek.fill(0);
  }
}

export function decryptWithEnvelope(
  serializedEnvelope: string,
  expectedAad: string,
  kms: KmsKeyProvider = createEnvKmsProvider()
): string {
  const payload = JSON.parse(serializedEnvelope) as EnvelopeCipherPayload;
  if (payload.v !== 1 || payload.alg !== "AES-256-GCM") {
    throw new Error("Unsupported envelope encryption version or algorithm.");
  }
  if (payload.aad !== expectedAad) {
    throw new Error("AAD mismatch: encrypted payload is bound to a different record context.");
  }

  const kek = kms.getKek(payload.keyVersion);
  const dek = aesGcmDecrypt(
    kek,
    Buffer.from(payload.dekNonce, "base64"),
    Buffer.from(payload.wrappedDek, "base64"),
    `dek:${payload.keyVersion}:${expectedAad}`
  );

  try {
    const plaintextBuf = aesGcmDecrypt(
      dek,
      Buffer.from(payload.dataNonce, "base64"),
      Buffer.from(payload.ciphertext, "base64"),
      expectedAad
    );
    return plaintextBuf.toString("utf8");
  } finally {
    dek.fill(0);
  }
}

/**
 * Re-wraps/re-encrypts an existing envelope payload under the active (or specified) KEK version.
 */
export function rotateEnvelopeKey(
  serializedEnvelope: string,
  expectedAad: string,
  kms: KmsKeyProvider = createEnvKmsProvider()
): string {
  const plaintext = decryptWithEnvelope(serializedEnvelope, expectedAad, kms);
  return encryptWithEnvelope(plaintext, expectedAad, kms);
}
