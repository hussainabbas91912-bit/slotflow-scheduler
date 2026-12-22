import type { NextRequest } from "next/server";
import { db } from "@/lib/server/db";
import { handle, json, requireUser } from "@/lib/server/api";
import { toBooking } from "@/lib/server/mappers";

/** GET /api/bookings?status=upcoming|past|cancelled — the host's bookings (all when omitted). */
export const GET = handle(async (req: NextRequest) => {
  const user = await requireUser();
  const status = req.nextUrl.searchParams.get("status");
  const now = new Date();
  const active = { in: ["CONFIRMED", "RESCHEDULED"] as ("CONFIRMED" | "RESCHEDULED")[] };
  const where =
    status === "upcoming"
      ? { hostId: user.id, status: active, endTimeUtc: { gt: now } }
      : status === "past"
        ? { hostId: user.id, status: active, endTimeUtc: { lte: now } }
        : status === "cancelled"
          ? { hostId: user.id, status: "CANCELLED" as const }
          : { hostId: user.id };
  const rows = await db.booking.findMany({ where, orderBy: { startTimeUtc: status === "upcoming" ? "asc" : "desc" }, take: 500 });
  return json({ bookings: rows.map(toBooking) });
});
