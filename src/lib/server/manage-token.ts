import "server-only";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";

/**
 * Invitee manage links: /booking/<token>. The token is 192 random bits; only its
 * SHA-256 is stored, so a database leak doesn't expose working links.
 */
export function newManageToken(): { token: string; hash: string } {
  const token = randomToken(24);
  return { token, hash: sha256(token) };
}

export function manageUrl(base: string, token: string): string {
  return `${base}/booking/${token}`;
}

/** Replace a booking's token (old links stop working) and return the new raw token. */
export async function rotateManageToken(bookingId: string): Promise<string> {
  const { token, hash } = newManageToken();
  await db.booking.update({ where: { id: bookingId }, data: { manageTokenHash: hash } });
  return token;
}

export function findBookingByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return Promise.resolve(null);
  return db.booking.findUnique({
    where: { manageTokenHash: sha256(token) },
    include: { eventType: true, host: true },
  });
}
