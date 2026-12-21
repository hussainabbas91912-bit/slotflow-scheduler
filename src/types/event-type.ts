export type LocationKind = "google_meet" | "in_person" | "phone";

export interface EventType {
  id: string;
  title: string;
  /** URL-safe slug, unique per host. */
  slug: string;
  durationMinutes: number;
  description: string;
  /** Free time kept before a meeting starts. */
  bufferBeforeMinutes: number;
  /** Free time kept after a meeting ends. */
  bufferAfterMinutes: number;
  locationKind: LocationKind;
  /** Address or phone number when the location is not Google Meet. */
  locationDetails: string;
  active: boolean;
  createdAt: string;
}

/** Fields the "Create Event Type" form edits. */
export type EventTypeInput = Omit<EventType, "id" | "createdAt">;
