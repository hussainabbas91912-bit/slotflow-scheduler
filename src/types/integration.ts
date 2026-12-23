export interface GoogleCalendarIntegration {
  connected: boolean;
  accountEmail: string | null;
  /** Push new bookings to Google Calendar. */
  syncEnabled: boolean;
  /** Hide slots that clash with busy events on Google Calendar. */
  conflictCheck: boolean;
  /** Generate a Google Meet link for every new booking. */
  autoCreateMeet: boolean;
  lastSyncedAt: string | null;
  /** False when the server has no Google OAuth client configured. */
  configured?: boolean;
}
