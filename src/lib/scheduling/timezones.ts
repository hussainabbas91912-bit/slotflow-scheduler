import { formatInTimeZone } from "date-fns-tz";

export interface TimezoneOption {
  value: string;
  label: string;
  abbr: string;
}

/** Common timezones offered in the dropdown. */
export const TIMEZONES: TimezoneOption[] = [
  { value: "Asia/Karachi", label: "Pakistan Time", abbr: "PKT" },
  { value: "America/New_York", label: "Eastern Time (US & Canada)", abbr: "EST" },
  { value: "America/Chicago", label: "Central Time (US & Canada)", abbr: "CST" },
  { value: "America/Denver", label: "Mountain Time (US & Canada)", abbr: "MST" },
  { value: "America/Los_Angeles", label: "Pacific Time (US & Canada)", abbr: "PST" },
  { value: "Europe/London", label: "Greenwich Mean Time (London)", abbr: "GMT" },
  { value: "Europe/Berlin", label: "Central European Time", abbr: "CET" },
  { value: "Asia/Dubai", label: "Gulf Standard Time", abbr: "GST" },
  { value: "Asia/Riyadh", label: "Arabia Standard Time", abbr: "AST" },
  { value: "Asia/Kolkata", label: "India Standard Time", abbr: "IST" },
  { value: "Asia/Singapore", label: "Singapore Time", abbr: "SGT" },
  { value: "Asia/Tokyo", label: "Japan Standard Time", abbr: "JST" },
  { value: "Australia/Sydney", label: "Australian Eastern Time", abbr: "AEST" },
  { value: "UTC", label: "Coordinated Universal Time", abbr: "UTC" },
];

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** "GMT+05:00" style offset for a timezone at a given moment. */
export function utcOffset(tz: string, at: Date = new Date()): string {
  return formatInTimeZone(at, tz, "'GMT'xxx");
}

/** Short label like "PKT" (falls back to the GMT offset). */
export function tzAbbr(tz: string, at: Date = new Date()): string {
  return TIMEZONES.find((t) => t.value === tz)?.abbr ?? utcOffset(tz, at);
}

/** Dropdown options, with the visitor's own timezone added when it is not in the list. */
export function timezoneOptions(extra: string[] = []): TimezoneOption[] {
  const known = new Set(TIMEZONES.map((t) => t.value));
  const additions = [...new Set(extra)]
    .filter((tz) => tz && !known.has(tz))
    .map((tz) => ({ value: tz, label: tz.replace(/_/g, " "), abbr: utcOffset(tz) }));
  return [...additions, ...TIMEZONES];
}
