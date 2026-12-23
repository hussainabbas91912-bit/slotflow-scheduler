import "server-only";
import { addDays, format } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { Prisma } from "@/generated/prisma/client";
import { getSlotsForDate, type BusyBlock, type SlotRules } from "@/lib/scheduling/slots";
import { ApiError } from "./api";
import { db } from "./db";
import { toAvailability } from "./mappers";

type Tx = Prisma.TransactionClient;

/** Confirmed (or rescheduled) bookings of a host as busy blocks with their event buffers. */
export async function busyBlocks(tx: Tx, hostId: string, excludeBookingId?: string): Promise<BusyBlock[]> {
  const rows = await tx.booking.findMany({
    where: {
      hostId,
      status: { in: ["CONFIRMED", "RESCHEDULED"] },
      endTimeUtc: { gte: new Date(Date.now() - 86_400_000) },
      ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
    },
    select: { startTimeUtc: true, endTimeUtc: true, eventType: { select: { bufferBefore: true, bufferAfter: true } } },
  });
  return rows.map((b) => ({
    startTime: b.startTimeUtc.toISOString(),
    endTime: b.endTimeUtc.toISOString(),
    bufferBeforeMinutes: b.eventType?.bufferBefore ?? 0,
    bufferAfterMinutes: b.eventType?.bufferAfter ?? 0,
  }));
}

/**
 * Busy times from the host's connected calendar (Google), as blocks without buffers.
 * Fails open: if the calendar can't be reached, SlotFlow's own bookings still apply.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- implemented with Google Calendar in the integrations step
export async function externalBusy(_hostId: string, _from: Date, _to: Date): Promise<BusyBlock[]> {
  return [];
}

export function eventRules(e: { durationMinutes: number; bufferBefore: number; bufferAfter: number }): SlotRules {
  return { durationMinutes: e.durationMinutes, bufferBeforeMinutes: e.bufferBefore, bufferAfterMinutes: e.bufferAfter };
}

/** UTC bounds of a calendar day in a timezone, padded by a day on each side for buffers and DST. */
export function paddedDayBounds(dateKey: string, timezone: string): { from: Date; to: Date } {
  const start = fromZonedTime(`${dateKey}T00:00:00`, timezone);
  const next = format(addDays(new Date(`${dateKey}T12:00:00`), 1), "yyyy-MM-dd");
  const end = fromZonedTime(`${next}T00:00:00`, timezone);
  return { from: new Date(start.getTime() - 86_400_000), to: new Date(end.getTime() + 86_400_000) };
}

/**
 * Bookable start times on `dateKey` (a date in `timezone`, the invitee's zone):
 * weekly hours, date overrides, confirmed bookings with buffers, calendar busy
 * times, minimum notice and the booking window.
 */
export async function slotsForDate(opts: {
  host: { id: string; timezone: string };
  rules: SlotRules;
  dateKey: string;
  timezone: string;
  excludeBookingId?: string;
}): Promise<Date[]> {
  const { host, rules, dateKey, timezone, excludeBookingId } = opts;
  const { from, to } = paddedDayBounds(dateKey, timezone);
  const [weekly, overrides, busy, external] = await Promise.all([
    db.availabilityRule.findMany({ where: { userId: host.id } }),
    db.dateOverride.findMany({ where: { userId: host.id } }),
    busyBlocks(db, host.id, excludeBookingId),
    externalBusy(host.id, from, to),
  ]);
  const availability = toAvailability(host.timezone, weekly, overrides);
  return getSlotsForDate(dateKey, timezone, availability, rules, [...busy, ...external]);
}

/**
 * Throws 409 unless `start` is a slot the host really offers: inside working
 * hours / overrides, outside other meetings and their buffers, within notice
 * and booking window. Same rules as the booking page (src/lib/scheduling/slots.ts).
 * `extraBusy` carries calendar busy times fetched before the transaction.
 */
export async function assertSlotAvailable(
  tx: Tx,
  host: { id: string; timezone: string },
  rules: SlotRules,
  start: Date,
  excludeBookingId?: string,
  extraBusy: BusyBlock[] = [],
) {
  const [weekly, overrides, busy] = await Promise.all([
    tx.availabilityRule.findMany({ where: { userId: host.id } }),
    tx.dateOverride.findMany({ where: { userId: host.id } }),
    busyBlocks(tx, host.id, excludeBookingId),
  ]);
  const availability = toAvailability(host.timezone, weekly, overrides);
  const dateKey = formatInTimeZone(start, host.timezone, "yyyy-MM-dd");
  const slots = getSlotsForDate(dateKey, host.timezone, availability, rules, [...busy, ...extraBusy]);
  if (!slots.some((s) => s.getTime() === start.getTime())) {
    throw new ApiError(409, "That time is no longer available. Please pick another slot.");
  }
}

/** Run in a SERIALIZABLE transaction so two people can't grab the same slot. */
export async function withSlotLock<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await db.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") {
      throw new ApiError(409, "Someone just booked that time. Please pick another slot.");
    }
    throw err;
  }
}

/** Busy times around `start` from the host's calendar, fetched before a booking transaction. */
export function externalBusyAround(hostId: string, start: Date): Promise<BusyBlock[]> {
  return externalBusy(hostId, new Date(start.getTime() - 86_400_000), new Date(start.getTime() + 2 * 86_400_000));
}

/**
 * Join link stored on a booking when no Google Meet link was created: for Google Meet
 * event types, the host's fallback link (locationDetails) if it is an https URL.
 */
export function fallbackMeetingUrl(e: { locationType: string; locationDetails: string }): string | null {
  if (e.locationType !== "GOOGLE_MEET") return null;
  return /^https:\/\/\S+$/.test(e.locationDetails) ? e.locationDetails : null;
}
