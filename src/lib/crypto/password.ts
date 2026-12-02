import crypto from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(crypto.argon2);

const ARGON2_MEMORY = 65536; // 64 MiB
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

/**
 * Hashes a password with Argon2id (OpenSSL / Node.js 26 native crypto.argon2)
 * and encodes as a standard PHC string. Never stores plaintext passwords.
 */
export async function hashPasswordArgon2id(password: string): Promise<string> {
  if (!password || password.length < 10) {
    throw new Error("Privileged account password must be at least 10 characters.");
  }
  const nonce = crypto.randomBytes(16);
  const derived = await argon2Async("argon2id", {
    message: password,
    nonce,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH,
    memory: ARGON2_MEMORY,
    passes: ARGON2_PASSES,
  });
  const saltB64 = nonce.toString("base64").replace(/=+$/, "");
  const hashB64 = Buffer.from(derived).toString("base64").replace(/=+$/, "");
  return `$argon2id$v=19$m=${ARGON2_MEMORY},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${saltB64}$${hashB64}`;
}

export async function verifyPasswordArgon2id(password: string, phcHash: string): Promise<boolean> {
  if (!password || !phcHash) return false;
  const parts = phcHash.split("$");
  // Expected: ["", "argon2id", "v=19", "m=...,t=...,p=...", "<salt>", "<hash>"]
  if (parts.length !== 6 || parts[1] !== "argon2id") {
    return false;
  }
  const paramMap = new Map<string, number>();
  for (const segment of (parts[3] ?? "").split(",")) {
    const [k, v] = segment.split("=");
    if (k && v) paramMap.set(k, Number(v));
  }
  const memory = paramMap.get("m") ?? ARGON2_MEMORY;
  const passes = paramMap.get("t") ?? ARGON2_PASSES;
  const parallelism = paramMap.get("p") ?? ARGON2_PARALLELISM;

  const salt = Buffer.from(parts[4] ?? "", "base64");
  const expected = Buffer.from(parts[5] ?? "", "base64");
  if (salt.length < 8 || expected.length < 16) return false;

  const derived = await argon2Async("argon2id", {
    message: password,
    nonce: salt,
    parallelism,
    tagLength: expected.length,
    memory,
    passes,
  });
  const actual = Buffer.from(derived);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}
