import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resend } from "resend";

/**
 * Transactional email through Resend.
 * Without RESEND_API_KEY: development prints the email to the server console,
 * production logs a warning and skips it. Sending never throws, so a mail
 * problem can't fail a booking or a sign-up.
 */

export interface EmailAttachment {
  filename: string;
  content: string;
  contentType?: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

let client: Resend | null = null;

export async function sendEmail(msg: EmailMessage): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV !== "production") {
      // Keep a copy of the HTML so the design can be checked in a browser.
      const dir = join(tmpdir(), "slotflow-emails");
      const file = join(dir, `${Date.now()}-${msg.subject.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60)}.html`);
      await mkdir(dir, { recursive: true }).then(() => writeFile(file, msg.html)).catch(() => {});
      console.info(
        `\n[email:dev] RESEND_API_KEY is not set, so this email was not sent.\n` +
          `  To: ${msg.to}\n  Subject: ${msg.subject}\n` +
          (msg.attachments?.length ? `  Attachments: ${msg.attachments.map((a) => a.filename).join(", ")}\n` : "") +
          `  HTML preview: ${file}\n\n${msg.text}\n`,
      );
    } else {
      console.warn(`[email] RESEND_API_KEY is not set; skipped "${msg.subject}".`);
    }
    return false;
  }
  client ??= new Resend(key);
  try {
    const { error } = await client.emails.send({
      from: process.env.EMAIL_FROM || "SlotFlow <onboarding@resend.dev>",
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      replyTo: msg.replyTo,
      attachments: msg.attachments?.map((a) => ({
        filename: a.filename,
        content: Buffer.from(a.content, "utf8"),
        contentType: a.contentType,
      })),
    });
    if (error) {
      console.error(`[email] Resend rejected "${msg.subject}": ${error.name}: ${error.message}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[email] Could not send "${msg.subject}":`, err);
    return false;
  }
}

// ─── Flat, branded HTML building blocks (inline styles for email clients) ────

export const BRAND = { cream: "#FAF6F1", orange: "#FF922B", brown: "#57452C", ink: "#3a2d1a", muted: "#8a7a66", line: "#eadfd2" };

/** Escape user-provided text before putting it into HTML. */
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Only http(s) links may become clickable. */
export function safeHref(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function button(label: string, href: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;background:${BRAND.orange};color:#2b1d0b;font-weight:700;font-size:15px;text-decoration:none;padding:12px 22px;border-radius:10px">${esc(label)}</a>`;
}

/** Label/value rows. Values are HTML (escape them first). */
export function detailRows(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BRAND.line};border-radius:12px;border-collapse:separate;margin:20px 0">${rows
    .map(
      ([label, value], i) =>
        `<tr><td style="padding:12px 16px;width:120px;vertical-align:top;color:${BRAND.muted};font-size:14px;${i ? `border-top:1px solid ${BRAND.line};` : ""}">${esc(label)}</td><td style="padding:12px 16px;vertical-align:top;color:${BRAND.ink};font-size:14px;${i ? `border-top:1px solid ${BRAND.line};` : ""}">${value}</td></tr>`,
    )
    .join("")}</table>`;
}

/** Wraps body HTML in the SlotFlow email frame. */
export function layout({ preheader, heading, body }: { preheader: string; heading: string; body: string }): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.cream};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND.ink}">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.cream}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 18px"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${BRAND.orange};vertical-align:middle"></span><span style="font-weight:800;font-size:18px;color:${BRAND.brown};vertical-align:middle;margin-left:8px">SlotFlow</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid ${BRAND.line};border-radius:16px;padding:32px 28px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${BRAND.brown}">${esc(heading)}</h1>
${body}
</td></tr>
<tr><td style="padding:18px 4px;font-size:12px;color:${BRAND.muted}">Sent by SlotFlow scheduling.</td></tr>
</table></td></tr></table></body></html>`;
}

export function paragraph(html: string): string {
  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${BRAND.ink}">${html}</p>`;
}
