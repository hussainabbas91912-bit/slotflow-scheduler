import type { LocationKind } from "./event-type";

export type BookingStatus = "confirmed" | "cancelled";

export interface IntakeAnswer {
  questionId: string;
  question: string;
  answer: string;
}

export interface Booking {
  id: string;
  eventTypeId: string;
  /** Snapshot of the event title at booking time. */
  eventTitle: string;
  durationMinutes: number;
  /** ISO 8601 instant (UTC). */
  startTime: string;
  /** ISO 8601 instant (UTC). */
  endTime: string;
  inviteeName: string;
  inviteeEmail: string;
  /** IANA timezone the invitee picked on the booking page. */
  inviteeTimezone: string;
  answers: IntakeAnswer[];
  status: BookingStatus;
  locationKind: LocationKind;
  locationDetails: string;
  /** Google Meet (or other) join link, when there is one. */
  meetingUrl: string | null;
  createdAt: string;
  cancelledAt?: string;
  cancelReason?: string;
  /** Invitee's private cancel/reschedule link. Only returned to the invitee right after booking. */
  manageUrl?: string;
  /** Number of times this booking has been moved. */
  rescheduleCount?: number;
}

export interface NewBookingInput {
  eventTypeId: string;
  startTime: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimezone: string;
  answers: IntakeAnswer[];
}
