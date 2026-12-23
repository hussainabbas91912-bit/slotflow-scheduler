import "server-only";
import { fromZonedTime } from "date-fns-tz";
import type { CalendarConnection } from "@/generated/prisma/client";
import type { BusyBlock } from "@/lib/scheduling/slots";
import { decrypt, encrypt } from "./crypto";
import { db } from "./db";

/**
 * Google Calendar through its REST API (fetch, no SDK).
 * Scopes: calendar.events (create/update/delete events and Meet links) and
 * calendar.readonly (read busy events). Tokens are stored AES-256-GCM encrypted.
 */

export const CALENDAR_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
];

const API = "https://www.googleapis.com/calendar/v3";

/** httpOnly cookie holding the OAuth state between /connect and /callback. */
export const CALENDAR_STATE_COOKIE = "sf_gcal_state";
const TIMEOUT_MS = 6_000;

export function googleCalendarConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function consentUrl(opts: { state: string; redirectUri: string; loginHint?: string }): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: opts.redirectUri,
    response_type: "code",
    scope: CALENDAR_SCOPES.join(" "),
    access_type: "offline", // refresh token
    prompt: "consent", // always return a refresh token, even on reconnect
    include_granted_scopes: "true",
    state: opts.state,
    ...(opts.loginHint ? { login_hint: opts.loginHint } : {}),
  }).toString();
  return u.toString();
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      ...params,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok) throw new GoogleAuthError(body.error ?? `http_${res.status}`);
  return body;
}

export class GoogleAuthError extends Error {}

export function exchangeCode(code: string, redirectUri: string) {
  return tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
}

/** Email claim of an ID token received directly from Google's token endpoint over TLS. */
export function emailFromIdToken(idToken: string | undefined): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8")) as { email?: string };
    return payload.email ?? null;
  } catch {
    return null;
  }
}

/** Store tokens for a user (encrypted) and mark the connection active. */
export async function saveConnection(userId: string, t: TokenResponse, email: string | null) {
  const existing = await db.calendarConnection.findUnique({ where: { userId_provider: { userId, provider: "google" } } });
  const refresh = t.refresh_token ? encrypt(t.refresh_token) : existing?.refreshTokenEnc ?? null;
  const data = {
    isConnected: true,
    email,
    accessTokenEnc: encrypt(t.access_token),
    refreshTokenEnc: refresh,
    tokenExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000),
    scope: t.scope ?? null,
    lastSyncedAt: new Date(),
  };
  return db.calendarConnection.upsert({
    where: { userId_provider: { userId, provider: "google" } },
    update: data,
    create: { userId, provider: "google", ...data },
  });
}

/** Forget tokens and mark disconnected (settings toggles are kept). */
export async function clearConnection(userId: string) {
  await db.calendarConnection.updateMany({
    where: { userId, provider: "google" },
    data: { isConnected: false, email: null, accessTokenEnc: null, refreshTokenEnc: null, tokenExpiresAt: null, scope: null, lastSyncedAt: null },
  });
}

/** Revoke at Google (best effort), then clear locally. */
export async function disconnect(conn: CalendarConnection) {
  const token = (conn.refreshTokenEnc && decrypt(conn.refreshTokenEnc)) || (conn.accessTokenEnc && decrypt(conn.accessTokenEnc));
  if (token) {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {});
  }
  await clearConnection(conn.userId);
}

/** A valid access token, refreshed when needed. Null (and disconnected) when access was revoked. */
async function accessToken(conn: CalendarConnection): Promise<string | null> {
  if (!conn.isConnected || !conn.accessTokenEnc) return null;
  if (conn.tokenExpiresAt && conn.tokenExpiresAt.getTime() > Date.now()) return decrypt(conn.accessTokenEnc);
  const refresh = conn.refreshTokenEnc ? decrypt(conn.refreshTokenEnc) : null;
  if (!refresh) {
    await clearConnection(conn.userId);
    return null;
  }
  try {
    const t = await tokenRequest({ refresh_token: refresh, grant_type: "refresh_token" });
    await db.calendarConnection.update({
      where: { id: conn.id },
      data: { accessTokenEnc: encrypt(t.access_token), tokenExpiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000) },
    });
    return t.access_token;
  } catch (err) {
    if (err instanceof GoogleAuthError && err.message === "invalid_grant") {
      // The user revoked access in their Google account: show "Not connected" so they can reconnect.
      console.warn(`[gcal] access revoked for user ${conn.userId}; marking disconnected`);
      await clearConnection(conn.userId);
    } else {
      console.error("[gcal] token refresh failed:", err);
    }
    return null;
  }
}

async function call<T>(conn: CalendarConnection, path: string, init: RequestInit = {}): Promise<T | null> {
  const token = await accessToken(conn);
  if (!token) return null;
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // 204 deleted; 410 / 404 on DELETE: the host already removed the event in Google.
  if (res.status === 204 || res.status === 410 || (res.status === 404 && init.method === "DELETE")) return {} as T;
  if (!res.ok) throw new Error(`Google Calendar ${init.method ?? "GET"} ${path.split("?")[0]} → ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

export function getConnection(userId: string) {
  return db.calendarConnection.findUnique({ where: { userId_provider: { userId, provider: "google" } } });
}

interface GEvent {
  id: string;
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
  extendedProperties?: { private?: Record<string, string> };
  hangoutLink?: string;
  conferenceData?: { createRequest?: { status?: { statusCode?: string } }; entryPoints?: { entryPointType?: string; uri?: string }[] };
}

/**
 * Busy blocks from the primary calendar between from and to.
 * Skips free ("transparent") events, declined invitations and events SlotFlow
 * created itself (those bookings are already counted, with their buffers).
 * Throws on API errors; callers decide whether to fail open.
 */
export async function listBusy(conn: CalendarConnection, from: Date, to: Date, hostTimezone: string): Promise<BusyBlock[]> {
  const blocks: BusyBlock[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 5; page++) {
    const q = new URLSearchParams({
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      fields: "nextPageToken,items(id,status,transparency,start,end,attendees(self,responseStatus),extendedProperties)",
      ...(pageToken ? { pageToken } : {}),
    });
    const data = await call<{ items?: GEvent[]; nextPageToken?: string }>(conn, `/calendars/primary/events?${q}`);
    if (!data) return blocks;
    for (const e of data.items ?? []) {
      if (e.status === "cancelled" || e.transparency === "transparent") continue;
      if (e.extendedProperties?.private?.slotflowBookingId) continue;
      if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) continue;
      // All-day events have dates only: they cover whole days in the host's timezone.
      const start = e.start?.dateTime ? new Date(e.start.dateTime) : e.start?.date ? fromZonedTime(`${e.start.date}T00:00:00`, hostTimezone) : null;
      const end = e.end?.dateTime ? new Date(e.end.dateTime) : e.end?.date ? fromZonedTime(`${e.end.date}T00:00:00`, hostTimezone) : null;
      if (!start || !end) continue;
      blocks.push({ startTime: start.toISOString(), endTime: end.toISOString(), bufferBeforeMinutes: 0, bufferAfterMinutes: 0 });
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return blocks;
}

function meetLink(e: GEvent): string | null {
  return e.hangoutLink ?? e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri ?? null;
}

export interface CalendarEventInput {
  bookingId: string;
  summary: string;
  description: string;
  start: Date;
  end: Date;
  timezone: string;
  attendee: { email: string; name: string };
  location?: string;
  withMeet: boolean;
}

/** Create the event (optionally with a Google Meet link). Google sends no emails: SlotFlow does. */
export async function createEvent(conn: CalendarConnection, input: CalendarEventInput): Promise<{ id: string; meetUrl: string | null } | null> {
  const body = {
    summary: input.summary,
    description: input.description,
    start: { dateTime: input.start.toISOString(), timeZone: input.timezone },
    end: { dateTime: input.end.toISOString(), timeZone: input.timezone },
    attendees: [{ email: input.attendee.email, displayName: input.attendee.name }],
    ...(input.location ? { location: input.location } : {}),
    extendedProperties: { private: { slotflowBookingId: input.bookingId } },
    reminders: { useDefault: true },
    ...(input.withMeet
      ? { conferenceData: { createRequest: { requestId: `slotflow-${input.bookingId}`, conferenceSolutionKey: { type: "hangoutsMeet" } } } }
      : {}),
  };
  const created = await call<GEvent>(conn, `/calendars/primary/events?conferenceDataVersion=1&sendUpdates=none`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!created) return null;
  let link = meetLink(created);
  // Meet creation is usually instant; if Google reports it pending, look once more.
  if (input.withMeet && !link && created.conferenceData?.createRequest?.status?.statusCode === "pending") {
    await new Promise((r) => setTimeout(r, 1500));
    const again = await call<GEvent>(conn, `/calendars/primary/events/${encodeURIComponent(created.id)}`);
    link = again ? meetLink(again) : null;
  }
  return { id: created.id, meetUrl: link };
}

export async function moveEvent(conn: CalendarConnection, eventId: string, start: Date, end: Date, timezone: string) {
  await call(conn, `/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`, {
    method: "PATCH",
    body: JSON.stringify({ start: { dateTime: start.toISOString(), timeZone: timezone }, end: { dateTime: end.toISOString(), timeZone: timezone } }),
  });
}

export async function deleteEvent(conn: CalendarConnection, eventId: string) {
  await call(conn, `/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=none`, { method: "DELETE" });
}
