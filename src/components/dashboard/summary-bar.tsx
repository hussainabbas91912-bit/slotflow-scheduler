"use client";

import Link from "next/link";
import { CalendarCheck2, CalendarDays, CircleCheck, CircleDashed, ExternalLink } from "lucide-react";
import { useStore } from "@/lib/store/store-provider";
import { cn } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

export function SummaryBar() {
  const { data } = useStore();
  const now = useNow();
  const activeTypes = data.eventTypes.filter((e) => e.active).length;
  const upcoming = data.bookings.filter((b) => b.status === "confirmed" && new Date(b.startTime).getTime() > now).length;
  const connected = data.integration.connected;
  const firstActive = data.eventTypes.find((e) => e.active);

  const stats = [
    {
      label: "Event types",
      value: String(data.eventTypes.length),
      hint: `${activeTypes} active`,
      icon: CalendarDays,
      href: "/dashboard/event-types",
    },
    {
      label: "Upcoming meetings",
      value: String(upcoming),
      hint: "confirmed",
      icon: CalendarCheck2,
      href: "/dashboard/bookings",
    },
    {
      label: "Google Calendar",
      value: connected ? "Connected" : "Not connected",
      hint: connected ? (data.integration.syncEnabled ? "sync on" : "sync paused") : "connect to sync",
      icon: connected ? CircleCheck : CircleDashed,
      href: "/dashboard/integrations",
      tone: connected ? "text-success" : "text-muted",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {stats.map(({ label, value, hint, icon: Icon, href, tone }) => (
        <Link key={label} href={href} className="card flex items-center gap-3 px-4 py-3 transition-colors hover:border-line-strong">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-cream">
            <Icon className={cn("size-4", tone ?? "text-ink")} aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-medium text-muted">{label}</span>
            <span className={cn("block truncate font-display text-lg font-bold text-ink-strong", tone)}>
              {value} <span className="text-xs font-normal text-muted">· {hint}</span>
            </span>
          </span>
        </Link>
      ))}
      {firstActive && (
        <Link
          href={`/${data.profile.username}/${firstActive.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink sm:col-span-3 sm:justify-self-end"
        >
          View your public booking page <ExternalLink className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
