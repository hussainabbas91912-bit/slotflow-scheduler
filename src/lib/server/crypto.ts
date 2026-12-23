import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function serverSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return secret;
}

/** HMAC-SHA256 keyed with the server secret: a leaked database alone can't brute-force short codes. */
export function hmac(value: string, purpose: string): string {
  return createHmac("sha256", serverSecret()).update(`${purpose}:${value}`).digest("hex");
}

/** SHA-256 for long random tokens (API tokens, manage links). */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Cryptographically random numeric code, e.g. "042917". */
export function randomDigits(length: number): string {
  return Array.from({ length }, () => randomInt(0, 10)).join("");
}

/** URL-safe random token with an optional prefix, e.g. "sf_…". */
export function randomToken(bytes = 32, prefix = ""): string {
  return prefix + randomBytes(bytes).toString("base64url");
}

// ─── Encryption at rest for OAuth tokens (AES-256-GCM) ───────────────────────

let tokenKey: Buffer | null = null;

/** TOKEN_ENCRYPTION_KEY if set, else a key derived from AUTH_SECRET (HKDF-SHA256). */
function encryptionKey(): Buffer {
  if (tokenKey) return tokenKey;
  const material = process.env.TOKEN_ENCRYPTION_KEY || serverSecret();
  tokenKey = Buffer.from(hkdfSync("sha256", material, "slotflow", "calendar-token-encryption-v1", 32));
  return tokenKey;
}

/** "v1.<iv>.<tag>.<ciphertext>" (base64url). */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

/** Null when the value can't be decrypted (wrong key, tampered or malformed). */
export function decrypt(value: string): string | null {
  try {
    const [version, iv, tag, data] = value.split(".");
    if (version !== "v1" || !iv || !tag || !data) return null;
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
