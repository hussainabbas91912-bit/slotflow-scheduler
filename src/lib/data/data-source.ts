import type {
  AppData,
  Availability,
  Booking,
  Branding,
  EventType,
  EventTypeInput,
  GoogleCalendarIntegration,
  NewBookingInput,
  PublicBookingContext,
} from "@/types";

/**
 * The only contract the UI depends on. Implemented by `apiSource`
 * (src/lib/data/api-source.ts), which calls the Next.js API routes.
 */
export interface DataSource {
  /** Everything the signed-in host's dashboard needs. */
  loadDashboard(): Promise<AppData>;

  createEventType(input: EventTypeInput): Promise<EventType>;
  updateEventType(id: string, patch: Partial<EventTypeInput>): Promise<EventType>;
  deleteEventType(id: string): Promise<void>;

  cancelBooking(id: string, reason?: string): Promise<Booking>;
  rescheduleBooking(id: string, newStartTime: string): Promise<Booking>;

  saveAvailability(availability: Availability): Promise<Availability>;
  saveIntegration(integration: GoogleCalendarIntegration): Promise<GoogleCalendarIntegration>;
  /** Re-check the Google Calendar connection now. */
  syncIntegration(): Promise<GoogleCalendarIntegration>;
  saveBranding(branding: Branding): Promise<Branding>;

  /** Public, unauthenticated: data for /{username}/{eventSlug}. Null when not found or inactive. */
  loadPublicBooking(username: string, eventSlug: string): Promise<PublicBookingContext | null>;
  /** Public, unauthenticated: an invitee books a slot. */
  createBooking(input: NewBookingInput): Promise<Booking>;
  /** Open start times (ISO) on a date in `timezone`, computed by the server. */
  loadSlots(username: string, eventSlug: string, date: string, timezone: string, token?: string): Promise<string[]>;
}
