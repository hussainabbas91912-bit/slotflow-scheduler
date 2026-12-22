import { db } from "@/lib/server/db";
import { handle, json, parseBody, requireUser } from "@/lib/server/api";
import { toIntegration } from "@/lib/server/mappers";
import { integrationSchema } from "@/lib/server/schemas";

/**
 * Google Calendar connection settings.
 * Part 1 stores the toggles; the real OAuth consent + Calendar API calls are Backend Part 2.
 */
export const GET = handle(async () => {
  const user = await requireUser();
  const c = await db.calendarConnection.findUnique({ where: { userId_provider: { userId: user.id, provider: "google" } } });
  return json({ integration: toIntegration(c) });
});

export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, integrationSchema);
  const data = {
    isConnected: input.connected,
    // TODO(part-2): the Google account email comes from the OAuth token, not the login email.
    email: input.connected ? user.email : null,
    syncEnabled: input.syncEnabled,
    conflictCheck: input.conflictCheck,
    autoMeetEnabled: input.autoCreateMeet,
    // Part 1 records when the user last pressed "Sync now" (never in the future); Part 2 syncs for real.
    lastSyncedAt: input.connected && input.lastSyncedAt ? new Date(Math.min(Date.parse(input.lastSyncedAt), Date.now())) : null,
  };
  const c = await db.calendarConnection.upsert({
    where: { userId_provider: { userId: user.id, provider: "google" } },
    update: data,
    create: { userId: user.id, provider: "google", ...data },
  });
  return json({ integration: toIntegration(c) });
});
