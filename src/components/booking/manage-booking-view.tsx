"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarCheck, CalendarDays, CalendarX, Clock, Globe, Loader2, Video } from "lucide-react";
import type { Booking, PublicBookingContext } from "@/types";
import { dataSource } from "@/lib/data";
import { request } from "@/lib/data/api-source";
import { tzAbbr } from "@/lib/scheduling/timezones";
import { LocationIcon, locationLabel } from "@/components/event-types/location";
import { LogoMark } from "@/components/ui/logo";
import { formatDuration, readableTextOn } from "@/lib/utils";
import { SlotPicker } from "./slot-picker";

interface ManageData {
  booking: Booking;
  host: { name: string; username: string | null };
  eventSlug: string | null;
  canCancel: boolean;
  reschedule: PublicBookingContext | null;
}

type Mode = "view" | "reschedule" | "cancel";

export function ManageBookingView() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<ManageData | null | "loading">("loading");
  const [mode, setMode] = useState<Mode>("view");
  const [timezone, setTimezone] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await request<ManageData>(`/api/public/manage/${encodeURIComponent(token)}`));
    } catch {
      setData(null);
    }
  }, [token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load();
  }, [load]);

  const loadSlots = useCallback(
    (date: string, tz: string) =>
      data && data !== "loading" && data.host.username && data.eventSlug
        ? dataSource.loadSlots(data.host.username, data.eventSlug, date, tz, token)
        : Promise.resolve([]),
    [data, token],
  );

  if (data === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" /> Loading your booking…
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-start justify-center gap-3 px-5 py-20">
        <CalendarDays className="size-8 text-accent" aria-hidden />
        <h1 className="text-2xl font-bold">This link isn&apos;t valid</h1>
        <p className="text-sm text-muted">It may have been replaced by a newer link in a later email. Check your most recent SlotFlow email.</p>
        <Link href="/" className="btn btn-primary">Go to SlotFlow</Link>
      </div>
    );
  }

  const { booking, host, reschedule } = data;
  const accent = reschedule?.branding.accentColor || "#FF922B";
  const onAccent = readableTextOn(accent);
  const tz = timezone ?? booking.inviteeTimezone;
  const start = new Date(booking.startTime);
  const end = new Date(booking.endTime);
  const cancelled = booking.status === "cancelled";

  async function act(body: { action: "cancel"; reason?: string } | { action: "reschedule"; startTime: string }) {
    setPending(true);
    setError(null);
    try {
      await request(`/api/public/manage/${encodeURIComponent(token)}`, { method: "PATCH", json: body });
      setNotice(body.action === "cancel" ? "Your meeting is cancelled. We've let the host know." : "Your meeting has moved. We've emailed you the new details.");
      setMode("view");
      setSelected(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center px-3 py-6 sm:px-6 sm:py-12" style={{ "--brand": accent } as CSSProperties}>
      <div className="card w-full max-w-3xl p-6 sm:p-8">
        <span
          className="inline-flex size-12 items-center justify-center rounded-full"
          style={cancelled ? { backgroundColor: "#fbece8", color: "#c2492f" } : { backgroundColor: accent, color: onAccent }}
        >
          {cancelled ? <CalendarX className="size-6" aria-hidden /> : <CalendarCheck className="size-6" aria-hidden />}
        </span>
        <h1 className="mt-4 text-2xl font-bold">{cancelled ? "This meeting is cancelled" : "Your meeting"}</h1>
        <p className="mt-1 text-sm text-muted">Booked by {booking.inviteeName} ({booking.inviteeEmail})</p>

        {notice && <p role="status" className="mt-4 rounded-lg border border-[#bfe0ca] bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}

        <dl className="mt-5 space-y-3 rounded-xl border border-line p-5 text-sm">
          <Row label="What"><span className="font-semibold text-ink-strong">{booking.eventTitle}</span> with {host.name}</Row>
          <Row label="When">
            <span className={cancelled ? "line-through" : undefined}>
              {formatInTimeZone(start, booking.inviteeTimezone, "h:mm a")} – {formatInTimeZone(end, booking.inviteeTimezone, "h:mm a")},{" "}
              {formatInTimeZone(start, booking.inviteeTimezone, "EEEE, d MMMM yyyy")}
            </span>
          </Row>
          <Row label="Length"><span className="inline-flex items-center gap-1.5"><Clock className="size-4 text-muted" /> {formatDuration(booking.durationMinutes)}</span></Row>
          <Row label="Time zone"><span className="inline-flex items-center gap-1.5"><Globe className="size-4 text-muted" /> {booking.inviteeTimezone.replace(/_/g, " ")} ({tzAbbr(booking.inviteeTimezone)})</span></Row>
          <Row label="Where">
            {booking.meetingUrl && !cancelled ? (
              <a href={booking.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-semibold underline decoration-2 underline-offset-4" style={{ textDecorationColor: accent }}>
                <Video className="size-4 shrink-0" /> {booking.meetingUrl.replace("https://", "")}
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5"><LocationIcon kind={booking.locationKind} className="size-4" /> {locationLabel(booking.locationKind, booking.locationDetails)}</span>
            )}
          </Row>
          {cancelled && booking.cancelReason && <Row label="Reason">{booking.cancelReason}</Row>}
        </dl>

        {error && <p role="alert" className="mt-4 rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

        {mode === "view" && !cancelled && (
          <div className="mt-6 flex flex-wrap gap-3">
            {reschedule && (
              <button type="button" className="btn px-5 py-3" style={{ backgroundColor: accent, color: onAccent }} onClick={() => { setMode("reschedule"); setNotice(null); }}>
                Reschedule
              </button>
            )}
            {data.canCancel && (
              <button type="button" className="btn btn-secondary px-5 py-3" onClick={() => { setMode("cancel"); setNotice(null); }}>
                Cancel meeting
              </button>
            )}
            {!data.canCancel && <p className="text-sm text-muted">This meeting has already started, so it can&apos;t be changed here.</p>}
          </div>
        )}

        {mode === "reschedule" && reschedule && (
          <div className="mt-6 border-t border-line pt-6">
            <h2 className="mb-4 text-lg font-bold">Pick a new time</h2>
            <SlotPicker
              availability={reschedule.availability}
              rules={reschedule.eventType}
              busy={reschedule.busy}
              timezone={tz}
              onTimezoneChange={setTimezone}
              selected={selected}
              onSelect={setSelected}
              accent={accent}
              loadSlots={loadSlots}
            />
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn px-5 py-3"
                style={{ backgroundColor: accent, color: onAccent }}
                disabled={!selected || pending}
                onClick={() => selected && act({ action: "reschedule", startTime: selected })}
              >
                {pending && <Loader2 className="size-4 animate-spin" />}
                {selected ? `Move to ${formatInTimeZone(new Date(selected), tz, "EEE d MMM, h:mm a")}` : "Select a new time"}
              </button>
              <button type="button" className="btn btn-secondary px-5 py-3" onClick={() => { setMode("view"); setSelected(null); setError(null); }}>
                Keep current time
              </button>
            </div>
          </div>
        )}

        {mode === "cancel" && (
          <div className="mt-6 border-t border-line pt-6">
            <label htmlFor="cancel-reason" className="label">Reason for cancelling (optional, shared with {host.name})</label>
            <textarea id="cancel-reason" rows={3} maxLength={500} className="input resize-y" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" className="btn btn-danger px-5 py-3" disabled={pending} onClick={() => act({ action: "cancel", reason: reason.trim() || undefined })}>
                {pending && <Loader2 className="size-4 animate-spin" />} Cancel meeting
              </button>
              <button type="button" className="btn btn-secondary px-5 py-3" onClick={() => { setMode("view"); setError(null); }}>
                Keep meeting
              </button>
            </div>
          </div>
        )}
      </div>
      <Link href="/" className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-ink">
        <LogoMark className="size-5" /> Powered by SlotFlow
      </Link>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-20 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}
