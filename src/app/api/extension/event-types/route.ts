import { db } from "@/lib/server/db";
import { handle, json } from "@/lib/server/api";
import { requireTokenUser } from "@/lib/server/api-tokens";
import { appUrl } from "@/lib/server/app-url";
import { toEventType } from "@/lib/server/mappers";

/**
 * GET /api/extension/event-types — Authorization: Bearer sfx_…
 * The token owner's active event types with their public booking URLs.
 * (The extension's host_permissions let it call this without CORS headers.)
 */
export const GET = handle(async (req: Request) => {
  const user = await requireTokenUser(req);
  const rows = await db.eventType.findMany({ where: { userId: user.id, isActive: true }, orderBy: { createdAt: "asc" } });
  const base = appUrl(req);
  return json(
    {
      user: { name: user.name ?? user.email, username: user.username },
      eventTypes: rows.map((row) => {
        const e = toEventType(row);
        return {
          id: e.id,
          title: e.title,
          slug: e.slug,
          durationMinutes: e.durationMinutes,
          locationKind: e.locationKind,
          bookingUrl: user.username ? `${base}/${user.username}/${e.slug}` : null,
        };
      }),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});
