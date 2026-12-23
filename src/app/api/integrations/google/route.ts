import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { disconnect, getConnection } from "@/lib/server/google-calendar";
import { toIntegration } from "@/lib/server/mappers";
import { integrationSchema } from "@/lib/server/schemas";

/**
 * Google Calendar connection settings. Connecting happens through OAuth
 * (GET /api/integrations/google/connect); this route reads the status, saves
 * the toggles and disconnects ({ connected: false }).
 */
export const GET = handle(async () => {
  const user = await requireUser();
  return json({ integration: toIntegration(await getConnection(user.id)) });
});

export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, integrationSchema);
  const conn = await getConnection(user.id);

  if (!input.connected) {
    if (conn?.isConnected) await disconnect(conn);
  } else if (!conn?.isConnected) {
    throw new ApiError(409, "Connect Google Calendar with the Connect button first.");
  }

  const toggles = {
    syncEnabled: input.syncEnabled,
    conflictCheck: input.conflictCheck,
    // A Meet link is created together with the calendar event, so it needs sync on.
    autoMeetEnabled: input.autoCreateMeet && input.syncEnabled,
  };
  const saved = await db.calendarConnection.upsert({
    where: { userId_provider: { userId: user.id, provider: "google" } },
    update: toggles,
    create: { userId: user.id, provider: "google", ...toggles },
  });
  return json({ integration: toIntegration(saved) });
});
