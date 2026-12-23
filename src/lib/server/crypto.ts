import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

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
