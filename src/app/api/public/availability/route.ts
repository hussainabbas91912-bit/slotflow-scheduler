import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, handle, json } from "@/lib/server/api";
import { timezoneSchema } from "@/lib/server/schemas";
import { eventRules, slotsForDate } from "@/lib/server/scheduling";
import { findBookingByToken } from "@/lib/server/manage-token";

const querySchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(40),
  eventSlug: z.string().trim().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD"),
  timezone: timezoneSchema,
  /** Invitee manage token while rescheduling: their current booking doesn't block its own slot. */
  token: z.string().max(64).optional(),
});

/**
 * GET /api/public/availability?username=&eventSlug=&date=YYYY-MM-DD&timezone=Area/City
 * Open slots on that date in the invitee's timezone, computed on the server from
 * weekly hours, date overrides, confirmed bookings with buffers and (when the host
 * connected it) Google Calendar busy times. 404 when the host is suspended or the
 * event type is inactive.
 */
export const GET = handle(async (req: Request) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    throw new ApiError(400, "Invalid request.", fieldErrors);
  }
  const { username, eventSlug, date, timezone, token } = parsed.data;

  const host = await db.user.findUnique({ where: { username } });
  const eventType =
    host && host.status === "ACTIVE"
      ? await db.eventType.findFirst({ where: { userId: host.id, slug: eventSlug, isActive: true } })
      : null;
  if (!host || !eventType) throw new ApiError(404, "This booking page is unavailable.", { available: [false] });

  let excludeBookingId: string | undefined;
  if (token) {
    const own = await findBookingByToken(token);
    if (own && own.eventTypeId === eventType.id) excludeBookingId = own.id;
  }

  const slots = await slotsForDate({ host, rules: eventRules(eventType), dateKey: date, timezone, excludeBookingId });
  return json(
    { available: true, date, timezone, durationMinutes: eventType.durationMinutes, slots: slots.map((s) => s.toISOString()) },
    { headers: { "Cache-Control": "no-store" } },
  );
});
