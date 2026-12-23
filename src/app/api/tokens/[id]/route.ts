import { db } from "@/lib/server/db";
import { ApiError, handle, requireUser } from "@/lib/server/api";

type Ctx = { params: Promise<{ id: string }> };

/** DELETE /api/tokens/:id — revoke one of your tokens. */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { count } = await db.apiToken.deleteMany({ where: { id, userId: user.id } });
  if (count === 0) throw new ApiError(404, "Token not found.");
  return new Response(null, { status: 204 });
});
