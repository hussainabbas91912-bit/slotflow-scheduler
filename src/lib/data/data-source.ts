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
 * The only contract the UI depends on.
 *
 * Phase 1 ships `localStorageSource` (mock data in the browser).
 * Phase 2 adds an implementation that calls Next.js API routes backed by
 * Supabase + Prisma, and swaps it in `src/lib/data/index.ts`. No component
 * imports localStorage or mock data directly.
 */
export interface DataSource {
  /** Everything the signed-in host's dashboard needs. */
  loadDashboard(): Promise<AppData>;

  createEventType(input: EventTypeInput): Promise<EventType>;
  updateEventType(id: string, patch: Partial<EventTypeInput>): Promise<EventType>;
  deleteEventType(id: string): Promise<void>;

  updateBooking(id: string, patch: Partial<Booking>): Promise<Booking>;
  cancelBooking(id: string, reason?: string): Promise<Booking>;
  rescheduleBooking(id: string, newStartTime: string): Promise<Booking>;

  saveAvailability(availability: Availability): Promise<Availability>;
  saveIntegration(integration: GoogleCalendarIntegration): Promise<GoogleCalendarIntegration>;
  saveBranding(branding: Branding): Promise<Branding>;

  /** Public, unauthenticated: data for /{username}/{eventSlug}. Null when not found or inactive. */
  loadPublicBooking(username: string, eventSlug: string): Promise<PublicBookingContext | null>;
  /** Public, unauthenticated: an invitee books a slot. */
  createBooking(input: NewBookingInput): Promise<Booking>;

  /** Demo helper: restore the original mock data. */
  resetDemo(): Promise<AppData>;
}
