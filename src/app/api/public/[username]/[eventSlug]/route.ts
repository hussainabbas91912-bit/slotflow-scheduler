import { db } from "@/lib/server/db";
import { ApiError, handle, json } from "@/lib/server/api";
import { publicBookingContext } from "@/lib/server/public-context";

type Ctx = { params: Promise<{ username: string; eventSlug: string }> };

/**
 * GET /api/public/:username/:eventSlug — unauthenticated booking page data.
 * 404 for unknown users, suspended users and inactive event types.
 * Busy times are returned without any invitee details. Exact open slots for a
 * date come from GET /api/public/availability (which also checks Google Calendar).
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { username, eventSlug } = await ctx.params;
  const host = await db.user.findUnique({ where: { username: username.toLowerCase() } });
  if (!host || host.status !== "ACTIVE") throw new ApiError(404, "Booking page not found.");
  const eventType = await db.eventType.findFirst({ where: { userId: host.id, slug: eventSlug, isActive: true } });
  if (!eventType) throw new ApiError(404, "Booking page not found.");
  return json(await publicBookingContext(host, eventType), { headers: { "Cache-Control": "no-store" } });
});
