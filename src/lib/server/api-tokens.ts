import "server-only";
import type { ApiToken } from "@/generated/prisma/client";
import { ApiError } from "./api";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";

/**
 * Personal API tokens for the browser extension: "sfx_" + 256 random bits.
 * Only the SHA-256 is stored; the raw token is shown to the user once.
 */
export const MAX_TOKENS_PER_USER = 10;
const TOKEN_PATTERN = /^sfx_[A-Za-z0-9_-]{43}$/;
/** lastUsedAt is written at most this often per token. */
const TOUCH_EVERY_MS = 5 * 60_000;

export function toApiTokenDto(t: ApiToken) {
  return { id: t.id, name: t.name, prefix: t.tokenPrefix, createdAt: t.createdAt.toISOString(), lastUsedAt: t.lastUsedAt?.toISOString() ?? null };
}

export async function createApiToken(userId: string, name: string) {
  const count = await db.apiToken.count({ where: { userId } });
  if (count >= MAX_TOKENS_PER_USER) throw new ApiError(409, `You can have up to ${MAX_TOKENS_PER_USER} tokens. Revoke one first.`);
  const token = randomToken(32, "sfx_");
  const row = await db.apiToken.create({
    data: { userId, name, tokenHash: sha256(token), tokenPrefix: `${token.slice(0, 8)}…` },
  });
  return { token, row };
}

/**
 * The user behind "Authorization: Bearer sfx_…". 401 for a missing, malformed or
 * revoked token; 403 for suspended or unverified accounts.
 */
export async function requireTokenUser(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!TOKEN_PATTERN.test(token)) throw new ApiError(401, "Missing or invalid API token.");
  const row = await db.apiToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!row) throw new ApiError(401, "This token was revoked or doesn't exist.");
  if (row.user.status === "SUSPENDED") throw new ApiError(403, "Your account is suspended.");
  if (!row.user.emailVerified) throw new ApiError(403, "Please verify your email address first.");
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
    await db.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  }
  return row.user;
}
