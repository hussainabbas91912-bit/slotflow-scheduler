import "server-only";
import { db } from "./db";
import { ApiError } from "./api";
import { hmac, randomDigits, safeEqualHex } from "./crypto";
import { BRAND, esc, layout, paragraph, sendEmail } from "./email";

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_ATTEMPTS = 5;
/** Minimum gap between two codes for the same email. */
export const RESEND_COOLDOWN_MS = 60_000;
/** At most this many codes per email per hour. */
const MAX_SENDS_PER_HOUR = 5;
const HOUR = 3_600_000;

const PURPOSE = "email-verification";

function verificationEmail(name: string, code: string) {
  const greeting = name ? `Hi ${esc(name.split(" ")[0])},` : "Hi,";
  const html = layout({
    preheader: `Your SlotFlow code is ${code}`,
    heading: "Verify your email",
    body:
      paragraph(`${greeting} enter this code in SlotFlow to finish creating your account:`) +
      `<p style="margin:20px 0;font-size:34px;font-weight:800;letter-spacing:10px;color:${BRAND.brown};background:${BRAND.cream};border:1px solid ${BRAND.line};border-radius:12px;padding:16px;text-align:center;font-family:Menlo,Consolas,monospace">${code}</p>` +
      paragraph(`The code expires in 10 minutes. If you didn't sign up for SlotFlow, you can ignore this email.`),
  });
  const text = `${name ? `Hi ${name.split(" ")[0]},` : "Hi,"}\n\nYour SlotFlow verification code is: ${code}\n\nIt expires in 10 minutes. If you didn't sign up for SlotFlow, ignore this email.`;
  return { subject: `${code} is your SlotFlow verification code`, html, text };
}

export interface CodeStatus {
  expiresAt: string | null;
  resendAvailableAt: string;
}

/** When the current code expires and when another one may be requested. */
export async function codeStatus(email: string): Promise<CodeStatus> {
  const row = await db.verificationCode.findUnique({ where: { email } });
  const now = Date.now();
  if (!row) return { expiresAt: null, resendAvailableAt: new Date(now).toISOString() };
  const cooldownEnds = row.createdAt.getTime() + RESEND_COOLDOWN_MS;
  const windowFull = row.sendCount >= MAX_SENDS_PER_HOUR && now - row.windowStart.getTime() < HOUR;
  const resendAt = Math.max(cooldownEnds, windowFull ? row.windowStart.getTime() + HOUR : 0, now);
  const usable = row.expiresAt.getTime() > now && row.attempts < MAX_ATTEMPTS;
  return { expiresAt: usable ? row.expiresAt.toISOString() : null, resendAvailableAt: new Date(resendAt).toISOString() };
}

/**
 * Create a fresh code (replacing any previous one) and email it.
 * 429 when asked again within a minute or more than 5 times in an hour.
 */
export async function issueCode(user: { email: string; name: string | null }, opts: { enforceLimits: boolean }) {
  const now = Date.now();
  const existing = await db.verificationCode.findUnique({ where: { email: user.email } });
  let sendCount = 1;
  let windowStart = new Date(now);
  if (existing) {
    const inWindow = now - existing.windowStart.getTime() < HOUR;
    if (opts.enforceLimits) {
      const wait = existing.createdAt.getTime() + RESEND_COOLDOWN_MS - now;
      if (wait > 0) throw new ApiError(429, `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another code.`);
      if (inWindow && existing.sendCount >= MAX_SENDS_PER_HOUR) {
        throw new ApiError(429, "Too many codes requested. Please try again in an hour.");
      }
    }
    if (inWindow) {
      sendCount = existing.sendCount + 1;
      windowStart = existing.windowStart;
    }
  }

  const code = randomDigits(6);
  const data = {
    codeHash: hmac(`${user.email}:${code}`, PURPOSE),
    expiresAt: new Date(now + CODE_TTL_MS),
    attempts: 0,
    sendCount,
    windowStart,
    createdAt: new Date(now),
  };
  // Upsert: the old code stops working the moment the new one is stored.
  await db.verificationCode.upsert({ where: { email: user.email }, update: data, create: { email: user.email, ...data } });
  await sendEmail({ to: user.email, ...verificationEmail(user.name ?? "", code) });
}

/** Check a code; on success mark the email verified and delete the code. */
export async function verifyCode(userId: string, email: string, code: string): Promise<void> {
  const row = await db.verificationCode.findUnique({ where: { email } });
  if (!row) throw new ApiError(400, "There's no active code. Request a new one.");
  if (row.expiresAt.getTime() <= Date.now()) throw new ApiError(400, "This code has expired. Request a new one.");

  // Count the attempt first and atomically, so parallel guesses can't exceed the limit.
  const counted = await db.verificationCode.updateMany({
    where: { id: row.id, codeHash: row.codeHash, attempts: { lt: MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) throw new ApiError(429, "Too many incorrect attempts. Request a new code.");

  if (!safeEqualHex(hmac(`${email}:${code}`, PURPOSE), row.codeHash)) {
    const left = MAX_ATTEMPTS - (row.attempts + 1);
    throw new ApiError(
      400,
      left > 0 ? `That code isn't right. ${left} ${left === 1 ? "attempt" : "attempts"} left.` : "Too many incorrect attempts. Request a new code.",
    );
  }

  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { emailVerified: new Date() } }),
    db.verificationCode.delete({ where: { id: row.id } }),
  ]);
}
