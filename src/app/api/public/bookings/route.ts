import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody } from "@/lib/server/api";
import { appUrl } from "@/lib/server/app-url";
import { sendBookingEmails } from "@/lib/server/booking-emails";
import { syncCreated } from "@/lib/server/calendar-sync";
import { toBooking } from "@/lib/server/mappers";
import { manageUrl, newManageToken } from "@/lib/server/manage-token";
import { publicBookingSchema } from "@/lib/server/schemas";
import { assertSlotAvailable, eventRules, externalBusyAround, fallbackMeetingUrl, withSlotLock } from "@/lib/server/scheduling";
import type { IntakeQuestion } from "@/types";

/**
 * POST /api/public/bookings — an invitee books a slot.
 * The slot is re-checked inside a SERIALIZABLE transaction right before the insert,
 * so a stale page or two simultaneous visitors cannot double-book the host
 * (the losing transaction gets a 409). The response includes the invitee's
 * private manage link for cancelling or rescheduling.
 */
export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, publicBookingSchema);
  const eventType = await db.eventType.findUnique({ where: { id: input.eventTypeId }, include: { user: true } });
  const host = eventType?.user;
  if (!eventType || !eventType.isActive || !host || host.status !== "ACTIVE") throw new ApiError(404, "This booking page is no longer available.");

  // Required intake questions must be answered; unknown question ids are dropped.
  const questions = (Array.isArray(host.intakeQuestions) ? host.intakeQuestions : []) as unknown as IntakeQuestion[];
  const answers = questions
    .map((q) => ({ q, a: input.answers.find((x) => x.questionId === q.id)?.answer ?? "" }))
    .filter(({ q, a }) => {
      if (q.required && !a) throw new ApiError(400, "Invalid request.", { [q.id]: ["This question is required."] });
      return a.length > 0;
    })
    .map(({ q, a }) => ({ questionId: q.id, question: q.label, answer: a }));

  const start = new Date(input.startTime);
  // Calendar busy times are fetched before the transaction (no network calls while it holds locks).
  const calendarBusy = await externalBusyAround(host.id, start);
  const { token, hash } = newManageToken();

  const booking = await withSlotLock(async (tx) => {
    await assertSlotAvailable(tx, host, eventRules(eventType), start, undefined, calendarBusy);
    return tx.booking.create({
      data: {
        eventTypeId: eventType.id,
        hostId: host.id,
        eventTitle: eventType.title,
        durationMinutes: eventType.durationMinutes,
        inviteeName: input.inviteeName,
        inviteeEmail: input.inviteeEmail.toLowerCase(),
        inviteeTimezone: input.inviteeTimezone,
        startTimeUtc: start,
        endTimeUtc: new Date(start.getTime() + eventType.durationMinutes * 60_000),
        intakeAnswers: answers,
        locationType: eventType.locationType,
        locationDetails: eventType.locationDetails,
        meetingUrl: fallbackMeetingUrl(eventType),
        manageTokenHash: hash,
      },
    });
  });

  const base = appUrl(req);
  // Host's Google Calendar event + real Meet link (if connected), then both emails with that link.
  const synced = await syncCreated(booking, host, base);
  await sendBookingEmails("confirmed", { ...synced, host }, { baseUrl: base, manageToken: token });
  return json({ booking: { ...toBooking(synced), manageUrl: manageUrl(base, token) } }, 201);
});
