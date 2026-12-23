import type { AppData, Availability, Booking, Branding, EventType, GoogleCalendarIntegration, PublicBookingContext } from "@/types";
import type { DataSource } from "./data-source";

/** An API error with the server's message and per-field details. */
export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string[]> = {},
  ) {
    super(message);
  }
}

export async function request<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...(init?.json !== undefined ? { "content-type": "application/json" } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    cache: "no-store",
  });
  if (res.status === 401 && !url.startsWith("/api/public")) {
    // Session expired or account removed: full reload to sign-in (outside React, so no router here).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; details?: Record<string, string[]> };
    const firstField = body.details ? Object.values(body.details)[0]?.[0] : undefined;
    const message = body.error === "Invalid request." && firstField ? firstField : (body.error ?? `Request failed (${res.status}).`);
    throw new ApiClientError(res.status, message, body.details);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Real backend: Next.js API routes backed by PostgreSQL (see src/app/api). */
export const apiSource: DataSource = {
  loadDashboard: () => request<AppData>("/api/dashboard"),

  createEventType: async (input) => (await request<{ eventType: EventType }>("/api/event-types", { method: "POST", json: input })).eventType,
  updateEventType: async (id, patch) =>
    (await request<{ eventType: EventType }>(`/api/event-types/${encodeURIComponent(id)}`, { method: "PATCH", json: patch })).eventType,
  deleteEventType: async (id) => {
    await request<void>(`/api/event-types/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  cancelBooking: async (id, reason) =>
    (await request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}`, { method: "PATCH", json: { action: "cancel", reason } })).booking,
  rescheduleBooking: async (id, startTime) =>
    (await request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(id)}`, { method: "PATCH", json: { action: "reschedule", startTime } })).booking,

  saveAvailability: async (availability) =>
    (await request<{ availability: Availability }>("/api/availability", { method: "PUT", json: availability })).availability,
  saveIntegration: async (i) =>
    (
      await request<{ integration: GoogleCalendarIntegration }>("/api/integrations/google", {
        method: "PUT",
        json: { connected: i.connected, syncEnabled: i.syncEnabled, conflictCheck: i.conflictCheck, autoCreateMeet: i.autoCreateMeet, lastSyncedAt: i.lastSyncedAt },
      })
    ).integration,
  syncIntegration: async () =>
    (await request<{ integration: GoogleCalendarIntegration }>("/api/integrations/google/sync", { method: "POST" })).integration,
  saveBranding: async (b) =>
    (
      await request<{ branding: Branding }>("/api/profile", {
        method: "PATCH",
        json: { avatarUrl: b.avatarUrl.trim(), bio: b.bio, brandColor: b.accentColor, intakeQuestions: b.intakeQuestions },
      })
    ).branding,

  async loadPublicBooking(username, eventSlug) {
    try {
      return await request<PublicBookingContext>(`/api/public/${encodeURIComponent(username)}/${encodeURIComponent(eventSlug)}`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) return null;
      throw err;
    }
  },
  createBooking: async (input) => (await request<{ booking: Booking }>("/api/public/bookings", { method: "POST", json: input })).booking,
  async loadSlots(username, eventSlug, date, timezone, token) {
    const q = new URLSearchParams({ username, eventSlug, date, timezone, ...(token ? { token } : {}) });
    return (await request<{ slots: string[] }>(`/api/public/availability?${q}`)).slots;
  },
};
