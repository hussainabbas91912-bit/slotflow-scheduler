import type { Booking, EventType } from "@/types";

/** Client-side helpers and types for /api/admin/*. */

export type Role = "USER" | "ADMIN";
export type Status = "ACTIVE" | "SUSPENDED";

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  admins: number;
  totalEventTypes: number;
  totalBookings: number;
  upcomingBookings: number;
}

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  avatarUrl: string | null;
  role: Role;
  status: Status;
  eventTypesCount: number;
  bookingsCount: number;
  createdAt: string;
}

export interface AdminUserList {
  users: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminUserDetails {
  user: {
    id: string;
    name: string | null;
    email: string;
    username: string | null;
    avatarUrl: string | null;
    role: Role;
    status: Status;
    timezone: string;
    bio: string | null;
    hasPassword: boolean;
    createdAt: string;
  };
  eventTypes: EventType[];
  recentBookings: Booking[];
  bookingsCount: number;
}

export async function adminFetch<T>(url: string, init?: { method?: string; json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.json !== undefined ? { "content-type": "application/json" } : undefined,
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Request failed (${res.status}).`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
