import { addDays, format, getDay } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import type { AppData, Booking, EventType } from "@/types";
import { uid } from "@/lib/utils";

export const HOST_TIMEZONE = "Asia/Karachi";
export const DEMO_USERNAME = "hussain";

const eventTypes: EventType[] = [
  {
    id: "et_quick_chat",
    title: "15-min Quick Chat",
    slug: "quick-chat",
    durationMinutes: 15,
    description:
      "A short call to say hello, answer a quick question or check whether we are a good fit before planning anything bigger.",
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 5,
    locationKind: "google_meet",
    locationDetails: "",
    active: true,
    createdAt: "2026-11-02T09:00:00.000Z",
  },
  {
    id: "et_discovery_call",
    title: "30-min Discovery Call",
    slug: "discovery-call",
    durationMinutes: 30,
    description:
      "We walk through your store or website, your goals and your timeline. You leave with a clear next step and a rough estimate for the work.",
    bufferBeforeMinutes: 5,
    bufferAfterMinutes: 10,
    locationKind: "google_meet",
    locationDetails: "",
    active: true,
    createdAt: "2026-11-02T09:05:00.000Z",
  },
  {
    id: "et_strategy_session",
    title: "60-min Strategy Session",
    slug: "strategy-session",
    durationMinutes: 60,
    description:
      "A deep working session on your WordPress or Shopify roadmap: theme, apps, speed, conversion and launch plan. Bring your analytics and your questions.",
    bufferBeforeMinutes: 10,
    bufferAfterMinutes: 15,
    locationKind: "google_meet",
    locationDetails: "",
    active: true,
    createdAt: "2026-11-02T09:10:00.000Z",
  },
];

function meetLink(): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const pick = (n: number) =>
    Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  return `https://meet.google.com/${pick(3)}-${pick(4)}-${pick(3)}`;
}

export function generateMeetLink(): string {
  return meetLink();
}

/**
 * Business day `offset` days from today (negative = past), skipping weekends,
 * at a wall-clock time in the host's timezone.
 */
function hostSlot(offset: number, time: string): Date {
  const todayInHost = toZonedTime(new Date(), HOST_TIMEZONE);
  let day = addDays(todayInHost, offset);
  const step = offset < 0 ? -1 : 1;
  while (getDay(day) === 0 || getDay(day) === 6) day = addDays(day, step);
  return fromZonedTime(`${format(day, "yyyy-MM-dd")}T${time}:00`, HOST_TIMEZONE);
}

function makeBooking(
  et: EventType,
  offset: number,
  time: string,
  invitee: { name: string; email: string; tz: string; note: string },
  status: Booking["status"] = "confirmed",
): Booking {
  const start = hostSlot(offset, time);
  const end = new Date(start.getTime() + et.durationMinutes * 60_000);
  const createdAt = new Date(start.getTime() - 4 * 86_400_000).toISOString();
  return {
    id: uid("bk"),
    eventTypeId: et.id,
    eventTitle: et.title,
    durationMinutes: et.durationMinutes,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    inviteeName: invitee.name,
    inviteeEmail: invitee.email,
    inviteeTimezone: invitee.tz,
    answers: [
      { questionId: "q_topic", question: "What would you like to discuss?", answer: invitee.note },
    ],
    status,
    locationKind: et.locationKind,
    locationDetails: et.locationDetails,
    meetingUrl: et.locationKind === "google_meet" ? meetLink() : null,
    createdAt,
    ...(status === "cancelled"
      ? { cancelledAt: new Date(start.getTime() - 86_400_000).toISOString(), cancelReason: "Something came up, will rebook next week." }
      : {}),
  };
}

/** Fresh demo data. Dates are relative to "now" so the Upcoming/Past tabs always have content. */
export function createSeedData(): AppData {
  const [quick, discovery, strategy] = eventTypes;
  return {
    profile: {
      id: "usr_demo",
      name: "Hussain Abbas",
      username: DEMO_USERNAME,
      email: "hussain@slotflow.app",
      timezone: HOST_TIMEZONE,
    },
    eventTypes: eventTypes.map((et) => ({ ...et })),
    bookings: [
      makeBooking(discovery, 1, "10:00", { name: "Sara Malik", email: "sara@lahorecrafts.pk", tz: "Asia/Karachi", note: "Moving my handmade jewellery shop from WooCommerce to Shopify." }),
      makeBooking(quick, 1, "15:30", { name: "James Carter", email: "james@carterbikes.com", tz: "America/New_York", note: "Quick question about speeding up product pages." }),
      makeBooking(strategy, 2, "11:00", { name: "Emily Watson", email: "emily@watsonhome.co.uk", tz: "Europe/London", note: "Planning a full redesign before the spring launch." }),
      makeBooking(discovery, 3, "16:00", { name: "Omar Farooq", email: "omar@farooqspices.ae", tz: "Asia/Dubai", note: "Need multi-currency checkout for UAE and Pakistan." }),
      makeBooking(quick, 5, "09:30", { name: "Lena Fischer", email: "lena@fischer-design.de", tz: "Europe/Berlin", note: "Partnership idea for agency overflow work." }),
      makeBooking(discovery, -2, "12:00", { name: "Ali Raza", email: "ali@razatextiles.pk", tz: "Asia/Karachi", note: "Elementor site is slow on mobile." }),
      makeBooking(strategy, -4, "14:00", { name: "Priya Nair", email: "priya@nairstudio.in", tz: "Asia/Kolkata", note: "Subscription box store roadmap." }),
      makeBooking(quick, -6, "17:00", { name: "Daniel Brooks", email: "dan@brooksco.com", tz: "America/Los_Angeles", note: "Checking availability for January." }),
      makeBooking(discovery, 4, "12:00", { name: "Hina Shah", email: "hina@shahbeauty.pk", tz: "Asia/Karachi", note: "Beauty store migration." }, "cancelled"),
    ],
    availability: {
      timezone: HOST_TIMEZONE,
      weekly: [
        { day: 0, enabled: false, ranges: [{ start: "10:00", end: "14:00" }] },
        { day: 1, enabled: true, ranges: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }] },
        { day: 2, enabled: true, ranges: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }] },
        { day: 3, enabled: true, ranges: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }] },
        { day: 4, enabled: true, ranges: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }] },
        { day: 5, enabled: true, ranges: [{ start: "09:00", end: "12:30" }, { start: "14:30", end: "18:00" }] },
        { day: 6, enabled: false, ranges: [{ start: "10:00", end: "14:00" }] },
      ],
      overrides: [
        { date: format(addDays(toZonedTime(new Date(), HOST_TIMEZONE), 7), "yyyy-MM-dd"), kind: "unavailable", ranges: [] },
        { date: format(addDays(toZonedTime(new Date(), HOST_TIMEZONE), 9), "yyyy-MM-dd"), kind: "custom", ranges: [{ start: "12:00", end: "15:00" }] },
      ],
    },
    integration: {
      connected: true,
      accountEmail: "hussain.abbas.dev@gmail.com",
      syncEnabled: true,
      conflictCheck: true,
      autoCreateMeet: true,
      lastSyncedAt: new Date(Date.now() - 12 * 60_000).toISOString(),
    },
    branding: {
      avatarUrl: "",
      bio: "WordPress and Shopify developer based in Lahore. I help small brands launch fast, good-looking stores that are easy to run. Pick a time that suits you and a Google Meet link will be sent to your inbox.",
      accentColor: "#FF922B",
      intakeQuestions: [
        { id: "q_topic", label: "What would you like to discuss?", type: "textarea", required: true },
        { id: "q_site", label: "Website or store URL", type: "text", required: false },
      ],
    },
  };
}

/**
 * Pretend busy events from the host's Google Calendar (a weekday stand-up).
 * Used only when the integration is connected and conflict checking is on.
 * Phase 2: replace with the Google Calendar freebusy API.
 */
export function mockGoogleBusy(timezone: string, days = 60): { startTime: string; endTime: string; bufferBeforeMinutes: number; bufferAfterMinutes: number }[] {
  const today = toZonedTime(new Date(), timezone);
  const blocks = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    if (getDay(day) === 0 || getDay(day) === 6) continue;
    const key = format(day, "yyyy-MM-dd");
    blocks.push({
      startTime: fromZonedTime(`${key}T09:00:00`, timezone).toISOString(),
      endTime: fromZonedTime(`${key}T09:30:00`, timezone).toISOString(),
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
    });
  }
  return blocks;
}
