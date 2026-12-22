import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireAdmin } from "@/lib/server/api";
import { adminUserUpdateSchema, assertCanModify } from "@/lib/server/admin";
import { toBooking, toEventType } from "@/lib/server/mappers";

type Ctx = { params: Promise<{ id: string }> };

async function findTarget(id: string) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user) throw new ApiError(404, "User not found.");
  return user;
}

/** GET /api/admin/users/:id — profile, event types and recent bookings (for the details modal). */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  await requireAdmin();
  const user = await findTarget((await ctx.params).id);
  const [eventTypes, bookings, bookingsCount] = await Promise.all([
    db.eventType.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    db.booking.findMany({ where: { hostId: user.id }, orderBy: { startTimeUtc: "desc" }, take: 10 }),
    db.booking.count({ where: { hostId: user.id } }),
  ]);
  return json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl ?? user.image,
      role: user.role,
      status: user.status,
      timezone: user.timezone,
      bio: user.bio,
      hasPassword: Boolean(user.passwordHash),
      createdAt: user.createdAt.toISOString(),
    },
    eventTypes: eventTypes.map(toEventType),
    recentBookings: bookings.map(toBooking),
    bookingsCount,
  });
});

/**
 * PATCH /api/admin/users/:id — { status: "ACTIVE" | "SUSPENDED" } or { role: "USER" | "ADMIN" }.
 * A suspended user can't sign in, their session ends at its next check, every API
 * call fails with 403 immediately, and their public booking pages return 404.
 */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const target = await findTarget((await ctx.params).id);
  const input = await parseBody(req, adminUserUpdateSchema);

  if ("status" in input && input.status === "SUSPENDED") await assertCanModify(admin.id, target, "suspend");
  if ("role" in input && input.role === "USER") await assertCanModify(admin.id, target, "demote");

  const user = await db.user.update({
    where: { id: target.id },
    data: input,
    select: { id: true, role: true, status: true },
  });
  return json({ user });
});

/** DELETE /api/admin/users/:id — removes the account and everything it owns (cascade). */
export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const admin = await requireAdmin();
  const target = await findTarget((await ctx.params).id);
  await assertCanModify(admin.id, target, "delete");
  await db.user.delete({ where: { id: target.id } });
  return new Response(null, { status: 204 });
});
