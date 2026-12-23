import { db } from "@/lib/server/db";
import { ApiError, handle, json, requireUser } from "@/lib/server/api";
import { getConnection, listBusy } from "@/lib/server/google-calendar";
import { toIntegration } from "@/lib/server/mappers";

/** POST /api/integrations/google/sync — check the connection by reading the next 7 days. */
export const POST = handle(async () => {
  const user = await requireUser();
  const conn = await getConnection(user.id);
  if (!conn?.isConnected) throw new ApiError(409, "Google Calendar isn't connected.");
  try {
    await listBusy(conn, new Date(), new Date(Date.now() + 7 * 86_400_000), user.timezone);
  } catch (err) {
    console.error("[gcal] sync check failed:", err);
    throw new ApiError(502, "Google Calendar didn't respond. Please try again.");
  }
  const fresh = await getConnection(user.id); // may have been disconnected if access was revoked
  if (!fresh?.isConnected) throw new ApiError(409, "Google access was revoked. Please connect again.");
  const saved = await db.calendarConnection.update({ where: { id: fresh.id }, data: { lastSyncedAt: new Date() } });
  return json({ integration: toIntegration(saved) });
});
