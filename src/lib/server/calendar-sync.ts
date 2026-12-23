import "server-only";
import type { Booking, User } from "@/generated/prisma/client";
import type { BusyBlock } from "@/lib/scheduling/slots";
import type { IntakeAnswer } from "@/types";
import { db } from "./db";
import { createEvent, deleteEvent, getConnection, listBusy, moveEvent } from "./google-calendar";

/**
 * Keeps bookings and the host's Google Calendar in step. Every function fails
 * soft: if Google is unreachable, the booking still stands and the error is
 * logged (the emails then use the fallback link or location).
 */

/** Busy times from Google when the host connected it and turned on conflict checking. */
export async function calendarBusy(hostId: string, from: Date, to: Date): Promise<BusyBlock[]> {
  const conn = await getConnection(hostId);
  if (!conn?.isConnected || !conn.conflictCheck) return [];
  try {
    const host = await db.user.findUnique({ where: { id: hostId }, select: { timezone: true } });
    return await listBusy(conn, from, to, host?.timezone ?? "UTC");
  } catch (err) {
    console.error("[gcal] busy lookup failed (continuing without it):", err);
    return [];
  }
}

function description(b: Booking, baseUrl: string): string {
  const answers = (Array.isArray(b.intakeAnswers) ? b.intakeAnswers : []) as unknown as IntakeAnswer[];
  return [
    `Booked with SlotFlow by ${b.inviteeName} <${b.inviteeEmail}>.`,
    ...answers.map((a) => `${a.question}: ${a.answer}`),
    "",
    `Manage: ${baseUrl}/dashboard/bookings`,
  ].join("\n");
}

/**
 * New booking: create the event on the host's calendar and, for Google Meet event
 * types with auto-Meet on, a real Meet link (saved as booking.meetingUrl).
 */
export async function syncCreated(b: Booking, host: User, baseUrl: string): Promise<Booking> {
  const conn = await getConnection(host.id);
  if (!conn?.isConnected || !conn.syncEnabled) return b;
  try {
    const withMeet = b.locationType === "GOOGLE_MEET" && conn.autoMeetEnabled;
    const event = await createEvent(conn, {
      bookingId: b.id,
      summary: `${b.eventTitle} with ${b.inviteeName}`,
      description: description(b, baseUrl),
      start: b.startTimeUtc,
      end: b.endTimeUtc,
      timezone: host.timezone,
      attendee: { email: b.inviteeEmail, name: b.inviteeName },
      location: b.locationType === "GOOGLE_MEET" ? undefined : b.locationDetails || undefined,
      withMeet,
    });
    if (!event) return b;
    return await db.booking.update({
      where: { id: b.id },
      data: { googleEventId: event.id, ...(event.meetUrl ? { meetingUrl: event.meetUrl } : {}) },
    });
  } catch (err) {
    console.error("[gcal] could not create the calendar event:", err);
    return b;
  }
}

/** Rescheduled: move the Google event (its Meet link stays the same). */
export async function syncMoved(b: Booking, host: User): Promise<void> {
  if (!b.googleEventId) return;
  const conn = await getConnection(host.id);
  if (!conn?.isConnected) return;
  try {
    await moveEvent(conn, b.googleEventId, b.startTimeUtc, b.endTimeUtc, host.timezone);
  } catch (err) {
    console.error("[gcal] could not move the calendar event:", err);
  }
}

/** Cancelled: remove the Google event. */
export async function syncCancelled(b: Booking, host: User): Promise<void> {
  if (!b.googleEventId) return;
  const conn = await getConnection(host.id);
  if (!conn?.isConnected) return;
  try {
    await deleteEvent(conn, b.googleEventId);
  } catch (err) {
    console.error("[gcal] could not delete the calendar event:", err);
  }
}
