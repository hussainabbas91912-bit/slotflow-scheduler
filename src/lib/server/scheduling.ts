import "server-only";
import { formatInTimeZone } from "date-fns-tz";
import { Prisma } from "@/generated/prisma/client";
import { getSlotsForDate, type BusyBlock } from "@/lib/scheduling/slots";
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
 * Throws 409 unless `start` is a slot the host really offers: inside working
 * hours / overrides, outside other meetings and their buffers, within notice
 * and booking window. Same rules as the booking page (src/lib/scheduling/slots.ts).
 */
export async function assertSlotAvailable(
  tx: Tx,
  host: { id: string; timezone: string },
  rules: { durationMinutes: number; bufferBeforeMinutes: number; bufferAfterMinutes: number },
  start: Date,
  excludeBookingId?: string,
) {
  const [weekly, overrides, busy] = await Promise.all([
    tx.availabilityRule.findMany({ where: { userId: host.id } }),
    tx.dateOverride.findMany({ where: { userId: host.id } }),
    busyBlocks(tx, host.id, excludeBookingId),
  ]);
  const availability = toAvailability(host.timezone, weekly, overrides);
  const dateKey = formatInTimeZone(start, host.timezone, "yyyy-MM-dd");
  const slots = getSlotsForDate(dateKey, host.timezone, availability, rules, busy);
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

/** Placeholder Meet link until Google Calendar's conferenceData is wired (Backend Part 2). */
export function placeholderMeetLink(): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const pick = (n: number) => Array.from({ length: n }, () => letters[Math.floor(Math.random() * 26)]).join("");
  return `https://meet.google.com/${pick(3)}-${pick(4)}-${pick(3)}`;
}
