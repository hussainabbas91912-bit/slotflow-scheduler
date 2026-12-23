import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody } from "@/lib/server/api";
import { appUrl } from "@/lib/server/app-url";
import { sendBookingEmails } from "@/lib/server/booking-emails";
import { syncCancelled, syncMoved } from "@/lib/server/calendar-sync";
import { toBooking } from "@/lib/server/mappers";
import { findBookingByToken } from "@/lib/server/manage-token";
import { publicBookingContext } from "@/lib/server/public-context";
import { bookingActionSchema } from "@/lib/server/schemas";
import { assertSlotAvailable, eventRules, externalBusyAround, withSlotLock } from "@/lib/server/scheduling";

type Ctx = { params: Promise<{ token: string }> };

async function load(ctx: Ctx) {
  const { token } = await ctx.params;
  const booking = await findBookingByToken(token);
  if (!booking) throw new ApiError(404, "This link is invalid or has been replaced by a newer one.");
  return { token, booking };
}

/** Changes are allowed until the meeting starts, and never after cancellation. */
function changeable(b: { status: string; startTimeUtc: Date }) {
  return b.status !== "CANCELLED" && b.startTimeUtc.getTime() > Date.now();
}

/**
 * GET /api/public/manage/:token — the invitee's view of their booking.
 * Includes reschedule data (hours, busy times) while the booking can still change.
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { booking } = await load(ctx);
  const { host, eventType } = booking;
  const canChange = changeable(booking);
  const reschedulable = canChange && host.status === "ACTIVE" && eventType?.isActive === true;
  return json(
    {
      booking: toBooking(booking),
      host: { name: host.name ?? "Your host", username: host.username },
      eventSlug: eventType?.slug ?? null,
      canCancel: canChange,
      reschedule: reschedulable && eventType ? await publicBookingContext(host, eventType, booking.id) : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
});

/** PATCH /api/public/manage/:token — { action: "cancel", reason? } | { action: "reschedule", startTime }. */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const { token, booking } = await load(ctx);
  const input = await parseBody(req, bookingActionSchema);
  if (!changeable(booking)) {
    throw new ApiError(409, booking.status === "CANCELLED" ? "This booking is already cancelled." : "This meeting has already started.");
  }

  if (input.action === "cancel") {
    const row = await db.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: input.reason || null },
    });
    await syncCancelled(row, booking.host);
    await sendBookingEmails("cancelled", { ...row, host: booking.host }, { baseUrl: appUrl(req), actor: "invitee" });
    return json({ booking: toBooking(row) });
  }

  const { host, eventType } = booking;
  if (!eventType || !eventType.isActive || host.status !== "ACTIVE") {
    throw new ApiError(409, "This meeting can no longer be rescheduled online. Please contact the host.");
  }
  const start = new Date(input.startTime);
  const calendarBusy = await externalBusyAround(host.id, start);
  const row = await withSlotLock(async (tx) => {
    await assertSlotAvailable(tx, host, eventRules(eventType), start, booking.id, calendarBusy);
    return tx.booking.update({
      where: { id: booking.id },
      data: {
        startTimeUtc: start,
        endTimeUtc: new Date(start.getTime() + booking.durationMinutes * 60_000),
        status: "RESCHEDULED",
        rescheduleCount: { increment: 1 },
      },
    });
  });
  await syncMoved(row, host);
  await sendBookingEmails("rescheduled", { ...row, host }, {
    baseUrl: appUrl(req),
    manageToken: token,
    actor: "invitee",
    previousStart: booking.startTimeUtc,
  });
  return json({ booking: toBooking(row) });
});
