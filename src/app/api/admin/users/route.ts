import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, handle, json, requireAdmin } from "@/lib/server/api";
import { adminUsersQuerySchema, userSearchWhere, type AdminUserRow } from "@/lib/server/admin";

/** GET /api/admin/users?q=&role=&status=&page=&pageSize= — searchable, filterable user list. ADMIN only. */
export const GET = handle(async (req: NextRequest) => {
  await requireAdmin();
  const parsed = adminUsersQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) throw new ApiError(400, "Invalid query.", z.flattenError(parsed.error).fieldErrors);
  const q = parsed.data;
  const where = userSearchWhere(q);

  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: {
        id: true, name: true, email: true, username: true, avatarUrl: true, image: true,
        role: true, status: true, createdAt: true,
        _count: { select: { eventTypes: true, hostedBookings: true } },
      },
    }),
  ]);
  const users: AdminUserRow[] = rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    username: u.username,
    avatarUrl: u.avatarUrl ?? u.image,
    role: u.role,
    status: u.status,
    eventTypesCount: u._count.eventTypes,
    bookingsCount: u._count.hostedBookings,
    createdAt: u.createdAt.toISOString(),
  }));
  return json({ users, total, page: q.page, pageSize: q.pageSize });
});
