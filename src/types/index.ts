export * from "./user";
export * from "./event-type";
export * from "./booking";
export * from "./availability";
export * from "./integration";
export * from "./branding";

import type { UserProfile } from "./user";
import type { EventType } from "./event-type";
import type { Booking } from "./booking";
import type { Availability } from "./availability";
import type { GoogleCalendarIntegration } from "./integration";
import type { Branding } from "./branding";

/** Everything the dashboard needs, as one snapshot. */
export interface AppData {
  profile: UserProfile;
  eventTypes: EventType[];
  bookings: Booking[];
  availability: Availability;
  integration: GoogleCalendarIntegration;
  branding: Branding;
}

/** What a visitor sees on /{username}/{eventSlug}. */
export interface PublicBookingContext {
  profile: UserProfile;
  eventType: EventType;
  branding: Branding;
  availability: Availability;
  /** Existing confirmed bookings, used only to block busy slots. */
  busy: { startTime: string; endTime: string; bufferBeforeMinutes: number; bufferAfterMinutes: number }[];
}
