import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import type { Booking as DbBooking, User } from "@/generated/prisma/client";
import { buildIcs } from "@/lib/scheduling/ics";
import { tzAbbr } from "@/lib/scheduling/timezones";
import type { IntakeAnswer } from "@/types";
import { BRAND, button, detailRows, esc, layout, paragraph, safeHref, sendEmail, type EmailMessage } from "./email";
import { manageUrl, rotateManageToken } from "./manage-token";

/**
 * Booking emails. Every change sends two separate emails: one to the invitee
 * (times in their timezone, manage link, .ics) and one to the host (times in the
 * host's timezone, invitee details, dashboard link).
 *
 * They are sent before the API responds (not in after(), which is best-effort),
 * in parallel. sendEmail() never throws, so a mail problem can't undo a booking.
 */

export type BookingEmailKind = "confirmed" | "rescheduled" | "cancelled";

type BookingWithHost = DbBooking & { host: User };

export interface BookingEmailOptions {
  baseUrl: string;
  /** The invitee's raw manage token when the caller has it; otherwise a new one is issued. */
  manageToken?: string;
  /** Who made the change (cancel / reschedule). */
  actor?: "host" | "invitee";
  /** Start time before a reschedule. */
  previousStart?: Date;
}

function when(start: Date, end: Date, tz: string) {
  return {
    date: formatInTimeZone(start, tz, "EEEE, d MMMM yyyy"),
    time: `${formatInTimeZone(start, tz, "h:mm a")} – ${formatInTimeZone(end, tz, "h:mm a")}`,
    zone: `${tz.replace(/_/g, " ")} (${tzAbbr(tz, start)})`,
    short: formatInTimeZone(start, tz, "EEE d MMM, h:mm a"),
  };
}

function locationText(b: DbBooking, forHost = false): string {
  if (b.locationType === "PHONE") return b.locationDetails ? `Phone call · ${b.locationDetails}` : "Phone call";
  if (b.locationType === "IN_PERSON") return b.locationDetails || "In person";
  return forHost
    ? "Google Meet (no link yet: send one to the invitee, or connect Google Calendar)"
    : "Google Meet (the host will send the link)";
}

/** Meeting link as a clickable link when there is one, else the location as text. */
function whereHtml(b: DbBooking, forHost = false): string {
  const href = b.meetingUrl ? safeHref(b.meetingUrl) : null;
  if (href) {
    return `<a href="${esc(href)}" style="color:${BRAND.brown};font-weight:700">${esc(href.replace(/^https?:\/\//, ""))}</a>`;
  }
  return esc(locationText(b, forHost));
}

/** Plain-text version of a small HTML snippet built here (tags removed, entities decoded). */
function toText(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function answersOf(b: DbBooking): IntakeAnswer[] {
  return (Array.isArray(b.intakeAnswers) ? b.intakeAnswers : []) as unknown as IntakeAnswer[];
}

function answersHtml(b: DbBooking): string {
  const answers = answersOf(b);
  if (!answers.length) return "";
  return (
    `<p style="margin:18px 0 8px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${BRAND.muted}">Answers</p>` +
    answers
      .map(
        (a) =>
          `<p style="margin:0 0 10px;font-size:14px;line-height:1.55;color:${BRAND.ink}"><strong>${esc(a.question)}</strong><br>${esc(a.answer).replace(/\r?\n/g, "<br>")}</p>`,
      )
      .join("")
  );
}

function answersText(b: DbBooking): string {
  const answers = answersOf(b);
  return answers.length ? `\nAnswers:\n${answers.map((a) => `- ${a.question}: ${a.answer}`).join("\n")}\n` : "";
}

function icsFor(b: BookingWithHost, method: "REQUEST" | "CANCEL") {
  const hostName = b.host.name ?? "Host";
  return {
    filename: method === "CANCEL" ? "cancelled.ics" : "invite.ics",
    contentType: `text/calendar; charset=utf-8; method=${method}`,
    content: buildIcs({
      uid: b.id,
      title: `${b.eventTitle} with ${hostName}`,
      description: [
        `${b.eventTitle} booked via SlotFlow.`,
        b.meetingUrl ? `Join: ${b.meetingUrl}` : locationText(b),
        ...answersOf(b).map((a) => `${a.question}: ${a.answer}`),
      ].join("\n"),
      start: b.startTimeUtc,
      end: b.endTimeUtc,
      location: b.meetingUrl ?? locationText(b),
      url: b.meetingUrl ?? undefined,
      organizerName: hostName,
      organizerEmail: b.host.email,
      attendeeName: b.inviteeName,
      attendeeEmail: b.inviteeEmail,
      method,
      // Each reschedule raises the sequence; a cancellation must be newer still.
      sequence: b.rescheduleCount + (method === "CANCEL" ? 1 : 0),
    }),
  };
}

function inviteeEmail(kind: BookingEmailKind, b: BookingWithHost, opts: BookingEmailOptions, link: string | null): EmailMessage {
  const hostName = b.host.name ?? "your host";
  const w = when(b.startTimeUtc, b.endTimeUtc, b.inviteeTimezone);
  const before = opts.previousStart
    ? when(opts.previousStart, new Date(opts.previousStart.getTime() + b.durationMinutes * 60_000), b.inviteeTimezone)
    : null;
  const href = b.meetingUrl ? safeHref(b.meetingUrl) : null;

  const heading =
    kind === "confirmed" ? "You're booked" : kind === "rescheduled" ? "Your meeting has moved" : "Your meeting is cancelled";
  const intro =
    kind === "confirmed"
      ? `Your meeting with <strong>${esc(hostName)}</strong> is confirmed.`
      : kind === "rescheduled"
        ? `${opts.actor === "host" ? `<strong>${esc(hostName)}</strong> moved` : "You moved"} your meeting${before ? ` from ${esc(before.short)}` : ""}. Here are the new details.`
        : `${opts.actor === "host" ? `<strong>${esc(hostName)}</strong> cancelled` : "You cancelled"} your meeting.${b.cancelReason ? ` Reason: “${esc(b.cancelReason)}”` : ""}`;

  const rows: [string, string][] = [
    ["What", `<strong>${esc(b.eventTitle)}</strong>`],
    ["With", esc(hostName)],
    ["When", `${kind === "cancelled" ? `<s>${esc(w.time)}</s>` : esc(w.time)}<br>${esc(w.date)}`],
    ["Time zone", esc(w.zone)],
  ];
  if (kind !== "cancelled") rows.push(["Where", whereHtml(b)]);

  const body =
    paragraph(intro) +
    detailRows(rows) +
    (kind !== "cancelled" && href ? `<p style="margin:0 0 18px">${button("Join meeting", href)}</p>` : "") +
    answersHtml(b) +
    (kind !== "cancelled" && link
      ? paragraph(`Need to change something? <a href="${esc(link)}" style="color:${BRAND.brown};font-weight:700">Reschedule or cancel</a>.`)
      : "") +
    (kind === "cancelled" ? paragraph("The attached file removes the event from your calendar.") : paragraph("The attached invite adds it to your calendar."));

  const subject =
    kind === "confirmed"
      ? `Confirmed: ${b.eventTitle} with ${hostName} on ${w.short}`
      : kind === "rescheduled"
        ? `Updated: ${b.eventTitle} with ${hostName} is now ${w.short}`
        : `Cancelled: ${b.eventTitle} with ${hostName} on ${w.short}`;

  const text = [
    heading,
    "",
    toText(intro),
    "",
    `What: ${b.eventTitle}`,
    `With: ${hostName}`,
    `When: ${w.time}, ${w.date}`,
    `Time zone: ${w.zone}`,
    kind !== "cancelled" ? `Where: ${b.meetingUrl ?? locationText(b)}` : "",
    answersText(b),
    kind !== "cancelled" && link ? `Reschedule or cancel: ${link}` : "",
  ]
    .filter((l) => l !== "")
    .join("\n");

  return {
    to: b.inviteeEmail,
    replyTo: b.host.email,
    subject,
    html: layout({ preheader: subject, heading, body }),
    text,
    attachments: [icsFor(b, kind === "cancelled" ? "CANCEL" : "REQUEST")],
  };
}

function hostEmail(kind: BookingEmailKind, b: BookingWithHost, opts: BookingEmailOptions): EmailMessage {
  const tz = b.host.timezone;
  const w = when(b.startTimeUtc, b.endTimeUtc, tz);
  const before = opts.previousStart ? when(opts.previousStart, new Date(opts.previousStart.getTime() + b.durationMinutes * 60_000), tz) : null;
  const dashboard = `${opts.baseUrl}/dashboard/bookings`;
  const href = b.meetingUrl ? safeHref(b.meetingUrl) : null;

  const heading = kind === "confirmed" ? "New booking" : kind === "rescheduled" ? "Booking rescheduled" : "Booking cancelled";
  const who = `<strong>${esc(b.inviteeName)}</strong>`;
  const intro =
    kind === "confirmed"
      ? `${who} booked <strong>${esc(b.eventTitle)}</strong> with you.`
      : kind === "rescheduled"
        ? `${opts.actor === "host" ? "You moved" : `${who} moved`} <strong>${esc(b.eventTitle)}</strong>${before ? ` from ${esc(before.short)}` : ""}.`
        : `${opts.actor === "host" ? "You cancelled" : `${who} cancelled`} <strong>${esc(b.eventTitle)}</strong>.${b.cancelReason ? ` Reason: “${esc(b.cancelReason)}”` : ""}`;

  const rows: [string, string][] = [
    ["Invitee", `${esc(b.inviteeName)}<br><a href="mailto:${esc(b.inviteeEmail)}" style="color:${BRAND.brown}">${esc(b.inviteeEmail)}</a>`],
    ["When", `${kind === "cancelled" ? `<s>${esc(w.time)}</s>` : esc(w.time)}<br>${esc(w.date)}`],
    ["Time zone", esc(w.zone)],
    ["Their zone", esc(b.inviteeTimezone.replace(/_/g, " "))],
  ];
  if (kind !== "cancelled") rows.push(["Where", whereHtml(b, true)]);

  const body =
    paragraph(intro) +
    detailRows(rows) +
    answersHtml(b) +
    `<p style="margin:18px 0 0">${kind !== "cancelled" && href ? `${button("Join meeting", href)} &nbsp; ` : ""}<a href="${esc(dashboard)}" style="color:${BRAND.brown};font-weight:700">View in dashboard</a></p>`;

  const subject =
    kind === "confirmed"
      ? `New booking: ${b.eventTitle} with ${b.inviteeName} on ${w.short}`
      : kind === "rescheduled"
        ? `Rescheduled: ${b.eventTitle} with ${b.inviteeName} is now ${w.short}`
        : `Cancelled: ${b.eventTitle} with ${b.inviteeName} on ${w.short}`;

  const text = [
    heading,
    "",
    toText(intro),
    "",
    `Invitee: ${b.inviteeName} <${b.inviteeEmail}>`,
    `When: ${w.time}, ${w.date} (${w.zone})`,
    kind !== "cancelled" ? `Where: ${b.meetingUrl ?? locationText(b, true)}` : "",
    answersText(b),
    `Dashboard: ${dashboard}`,
  ]
    .filter((l) => l !== "")
    .join("\n");

  return {
    to: b.host.email,
    replyTo: b.inviteeEmail,
    subject,
    html: layout({ preheader: subject, heading, body }),
    text,
    // The host's own calendar already has the event when Google Calendar sync made it.
    attachments: b.googleEventId ? [] : [icsFor(b, kind === "cancelled" ? "CANCEL" : "REQUEST")],
  };
}

/** Send the invitee and host emails for a booking change. Never throws. */
export async function sendBookingEmails(kind: BookingEmailKind, booking: BookingWithHost, opts: BookingEmailOptions): Promise<void> {
  try {
    let link: string | null = null;
    if (kind !== "cancelled") {
      const token = opts.manageToken ?? (await rotateManageToken(booking.id));
      link = manageUrl(opts.baseUrl, token);
    }
    await Promise.all([sendEmail(inviteeEmail(kind, booking, opts, link)), sendEmail(hostEmail(kind, booking, opts))]);
  } catch (err) {
    console.error("[email] booking emails failed:", err);
  }
}
