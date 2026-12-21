import { addDays, format } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Availability, DayOfWeek, TimeRange } from "@/types";

export interface BusyBlock {
  startTime: string;
  endTime: string;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

export interface SlotRules {
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

export interface SlotOptions {
  /** Earliest bookable time is now + this many minutes. */
  minimumNoticeMinutes?: number;
  /** How many days ahead invitees can book. */
  maxDaysAhead?: number;
  now?: Date;
}

const MIN = 60_000;

/** Ranges the host works on a given host-local date ("yyyy-MM-dd"). */
export function rangesForHostDate(availability: Availability, date: string): TimeRange[] {
  const override = availability.overrides.find((o) => o.date === date);
  if (override) return override.kind === "unavailable" ? [] : override.ranges;
  const day = new Date(`${date}T12:00:00Z`).getUTCDay() as DayOfWeek;
  const weekly = availability.weekly.find((w) => w.day === day);
  return weekly?.enabled ? weekly.ranges : [];
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Bookable start times on `dateKey` (a calendar date in the invitee's timezone).
 * Respects weekly hours, date overrides, both events' buffers, minimum notice and
 * the booking window. Returns UTC Date objects, sorted.
 */
export function getSlotsForDate(
  dateKey: string,
  inviteeTz: string,
  availability: Availability,
  rules: SlotRules,
  busy: BusyBlock[],
  options: SlotOptions = {},
): Date[] {
  const now = options.now ?? new Date();
  const earliest = now.getTime() + (options.minimumNoticeMinutes ?? 60) * MIN;
  const latest = now.getTime() + (options.maxDaysAhead ?? 60) * 86_400_000;
  const hostTz = availability.timezone;

  const dayStart = fromZonedTime(`${dateKey}T00:00:00`, inviteeTz).getTime();
  const nextKey = format(addDays(new Date(`${dateKey}T12:00:00`), 1), "yyyy-MM-dd");
  const dayEnd = fromZonedTime(`${nextKey}T00:00:00`, inviteeTz).getTime();

  // The invitee's day can touch two host-local dates.
  const firstHostDate = formatInTimeZone(dayStart, hostTz, "yyyy-MM-dd");
  const lastHostDate = formatInTimeZone(dayEnd - 1, hostTz, "yyyy-MM-dd");
  const hostDates = [firstHostDate];
  let cursor = firstHostDate;
  while (cursor < lastHostDate && hostDates.length < 3) {
    cursor = format(addDays(new Date(`${cursor}T12:00:00`), 1), "yyyy-MM-dd");
    hostDates.push(cursor);
  }

  const duration = rules.durationMinutes * MIN;
  const step = Math.min(rules.durationMinutes, 30) * MIN;
  const busyMs = busy.map((b) => ({
    start: new Date(b.startTime).getTime(),
    end: new Date(b.endTime).getTime(),
    before: b.bufferBeforeMinutes * MIN,
    after: b.bufferAfterMinutes * MIN,
  }));

  const slots = new Set<number>();
  for (const hostDate of hostDates) {
    for (const range of rangesForHostDate(availability, hostDate)) {
      const rangeStart = fromZonedTime(`${hostDate}T${range.start}:00`, hostTz).getTime();
      const rangeEnd = fromZonedTime(`${hostDate}T${range.end}:00`, hostTz).getTime();
      for (let start = rangeStart; start + duration <= rangeEnd; start += step) {
        if (start < dayStart || start >= dayEnd) continue;
        if (start < earliest || start > latest) continue;
        const end = start + duration;
        const padStart = start - rules.bufferBeforeMinutes * MIN;
        const padEnd = end + rules.bufferAfterMinutes * MIN;
        const clash = busyMs.some(
          (b) => overlaps(padStart, padEnd, b.start, b.end) || overlaps(start, end, b.start - b.before, b.end + b.after),
        );
        if (!clash) slots.add(start);
      }
    }
  }
  return [...slots].sort((a, b) => a - b).map((ms) => new Date(ms));
}
