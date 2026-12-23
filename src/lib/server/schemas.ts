import "server-only";
import { z } from "zod";
import { isUsernameAllowed } from "./usernames";

/** Zod schemas for every API request body. */

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "Use HH:mm (24h).");

export const timezoneSchema = z.string().max(64).refine((tz) => {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "Unknown timezone.");

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.")
  .max(60);

export const eventTypeCreateSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required.").max(100),
    slug,
    durationMinutes: z.number().int().min(5).max(480),
    description: z.string().trim().max(2000).default(""),
    bufferBeforeMinutes: z.number().int().min(0).max(240).default(0),
    bufferAfterMinutes: z.number().int().min(0).max(240).default(0),
    locationKind: z.enum(["google_meet", "in_person", "phone"]).default("google_meet"),
    locationDetails: z.string().trim().max(300).default(""),
    active: z.boolean().default(true),
  })
  .refine((v) => v.locationKind === "google_meet" || v.locationDetails.length > 0, {
    message: "Add an address or phone number.",
    path: ["locationDetails"],
  })
  .refine((v) => v.locationKind !== "google_meet" || !v.locationDetails || isHttpsUrl(v.locationDetails), {
    message: "The fallback meeting link must be a full https:// link.",
    path: ["locationDetails"],
  });

/** Google Meet event types may keep an optional fallback join link in locationDetails. */
function isHttpsUrl(v: string): boolean {
  return /^https:\/\/[^\s]+\.[^\s]+$/.test(v);
}

export const eventTypeUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    slug,
    durationMinutes: z.number().int().min(5).max(480),
    description: z.string().trim().max(2000),
    bufferBeforeMinutes: z.number().int().min(0).max(240),
    bufferAfterMinutes: z.number().int().min(0).max(240),
    locationKind: z.enum(["google_meet", "in_person", "phone"]),
    locationDetails: z.string().trim().max(300),
    active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.")
  .refine((v) => v.locationKind !== "google_meet" || !v.locationDetails || isHttpsUrl(v.locationDetails), {
    message: "The fallback meeting link must be a full https:// link.",
    path: ["locationDetails"],
  });

const rangeSchema = z.object({ start: HHMM, end: HHMM }).refine((r) => r.end > r.start, "End must be after start.");

function noOverlap(ranges: { start: string; end: string }[]) {
  const s = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  return s.every((r, i) => i === 0 || r.start >= s[i - 1].end);
}

export const availabilitySchema = z.object({
  timezone: timezoneSchema,
  weekly: z
    .array(
      z.object({
        day: z.number().int().min(0).max(6),
        enabled: z.boolean(),
        ranges: z.array(rangeSchema).max(12).refine(noOverlap, "Time ranges overlap."),
      }),
    )
    .length(7)
    .refine((days) => new Set(days.map((d) => d.day)).size === 7, "Each weekday must appear once."),
  overrides: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        kind: z.enum(["unavailable", "custom"]),
        ranges: z.array(rangeSchema).max(12).refine(noOverlap, "Time ranges overlap."),
      }),
    )
    .max(366)
    .refine((o) => new Set(o.map((x) => x.date)).size === o.length, "Only one override per date."),
});

export const intakeQuestionSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1, "Question text is required.").max(200),
  type: z.enum(["text", "textarea"]),
  required: z.boolean(),
});

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    username: z.string().trim().toLowerCase().refine(isUsernameAllowed, "3–30 characters: lowercase letters, numbers and hyphens (not a reserved word)."),
    bio: z.string().trim().max(320),
    avatarUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(500)]),
    brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex color.").transform((v) => v.toUpperCase()),
    timezone: timezoneSchema,
    intakeQuestions: z.array(intakeQuestionSchema).max(10),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const bookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel"), reason: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("reschedule"), startTime: z.iso.datetime({ offset: true }) }),
]);

export const integrationSchema = z.object({
  connected: z.boolean(),
  syncEnabled: z.boolean(),
  conflictCheck: z.boolean(),
  autoCreateMeet: z.boolean(),
  lastSyncedAt: z.iso.datetime({ offset: true }).nullable().optional(),
  configured: z.boolean().optional(),
});

export const publicBookingSchema = z.object({
  eventTypeId: z.string().min(1).max(40),
  startTime: z.iso.datetime({ offset: true }),
  inviteeName: z.string().trim().min(2).max(100),
  inviteeEmail: z.email().max(200),
  inviteeTimezone: timezoneSchema,
  answers: z
    .array(z.object({ questionId: z.string().max(40), question: z.string().max(200), answer: z.string().trim().max(2000) }))
    .max(10),
});
