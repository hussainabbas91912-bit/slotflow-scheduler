import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "./api";
import { db } from "./db";

/** Shapes returned by /api/admin/* (also used by the admin UI). */
export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  avatarUrl: string | null;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  eventTypesCount: number;
  bookingsCount: number;
  createdAt: string;
};

export const adminUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminUserUpdateSchema = z.union(
  [z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) }).strict(), z.object({ role: z.enum(["USER", "ADMIN"]) }).strict()],
  { error: 'Send exactly one change: { "status": "ACTIVE" | "SUSPENDED" } or { "role": "USER" | "ADMIN" }.' },
);

export function userSearchWhere(q: z.infer<typeof adminUsersQuerySchema>): Prisma.UserWhereInput {
  return {
    ...(q.role ? { role: q.role } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(q.q
      ? {
          OR: [
            { name: { contains: q.q, mode: "insensitive" } },
            { email: { contains: q.q, mode: "insensitive" } },
            { username: { contains: q.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

/**
 * Guards for actions on another account: an admin can't lock themself out,
 * and the platform always keeps at least one active admin.
 */
export async function assertCanModify(
  actorId: string,
  target: { id: string; role: "USER" | "ADMIN"; status: "ACTIVE" | "SUSPENDED" },
  change: "suspend" | "demote" | "delete",
) {
  if (target.id === actorId) {
    throw new ApiError(400, `You can't ${change} your own account.`);
  }
  if (target.role === "ADMIN" && target.status === "ACTIVE") {
    const activeAdmins = await db.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
    if (activeAdmins <= 1) throw new ApiError(409, `You can't ${change} the last active admin.`);
  }
}
