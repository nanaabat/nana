import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "@/config/env";
import { E2E_BODY_PREFIX, isE2eEncryptedBody } from "@/lib/chat/e2e-envelope";

export { E2E_BODY_PREFIX, isE2eEncryptedBody };

/** Server at-rest envelope (vault, lounge, legacy DMs). */
export const DM_BODY_ENC_PREFIX = "enc:v1:";
function keyFromMaterial(material: string): Buffer {
  return createHash("sha256").update(`esi-dm-v1:${material}`, "utf8").digest();
}

/**
 * Resolve the 32-byte AES key.
 * Prefer ESI_DM_ENCRYPTION_KEY (64 hex chars, or base64/base64url of 32 bytes).
 * Fall back to a derived key from SUPABASE_SERVICE_ROLE_KEY so deploy envs encrypt
 * without a new secret on day one.
 */
export function resolveDmEncryptionKey(): Buffer | null {
  const raw = env.ESI_DM_ENCRYPTION_KEY.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    try {
      const b64 = Buffer.from(raw, "base64");
      if (b64.length === 32) return b64;
    } catch {
      /* try base64url */
    }
    try {
      const b64url = Buffer.from(raw, "base64url");
      if (b64url.length === 32) return b64url;
    } catch {
      /* ignore */
    }
    console.error("[dm-crypto] ESI_DM_ENCRYPTION_KEY must be 32 bytes (64 hex or base64)");
    return null;
  }

  const fallback = env.SUPABASE_SERVICE_ROLE_KEY.trim();
  if (fallback) return keyFromMaterial(fallback);
  return null;
}

export function isEncryptedDmBody(stored: string): boolean {
  return stored.startsWith(DM_BODY_ENC_PREFIX);
}

/** Encrypt plaintext for at-rest storage. Returns plaintext when no key is configured (local). */
export function encryptDmBody(plaintext: string): string {
  // Never re-wrap client E2E ciphertext.
  if (isE2eEncryptedBody(plaintext) || isEncryptedDmBody(plaintext)) return plaintext;

  const key = resolveDmEncryptionKey();
  if (!key) return plaintext;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([ciphertext, tag]).toString("base64url");
  return `${DM_BODY_ENC_PREFIX}${iv.toString("base64url")}.${payload}`;
}

/**
 * Decrypt a stored body. Legacy plaintext rows pass through unchanged.
 * Client E2E bodies pass through for browser decrypt.
 * If the row is server-encrypted but no key is available, returns a private placeholder.
 */
export function decryptDmBody(stored: string): string {
  if (isE2eEncryptedBody(stored)) return stored;
  if (!isEncryptedDmBody(stored)) return stored;

  const key = resolveDmEncryptionKey();
  if (!key) return "Encrypted message";

  const rest = stored.slice(DM_BODY_ENC_PREFIX.length);
  const dot = rest.indexOf(".");
  if (dot <= 0) return "Encrypted message";

  try {
    const iv = Buffer.from(rest.slice(0, dot), "base64url");
    const packed = Buffer.from(rest.slice(dot + 1), "base64url");
    if (iv.length !== 12 || packed.length <= 16) return "Encrypted message";

    const tag = packed.subarray(packed.length - 16);
    const ciphertext = packed.subarray(0, packed.length - 16);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    return "Encrypted message";
  }
}

/** Preview-safe decrypt for inbox lists (never expose e2e ciphertext as preview). */
export function decryptDmBodyForPreview(stored: string): string {
  if (isE2eEncryptedBody(stored)) return "Encrypted Line";
  return decryptDmBody(stored);
}
