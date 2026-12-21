"use client";

import { useMemo, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarClock, CalendarX2, ChevronDown, Globe, Mail, Video, XCircle } from "lucide-react";
import type { Booking } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { useNow } from "@/lib/use-now";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { LocationIcon, locationLabel } from "@/components/event-types/location";
import { tzAbbr } from "@/lib/scheduling/timezones";
import { cn } from "@/lib/utils";
import { CancelDialog, RescheduleDialog } from "./booking-dialogs";

type Tab = "upcoming" | "past" | "cancelled";

const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "cancelled", label: "Cancelled" },
];

export function BookingsView() {
  const { data } = useStore();
  const now = useNow();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [rescheduling, setRescheduling] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const hostTz = data.availability.timezone;

  const groups = useMemo(() => {
    const t = (b: Booking) => new Date(b.startTime).getTime();
    const confirmed = data.bookings.filter((b) => b.status === "confirmed");
    return {
      upcoming: confirmed.filter((b) => new Date(b.endTime).getTime() > now).sort((a, b) => t(a) - t(b)),
      past: confirmed.filter((b) => new Date(b.endTime).getTime() <= now).sort((a, b) => t(b) - t(a)),
      cancelled: data.bookings.filter((b) => b.status === "cancelled").sort((a, b) => t(b) - t(a)),
    };
  }, [data.bookings, now]);

  const list = groups[tab];

  return (
    <section className="space-y-6">
      <PageHeader title="Scheduled Events" description={`Times are shown in your timezone, ${hostTz.replace(/_/g, " ")} (${tzAbbr(hostTz)}).`} />

      <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Booking status">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
              tab === id ? "border-accent text-ink-strong" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {label}
            <span className={cn("rounded-full px-2 py-0.5 text-xs", tab === id ? "bg-accent-soft text-ink-strong" : "bg-cream-deep text-muted")}>
              {groups[id].length}
            </span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card flex flex-col items-start gap-2 p-8">
          <CalendarX2 className="size-7 text-muted" aria-hidden />
          <p className="font-semibold text-ink-strong">No {tab} events</p>
          <p className="text-sm text-muted">
            {tab === "upcoming" ? "Share a booking link and new meetings will appear here." : "Nothing to show yet."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((b) => (
            <BookingCard
              key={b.id}
              booking={b}
              hostTz={hostTz}
              tab={tab}
              onReschedule={() => setRescheduling(b)}
              onCancel={() => setCancelling(b)}
            />
          ))}
        </ul>
      )}

      <RescheduleDialog booking={rescheduling} onClose={() => setRescheduling(null)} />
      <CancelDialog booking={cancelling} onClose={() => setCancelling(null)} />
    </section>
  );
}

function BookingCard({
  booking: b,
  hostTz,
  tab,
  onReschedule,
  onCancel,
}: {
  booking: Booking;
  hostTz: string;
  tab: Tab;
  onReschedule(): void;
  onCancel(): void;
}) {
  const [open, setOpen] = useState(false);
  const start = new Date(b.startTime);
  const end = new Date(b.endTime);
  const sameTz = b.inviteeTimezone === hostTz;

  return (
    <li className={cn("card overflow-hidden", tab === "cancelled" && "bg-cream")}>
      <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
        <div className="flex shrink-0 items-center gap-4 md:w-56">
          <div className={cn("flex w-14 flex-col items-center rounded-lg border py-1.5", tab === "upcoming" ? "border-accent bg-accent-soft" : "border-line bg-cream")}>
            <span className="text-[10px] font-bold tracking-wide text-muted uppercase">{formatInTimeZone(start, hostTz, "MMM")}</span>
            <span className="font-display text-xl leading-none font-bold text-ink-strong">{formatInTimeZone(start, hostTz, "d")}</span>
            <span className="text-[10px] font-medium text-muted">{formatInTimeZone(start, hostTz, "EEE")}</span>
          </div>
          <div>
            <p className={cn("text-sm font-semibold text-ink-strong", tab === "cancelled" && "line-through")}>
              {formatInTimeZone(start, hostTz, "h:mm a")} – {formatInTimeZone(end, hostTz, "h:mm a")}
            </p>
            <p className="text-xs text-muted">{tzAbbr(hostTz, start)} · your time</p>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink-strong">{b.inviteeName}</p>
          <p className="text-sm text-muted">
            {b.eventTitle}
            {(b.rescheduleCount ?? 0) > 0 && <span className="badge ml-2 py-0.5">Rescheduled</span>}
          </p>
          {!sameTz && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
              <Globe className="size-3.5" aria-hidden />
              {formatInTimeZone(start, b.inviteeTimezone, "EEE h:mm a")} for invitee ({tzAbbr(b.inviteeTimezone, start)}, {b.inviteeTimezone.replace(/_/g, " ")})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "upcoming" && b.meetingUrl && (
            <a href={b.meetingUrl} target="_blank" rel="noreferrer" className="btn btn-primary px-3 py-2">
              <Video className="size-4" /> Join
            </a>
          )}
          {tab === "upcoming" && (
            <>
              <button type="button" className="btn btn-secondary px-3 py-2" onClick={onReschedule}>
                <CalendarClock className="size-4" /> Reschedule
              </button>
              <button type="button" className="btn btn-danger px-3 py-2" onClick={onCancel}>
                <XCircle className="size-4" /> Cancel
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost px-2 py-2"
            aria-expanded={open}
            aria-label={open ? "Hide details" : "Show details"}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      </div>

      {open && (
        <dl className="grid gap-4 border-t border-line bg-cream/60 px-5 py-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold text-muted uppercase">Invitee email</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-ink"><Mail className="size-3.5" /> {b.inviteeEmail}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-muted uppercase">Location</dt>
            <dd className="mt-1 flex min-w-0 items-center gap-1.5 text-ink">
              <LocationIcon kind={b.locationKind} />
              {b.meetingUrl ? (
                <a href={b.meetingUrl} target="_blank" rel="noreferrer" className="truncate underline decoration-accent underline-offset-4">{b.meetingUrl.replace("https://", "")}</a>
              ) : (
                locationLabel(b.locationKind, b.locationDetails)
              )}
            </dd>
          </div>
          {b.answers.map((a) => (
            <div key={a.questionId} className="sm:col-span-2">
              <dt className="text-xs font-semibold text-muted uppercase">{a.question}</dt>
              <dd className="mt-1 text-ink">{a.answer}</dd>
            </div>
          ))}
          {b.status === "cancelled" && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-danger uppercase">Cancelled</dt>
              <dd className="mt-1 text-ink">
                {b.cancelledAt && formatInTimeZone(new Date(b.cancelledAt), hostTz, "d MMM yyyy, h:mm a")}
                {b.cancelReason ? ` · “${b.cancelReason}”` : ""}
              </dd>
            </div>
          )}
        </dl>
      )}
    </li>
  );
}
