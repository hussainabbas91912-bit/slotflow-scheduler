import "server-only";
import type {
  Booking as DbBooking,
  CalendarConnection,
  DateOverride as DbOverride,
  AvailabilityRule,
  EventType as DbEventType,
  User,
} from "@/generated/prisma/client";
import type {
  Availability,
  Booking,
  Branding,
  DayOfWeek,
  EventType,
  GoogleCalendarIntegration,
  IntakeAnswer,
  IntakeQuestion,
  LocationKind,
  UserProfile,
} from "@/types";

/** Prisma rows → the frontend types in src/types (the UI never sees DB shapes). */

const LOCATION_TO_UI: Record<DbEventType["locationType"], LocationKind> = {
  GOOGLE_MEET: "google_meet",
  IN_PERSON: "in_person",
  PHONE: "phone",
};
export const LOCATION_TO_DB = {
  google_meet: "GOOGLE_MEET",
  in_person: "IN_PERSON",
  phone: "PHONE",
} as const;

export function toProfile(u: User): UserProfile {
  return { id: u.id, name: u.name ?? u.email, username: u.username ?? "", email: u.email, timezone: u.timezone };
}

export function toEventType(e: DbEventType): EventType {
  return {
    id: e.id,
    title: e.title,
    slug: e.slug,
    durationMinutes: e.durationMinutes,
    description: e.description,
    bufferBeforeMinutes: e.bufferBefore,
    bufferAfterMinutes: e.bufferAfter,
    locationKind: LOCATION_TO_UI[e.locationType],
    locationDetails: e.locationDetails,
    active: e.isActive,
    createdAt: e.createdAt.toISOString(),
  };
}

export function toBooking(b: DbBooking): Booking {
  return {
    id: b.id,
    eventTypeId: b.eventTypeId ?? "",
    eventTitle: b.eventTitle,
    durationMinutes: b.durationMinutes,
    startTime: b.startTimeUtc.toISOString(),
    endTime: b.endTimeUtc.toISOString(),
    inviteeName: b.inviteeName,
    inviteeEmail: b.inviteeEmail,
    inviteeTimezone: b.inviteeTimezone,
    answers: (Array.isArray(b.intakeAnswers) ? b.intakeAnswers : []) as unknown as IntakeAnswer[],
    status: b.status === "CANCELLED" ? "cancelled" : "confirmed",
    locationKind: LOCATION_TO_UI[b.locationType],
    locationDetails: b.locationDetails,
    meetingUrl: b.meetingUrl,
    createdAt: b.createdAt.toISOString(),
    cancelledAt: b.cancelledAt?.toISOString(),
    cancelReason: b.cancelReason ?? undefined,
    rescheduleCount: b.rescheduleCount,
  };
}

export function toAvailability(timezone: string, rules: AvailabilityRule[], overrides: DbOverride[]): Availability {
  const weekly = ([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((day) => {
    const dayRules = rules.filter((r) => r.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    return {
      day,
      enabled: dayRules.some((r) => r.isEnabled),
      ranges: dayRules.length ? dayRules.map((r) => ({ start: r.startTime, end: r.endTime })) : [{ start: "09:00", end: "17:00" }],
    };
  });
  const byDate = new Map<string, DbOverride[]>();
  for (const o of overrides) byDate.set(o.date, [...(byDate.get(o.date) ?? []), o]);
  return {
    timezone,
    weekly,
    overrides: [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, rows]) =>
        rows.some((r) => r.isUnavailable)
          ? { date, kind: "unavailable" as const, ranges: [] }
          : {
              date,
              kind: "custom" as const,
              ranges: rows
                .filter((r) => r.startTime && r.endTime)
                .map((r) => ({ start: r.startTime!, end: r.endTime! }))
                .sort((a, b) => a.start.localeCompare(b.start)),
            },
      ),
  };
}

export function toBranding(u: User): Branding {
  return {
    avatarUrl: u.avatarUrl ?? u.image ?? "",
    bio: u.bio ?? "",
    accentColor: u.brandColor,
    intakeQuestions: (Array.isArray(u.intakeQuestions) ? u.intakeQuestions : []) as unknown as IntakeQuestion[],
  };
}

export function toIntegration(c: CalendarConnection | null): GoogleCalendarIntegration {
  return {
    connected: c?.isConnected ?? false,
    accountEmail: c?.isConnected ? (c.email ?? null) : null,
    syncEnabled: c?.syncEnabled ?? true,
    conflictCheck: c?.conflictCheck ?? true,
    autoCreateMeet: c?.autoMeetEnabled ?? true,
    lastSyncedAt: c?.lastSyncedAt?.toISOString() ?? null,
    configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };
}
