import { db } from "@/lib/server/db";
import { handle, json, requireUser } from "@/lib/server/api";
import { toAvailability, toBooking, toBranding, toEventType, toIntegration, toProfile } from "@/lib/server/mappers";
import type { AppData } from "@/types";

/** GET /api/dashboard — everything the signed-in host's dashboard needs, in one request. */
export const GET = handle(async () => {
  const user = await requireUser();
  const [eventTypes, bookings, rules, overrides, connection] = await Promise.all([
    db.eventType.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.booking.findMany({ where: { hostId: user.id }, orderBy: { startTimeUtc: "asc" } }),
    db.availabilityRule.findMany({ where: { userId: user.id } }),
    db.dateOverride.findMany({ where: { userId: user.id } }),
    db.calendarConnection.findUnique({ where: { userId_provider: { userId: user.id, provider: "google" } } }),
  ]);
  const data: AppData = {
    profile: toProfile(user),
    eventTypes: eventTypes.map(toEventType),
    bookings: bookings.map(toBooking),
    availability: toAvailability(user.timezone, rules, overrides),
    integration: toIntegration(connection),
    branding: toBranding(user),
  };
  return json(data);
});
