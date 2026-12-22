"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ArrowRight, Ban, CalendarCheck, CalendarDays, UserCheck, Users, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { Avatar } from "@/components/ui/avatar";
import { adminFetch, type AdminStats, type AdminUserList } from "./admin-api";
import { RoleBadge, StatusBadge } from "./badges";

function StatCard({ label, value, icon: Icon, hint, tone = "default" }: { label: string; value: number | null; icon: LucideIcon; hint?: string; tone?: "default" | "success" | "danger" }) {
  const toneClass = tone === "success" ? "bg-success-soft text-success" : tone === "danger" ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent-hover";
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-bold text-ink-strong tabular-nums">{value ?? "—"}</p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

export function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recent, setRecent] = useState<AdminUserList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminFetch<AdminStats>("/api/admin/stats"), adminFetch<AdminUserList>("/api/admin/users?pageSize=5")]).then(
      ([s, r]) => {
        if (cancelled) return;
        setStats(s);
        setRecent(r);
      },
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-6">
      <PageHeader title="Platform overview" description="Accounts, event types and bookings across SlotFlow." />
      {error && <p role="alert" className="rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total Users" value={stats?.totalUsers ?? null} icon={Users} hint={stats ? `${stats.admins} admin${stats.admins === 1 ? "" : "s"}` : undefined} />
        <StatCard label="Active Users" value={stats?.activeUsers ?? null} icon={UserCheck} tone="success" />
        <StatCard label="Suspended Users" value={stats?.suspendedUsers ?? null} icon={Ban} tone="danger" />
        <StatCard label="Total Event Types" value={stats?.totalEventTypes ?? null} icon={CalendarDays} />
        <StatCard label="Total Bookings" value={stats?.totalBookings ?? null} icon={CalendarCheck} hint={stats ? `${stats.upcomingBookings} upcoming` : undefined} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-bold">Newest accounts</h2>
          <Link href="/admin/users" className="btn btn-ghost px-2 py-1 text-sm">
            Manage users <ArrowRight className="size-4" />
          </Link>
        </div>
        {!recent ? (
          <p className="px-5 py-6 text-sm text-muted">Loading…</p>
        ) : recent.users.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No accounts yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Avatar name={u.name ?? u.email} src={u.avatarUrl ?? undefined} className="size-9 text-xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-strong">{u.name ?? "—"}</p>
                  <p className="truncate text-xs text-muted">{u.email}</p>
                </div>
                <RoleBadge role={u.role} />
                <StatusBadge status={u.status} />
                <span className="w-24 text-right text-xs text-muted">{format(new Date(u.createdAt), "d MMM yyyy")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
