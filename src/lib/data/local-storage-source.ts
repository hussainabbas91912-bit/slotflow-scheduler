import type { AppData, Booking, EventType } from "@/types";
import { uid } from "@/lib/utils";
import type { DataSource } from "./data-source";
import { createSeedData, generateMeetLink, mockGoogleBusy } from "./mock-data";

export const STORAGE_KEY = "slotflow:v1";

function read(): AppData {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as AppData;
    } catch {
      // Corrupt data: fall through and reseed.
    }
  }
  const seed = createSeedData();
  write(seed);
  return seed;
}

function write(data: AppData): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function mutate<T>(fn: (data: AppData) => T): T {
  const data = read();
  const result = fn(data);
  write(data);
  return result;
}

function findBooking(data: AppData, id: string): Booking {
  const booking = data.bookings.find((b) => b.id === id);
  if (!booking) throw new Error(`Booking ${id} not found`);
  return booking;
}

function findEventType(data: AppData, id: string): EventType {
  const et = data.eventTypes.find((e) => e.id === id);
  if (!et) throw new Error(`Event type ${id} not found`);
  return et;
}

/** Mock backend: persists everything to localStorage in this browser. */
export const localStorageSource: DataSource = {
  async loadDashboard() {
    return read();
  },

  async createEventType(input) {
    return mutate((data) => {
      const et: EventType = { ...input, id: uid("et"), createdAt: new Date().toISOString() };
      data.eventTypes.push(et);
      return et;
    });
  },

  async updateEventType(id, patch) {
    return mutate((data) => {
      const et = findEventType(data, id);
      Object.assign(et, patch);
      return { ...et };
    });
  },

  async deleteEventType(id) {
    mutate((data) => {
      data.eventTypes = data.eventTypes.filter((e) => e.id !== id);
    });
  },

  async updateBooking(id, patch) {
    return mutate((data) => {
      const booking = findBooking(data, id);
      Object.assign(booking, patch);
      return { ...booking };
    });
  },

  async cancelBooking(id, reason) {
    return mutate((data) => {
      const booking = findBooking(data, id);
      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      booking.cancelReason = reason?.trim() || undefined;
      return { ...booking };
    });
  },

  async rescheduleBooking(id, newStartTime) {
    return mutate((data) => {
      const booking = findBooking(data, id);
      const start = new Date(newStartTime);
      booking.startTime = start.toISOString();
      booking.endTime = new Date(start.getTime() + booking.durationMinutes * 60_000).toISOString();
      booking.status = "confirmed";
      booking.rescheduleCount = (booking.rescheduleCount ?? 0) + 1;
      return { ...booking };
    });
  },

  async saveAvailability(availability) {
    return mutate((data) => {
      data.availability = availability;
      return availability;
    });
  },

  async saveIntegration(integration) {
    return mutate((data) => {
      data.integration = integration;
      return integration;
    });
  },

  async saveBranding(branding) {
    return mutate((data) => {
      data.branding = branding;
      return branding;
    });
  },

  async loadPublicBooking(username, eventSlug) {
    const data = read();
    if (data.profile.username.toLowerCase() !== username.toLowerCase()) return null;
    const eventType = data.eventTypes.find((e) => e.slug === eventSlug && e.active);
    if (!eventType) return null;
    const busy = data.bookings
      .filter((b) => b.status === "confirmed")
      .map((b) => {
        const et = data.eventTypes.find((e) => e.id === b.eventTypeId);
        return {
          startTime: b.startTime,
          endTime: b.endTime,
          bufferBeforeMinutes: et?.bufferBeforeMinutes ?? 0,
          bufferAfterMinutes: et?.bufferAfterMinutes ?? 0,
        };
      });
    if (data.integration.connected && data.integration.conflictCheck) {
      busy.push(...mockGoogleBusy(data.availability.timezone));
    }
    return {
      profile: data.profile,
      eventType,
      branding: data.branding,
      availability: data.availability,
      busy,
    };
  },

  async createBooking(input) {
    return mutate((data) => {
      const et = findEventType(data, input.eventTypeId);
      const start = new Date(input.startTime);
      const wantsMeet = et.locationKind === "google_meet" && data.integration.autoCreateMeet;
      const booking: Booking = {
        id: uid("bk"),
        eventTypeId: et.id,
        eventTitle: et.title,
        durationMinutes: et.durationMinutes,
        startTime: start.toISOString(),
        endTime: new Date(start.getTime() + et.durationMinutes * 60_000).toISOString(),
        inviteeName: input.inviteeName,
        inviteeEmail: input.inviteeEmail,
        inviteeTimezone: input.inviteeTimezone,
        answers: input.answers,
        status: "confirmed",
        locationKind: et.locationKind,
        locationDetails: et.locationDetails,
        meetingUrl: et.locationKind === "google_meet" ? (wantsMeet ? generateMeetLink() : "https://meet.google.com/new") : null,
        createdAt: new Date().toISOString(),
      };
      data.bookings.push(booking);
      return booking;
    });
  },

  async resetDemo() {
    const seed = createSeedData();
    write(seed);
    return seed;
  },
};
