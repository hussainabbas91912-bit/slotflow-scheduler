import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { LOCATION_TO_DB, toEventType } from "@/lib/server/mappers";
import { eventTypeCreateSchema } from "@/lib/server/schemas";

/** GET /api/event-types — the signed-in user's event types. */
export const GET = handle(async () => {
  const user = await requireUser();
  const rows = await db.eventType.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  return json({ eventTypes: rows.map(toEventType) });
});

/** POST /api/event-types — create one (unlimited per user, slug unique per user). */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, eventTypeCreateSchema);
  const clash = await db.eventType.findUnique({ where: { userId_slug: { userId: user.id, slug: input.slug } }, select: { id: true } });
  if (clash) throw new ApiError(409, "You already use this slug.", { slug: ["You already use this slug for another event type."] });
  const row = await db.eventType.create({
    data: {
      userId: user.id,
      title: input.title,
      slug: input.slug,
      description: input.description,
      durationMinutes: input.durationMinutes,
      bufferBefore: input.bufferBeforeMinutes,
      bufferAfter: input.bufferAfterMinutes,
      locationType: LOCATION_TO_DB[input.locationKind],
      // For Google Meet this is the optional fallback join link (validated as https).
      locationDetails: input.locationDetails,
      isActive: input.active,
    },
  });
  return json({ eventType: toEventType(row) }, 201);
});
