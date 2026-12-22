import { db } from "@/lib/server/db";
import { handle, json, requireAdmin } from "@/lib/server/api";

/** GET /api/admin/stats — platform totals. ADMIN only (checked against the database). */
export const GET = handle(async () => {
  await requireAdmin();
  const [totalUsers, activeUsers, suspendedUsers, admins, totalEventTypes, totalBookings, upcomingBookings] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.user.count({ where: { status: "SUSPENDED" } }),
    db.user.count({ where: { role: "ADMIN" } }),
    db.eventType.count(),
    db.booking.count(),
    db.booking.count({ where: { status: { in: ["CONFIRMED", "RESCHEDULED"] }, startTimeUtc: { gt: new Date() } } }),
  ]);
  return json({ totalUsers, activeUsers, suspendedUsers, admins, totalEventTypes, totalBookings, upcomingBookings });
});
