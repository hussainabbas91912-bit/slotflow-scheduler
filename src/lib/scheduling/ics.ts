export interface IcsEvent {
  uid: string;
  title: string;
  description: string;
  start: Date;
  end: Date;
  location?: string;
  url?: string;
  organizerName: string;
  organizerEmail: string;
  attendeeName: string;
  attendeeEmail: string;
  /** REQUEST adds or updates the event in calendars; CANCEL removes it. Default REQUEST. */
  method?: "REQUEST" | "CANCEL";
  /** Raise on every change so calendars apply updates (the reschedule count works). */
  sequence?: number;
}

function stamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** RFC 5545 TEXT escaping: backslash, semicolon, comma and newlines. */
function escape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545 calendar file for a single booking. */
export function buildIcs(e: IcsEvent): string {
  const method = e.method ?? "REQUEST";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SlotFlow//Scheduling//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${e.uid}@slotflow.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `SEQUENCE:${e.sequence ?? 0}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${escape(e.title)}`,
    `DESCRIPTION:${escape(e.description)}`,
    e.location ? `LOCATION:${escape(e.location)}` : "",
    e.url ? `URL:${e.url}` : "",
    `ORGANIZER;CN=${escape(e.organizerName)}:mailto:${e.organizerEmail}`,
    `ATTENDEE;CN=${escape(e.attendeeName)};RSVP=TRUE:mailto:${e.attendeeEmail}`,
    method === "CANCEL" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    ...(method === "CANCEL" ? [] : ["BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcs(filename: string, ics: string): void {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
