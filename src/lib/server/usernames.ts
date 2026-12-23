import "server-only";
import { db } from "./db";

/** Words that would clash with app routes at /{username}. */
export const RESERVED_USERNAMES = new Set([
  "admin", "api", "dashboard", "login", "signup", "logout", "settings", "extension",
  "403", "404", "_next", "static", "public", "help", "support", "about", "pricing",
  "booking", "verify-email",
]);

export const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

export function isUsernameAllowed(username: string): boolean {
  return USERNAME_PATTERN.test(username) && !RESERVED_USERNAMES.has(username);
}

/** Free username derived from a name or email, e.g. "ayesha-khan-2". */
export async function generateUsername(seed: string): Promise<string> {
  let base = seed
    .toLowerCase()
    .split("@")[0]
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  if (base.length < 3) base = `user-${base}`.replace(/-$/, "") || "user";
  if (RESERVED_USERNAMES.has(base)) base = `${base}-1`;
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const taken = await db.user.findUnique({ where: { username: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
