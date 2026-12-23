import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { appUrl } from "@/lib/server/app-url";
import { sendBookingEmails } from "@/lib/server/booking-emails";
import { syncCancelled, syncMoved } from "@/lib/server/calendar-sync";
import { toBooking } from "@/lib/server/mappers";
import { bookingActionSchema } from "@/lib/server/schemas";
import { assertSlotAvailable, withSlotLock } from "@/lib/server/scheduling";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/bookings/:id — { action: "cancel", reason? } or { action: "reschedule", startTime }. Host only. */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const input = await parseBody(req, bookingActionSchema);

  const booking = await db.booking.findFirst({ where: { id, hostId: user.id }, include: { eventType: true } });
  if (!booking) throw new ApiError(404, "Booking not found.");
  if (booking.status === "CANCELLED") throw new ApiError(409, "This booking is already cancelled.");

  if (input.action === "cancel") {
    const row = await db.booking.update({
      where: { id },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: input.reason || null },
    });
    await syncCancelled(row, user);
    await sendBookingEmails("cancelled", { ...row, host: user }, { baseUrl: appUrl(req), actor: "host" });
    return json({ booking: toBooking(row) });
  }

  const start = new Date(input.startTime);
  const row = await withSlotLock(async (tx) => {
    await assertSlotAvailable(
      tx,
      user,
      {
        durationMinutes: booking.durationMinutes,
        bufferBeforeMinutes: booking.eventType?.bufferBefore ?? 0,
        bufferAfterMinutes: booking.eventType?.bufferAfter ?? 0,
      },
      start,
      booking.id,
    );
    return tx.booking.update({
      where: { id },
      data: {
        startTimeUtc: start,
        endTimeUtc: new Date(start.getTime() + booking.durationMinutes * 60_000),
        status: "RESCHEDULED",
        rescheduleCount: { increment: 1 },
      },
    });
  });
  await syncMoved(row, user);
  // The invitee gets a fresh manage link (the old one is replaced).
  await sendBookingEmails("rescheduled", { ...row, host: user }, { baseUrl: appUrl(req), actor: "host", previousStart: booking.startTimeUtc });
  return json({ booking: toBooking(row) });
});
