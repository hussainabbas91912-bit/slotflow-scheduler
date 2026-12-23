import { z } from "zod";
import { db } from "@/lib/server/db";
import { handle, json, parseBody, requireUser } from "@/lib/server/api";
import { createApiToken, toApiTokenDto } from "@/lib/server/api-tokens";

const createSchema = z.object({ name: z.string().trim().min(1, "Give the token a name.").max(60) });

/** GET /api/tokens — the signed-in user's extension tokens (never the token values). */
export const GET = handle(async () => {
  const user = await requireUser();
  const rows = await db.apiToken.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  return json({ tokens: rows.map(toApiTokenDto) });
});

/** POST /api/tokens — { name }. Returns the raw token once; only its hash is stored. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { name } = await parseBody(req, createSchema);
  const { token, row } = await createApiToken(user.id, name);
  return json({ token, apiToken: toApiTokenDto(row) }, { status: 201, headers: { "Cache-Control": "no-store" } });
});
