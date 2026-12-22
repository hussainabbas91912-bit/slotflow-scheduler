import { db } from "@/lib/server/db";
import { ApiError, handle, json } from "@/lib/server/api";
import { toAvailability, toBranding, toEventType, toProfile } from "@/lib/server/mappers";
import { busyBlocks } from "@/lib/server/scheduling";
import type { PublicBookingContext } from "@/types";

type Ctx = { params: Promise<{ username: string; eventSlug: string }> };

/**
 * GET /api/public/:username/:eventSlug — unauthenticated booking page data.
 * 404 for unknown users, suspended users and inactive event types.
 * Busy times are returned without any invitee details.
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { username, eventSlug } = await ctx.params;
  const host = await db.user.findUnique({ where: { username: username.toLowerCase() } });
  if (!host || host.status !== "ACTIVE") throw new ApiError(404, "Booking page not found.");
  const eventType = await db.eventType.findFirst({ where: { userId: host.id, slug: eventSlug, isActive: true } });
  if (!eventType) throw new ApiError(404, "Booking page not found.");

  const [rules, overrides, busy] = await Promise.all([
    db.availabilityRule.findMany({ where: { userId: host.id } }),
    db.dateOverride.findMany({ where: { userId: host.id } }),
    busyBlocks(db, host.id),
  ]);
  const profile = toProfile(host);
  const context: PublicBookingContext = {
    profile: { ...profile, email: "" }, // never expose the host's email publicly
    eventType: toEventType(eventType),
    branding: toBranding(host),
    availability: toAvailability(host.timezone, rules, overrides),
    busy,
  };
  return json(context, { headers: { "Cache-Control": "no-store" } });
});
