import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { LOCATION_TO_DB, toEventType } from "@/lib/server/mappers";
import { eventTypeUpdateSchema } from "@/lib/server/schemas";

type Ctx = { params: Promise<{ id: string }> };

/** Loads an event type owned by the user. Someone else's id looks exactly like a missing one (404). */
async function ownEventType(userId: string, id: string) {
  const row = await db.eventType.findFirst({ where: { id, userId } });
  if (!row) throw new ApiError(404, "Event type not found.");
  return row;
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  return json({ eventType: toEventType(await ownEventType(user.id, (await ctx.params).id)) });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const current = await ownEventType(user.id, (await ctx.params).id);
  const input = await parseBody(req, eventTypeUpdateSchema);

  if (input.slug && input.slug !== current.slug) {
    const clash = await db.eventType.findUnique({ where: { userId_slug: { userId: user.id, slug: input.slug } }, select: { id: true } });
    if (clash) throw new ApiError(409, "You already use this slug.", { slug: ["You already use this slug for another event type."] });
  }
  const locationKind = input.locationKind;
  const locationDetails = input.locationDetails ?? current.locationDetails;
  const isMeet = (locationKind ?? (current.locationType === "GOOGLE_MEET" ? "google_meet" : undefined)) === "google_meet";
  if (isMeet && input.locationDetails && !/^https:\/\/\S+\.\S+$/.test(input.locationDetails)) {
    throw new ApiError(400, "Invalid request.", { locationDetails: ["The fallback meeting link must be a full https:// link."] });
  }
  if (locationKind && locationKind !== "google_meet" && !locationDetails.trim()) {
    throw new ApiError(400, "Invalid request.", { locationDetails: ["Add an address or phone number."] });
  }

  const row = await db.eventType.update({
    where: { id: current.id },
    data: {
      title: input.title,
      slug: input.slug,
      description: input.description,
      durationMinutes: input.durationMinutes,
      bufferBefore: input.bufferBeforeMinutes,
      bufferAfter: input.bufferAfterMinutes,
      locationType: locationKind ? LOCATION_TO_DB[locationKind] : undefined,
      // Switching to Google Meet drops an old address/phone unless a fallback link is sent.
      locationDetails: locationKind === "google_meet" ? (input.locationDetails ?? "") : input.locationDetails,
      isActive: input.active,
    },
  });
  return json({ eventType: toEventType(row) });
});

/** Past bookings keep their snapshot (eventTypeId becomes null). */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const current = await ownEventType(user.id, (await ctx.params).id);
  await db.eventType.delete({ where: { id: current.id } });
  return new Response(null, { status: 204 });
});
