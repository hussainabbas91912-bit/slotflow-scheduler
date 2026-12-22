import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody } from "@/lib/server/api";
import { toBooking } from "@/lib/server/mappers";
import { publicBookingSchema } from "@/lib/server/schemas";
import { assertSlotAvailable, placeholderMeetLink, withSlotLock } from "@/lib/server/scheduling";
import type { IntakeQuestion } from "@/types";

/**
 * POST /api/public/bookings — an invitee books a slot. The slot is re-validated
 * on the server inside a serializable transaction, so a stale page or two
 * simultaneous visitors cannot double-book the host.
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
  const connection = await db.calendarConnection.findUnique({ where: { userId_provider: { userId: host.id, provider: "google" } } });
  const wantsMeet = eventType.locationType === "GOOGLE_MEET";

  const booking = await withSlotLock(async (tx) => {
    await assertSlotAvailable(
      tx,
      host,
      { durationMinutes: eventType.durationMinutes, bufferBeforeMinutes: eventType.bufferBefore, bufferAfterMinutes: eventType.bufferAfter },
      start,
    );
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
        // TODO(part-2): create the real Meet link via Google Calendar conferenceData.
        meetingUrl: wantsMeet ? (connection?.isConnected && connection.autoMeetEnabled ? placeholderMeetLink() : null) : null,
      },
    });
  });
  return json({ booking: toBooking(booking) }, 201);
});
