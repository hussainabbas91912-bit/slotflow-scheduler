"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { ArrowLeft, CalendarCheck, CalendarDays, CalendarPlus, Clock, Globe, Loader2, Video } from "lucide-react";
import type { Booking, PublicBookingContext } from "@/types";
import { dataSource } from "@/lib/data";
import { buildIcs, downloadIcs } from "@/lib/scheduling/ics";
import { detectTimezone, tzAbbr } from "@/lib/scheduling/timezones";
import { Avatar } from "@/components/ui/avatar";
import { LogoMark } from "@/components/ui/logo";
import { LocationIcon, locationLabel } from "@/components/event-types/location";
import { formatDuration, readableTextOn } from "@/lib/utils";
import { SlotPicker } from "./slot-picker";
import { EmbedFrame, postToParent } from "./embed-frame";

type Step = "pick" | "details" | "confirmed";

function formatRange(startIso: string, durationMinutes: number, tz: string) {
  const start = new Date(startIso);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return {
    date: formatInTimeZone(start, tz, "EEEE, d MMMM yyyy"),
    time: `${formatInTimeZone(start, tz, "h:mm a")} – ${formatInTimeZone(end, tz, "h:mm a")}`,
  };
}

/**
 * Public booking page. With ?embed=1 (used by public/embed.js and iframe
 * snippets) it drops the page chrome, keeps the background transparent and
 * reports its height and bookings to the embedding site.
 */
export function BookingView() {
  const embed = useSearchParams().get("embed") === "1";
  return embed ? (
    <EmbedFrame>
      <BookingPage embed />
    </EmbedFrame>
  ) : (
    <BookingPage embed={false} />
  );
}

function BookingPage({ embed }: { embed: boolean }) {
  const params = useParams<{ username: string; eventSlug: string }>();
  const [ctx, setCtx] = useState<PublicBookingContext | null | "loading">("loading");
  const [visitorTz] = useState(detectTimezone);
  const [timezone, setTimezone] = useState(visitorTz);
  const [selected, setSelected] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("pick");
  const [booking, setBooking] = useState<Booking | null>(null);
  const loadSlots = useCallback(
    (date: string, tz: string) => dataSource.loadSlots(params.username, params.eventSlug, date, tz),
    [params.username, params.eventSlug],
  );

  useEffect(() => {
    let cancelled = false;
    dataSource.loadPublicBooking(params.username, params.eventSlug).then(
      (c) => !cancelled && setCtx(c),
      () => !cancelled && setCtx(null),
    );
    return () => {
      cancelled = true;
    };
  }, [params.username, params.eventSlug]);

  if (ctx === "loading") {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" /> Loading booking page…
      </div>
    );
  }

  if (!ctx) {
    return (
      <div className="mx-auto flex max-w-md flex-1 flex-col items-start justify-center gap-3 px-5 py-20">
        <CalendarDays className="size-8 text-accent" aria-hidden />
        <h1 className="text-2xl font-bold">This booking link isn&apos;t available</h1>
        <p className="text-sm text-muted">
          The event type may have been turned off, the account may be unavailable, or the link has a typo.
        </p>
        <Link href="/" className="btn btn-primary" target={embed ? "_blank" : undefined}>Go to SlotFlow</Link>
      </div>
    );
  }

  const { profile, eventType, branding } = ctx;
  const accent = branding.accentColor || "#FF922B";
  const onAccent = readableTextOn(accent);
  const style = { "--brand": accent, "--on-brand": onAccent } as CSSProperties;
  const chosen = selected ? formatRange(selected, eventType.durationMinutes, timezone) : null;

  return (
    <div className={embed ? "flex flex-col items-center p-1" : "flex flex-1 flex-col items-center px-3 py-6 sm:px-6 sm:py-12"} style={style}>
      <div className="card w-full max-w-5xl overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          {/* Left: host + event details */}
          <aside className="border-b border-line p-6 sm:p-8 lg:border-r lg:border-b-0">
            {step === "details" && (
              <button type="button" onClick={() => setStep("pick")} className="btn btn-secondary mb-6 flex rounded-full p-2" aria-label="Back to times">
                <ArrowLeft className="size-4" />
              </button>
            )}
            <Avatar name={profile.name} src={branding.avatarUrl} color={accent} className="size-16 text-lg" />
            <p className="mt-4 text-sm font-semibold text-muted">{profile.name}</p>
            <h1 className="mt-1 text-2xl leading-tight font-bold">{eventType.title}</h1>
            <ul className="mt-4 space-y-2.5 text-sm text-ink">
              <li className="flex items-center gap-2.5"><Clock className="size-4 text-muted" aria-hidden /> {formatDuration(eventType.durationMinutes)}</li>
              <li className="flex items-center gap-2.5">
                <LocationIcon kind={eventType.locationKind} className="size-4 text-muted" />
                <span className="badge" style={{ backgroundColor: `${accent}1a`, borderColor: `${accent}66` }}>
                  {locationLabel(eventType.locationKind, eventType.locationDetails)}
                </span>
              </li>
              {chosen && step !== "pick" && (
                <li className="flex items-start gap-2.5 font-semibold text-ink-strong">
                  <CalendarDays className="mt-0.5 size-4 shrink-0" style={{ color: accent }} aria-hidden />
                  <span>{chosen.time}, {chosen.date}</span>
                </li>
              )}
              {step !== "pick" && (
                <li className="flex items-center gap-2.5"><Globe className="size-4 text-muted" aria-hidden /> {timezone.replace(/_/g, " ")} ({tzAbbr(timezone)})</li>
              )}
            </ul>
            {eventType.description && (
              <p className="prose-justify mt-5 text-sm leading-relaxed text-muted">{eventType.description}</p>
            )}
            {branding.bio && (
              <div className="mt-6 border-t border-line pt-5">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">About {profile.name.split(" ")[0]}</p>
                <p className="prose-justify mt-2 text-sm leading-relaxed text-ink">{branding.bio}</p>
              </div>
            )}
          </aside>

          {/* Right: picker / form / confirmation */}
          <section className="p-6 sm:p-8">
            {step === "pick" && (
              <>
                <h2 className="mb-5 text-xl font-bold">Select a date &amp; time</h2>
                <SlotPicker
                  availability={ctx.availability}
                  rules={eventType}
                  busy={ctx.busy}
                  timezone={timezone}
                  onTimezoneChange={setTimezone}
                  selected={selected}
                  onSelect={(iso) => {
                    setSelected(iso);
                    setStep("details");
                    postToParent({ type: "slotflow:time_selected", startTime: iso });
                  }}
                  accent={accent}
                  extraTimezones={[visitorTz]}
                  loadSlots={loadSlots}
                />
              </>
            )}

            {step === "details" && selected && (
              <DetailsForm
                ctx={ctx}
                startIso={selected}
                timezone={timezone}
                accent={accent}
                onBooked={(b) => {
                  setBooking(b);
                  setStep("confirmed");
                  postToParent({
                    type: "slotflow:event_scheduled",
                    booking: { id: b.id, eventTitle: b.eventTitle, startTime: b.startTime, endTime: b.endTime, timezone: b.inviteeTimezone },
                  });
                }}
              />
            )}

            {step === "confirmed" && booking && (
              <Confirmation ctx={ctx} booking={booking} accent={accent} onAccent={onAccent} embed={embed} />
            )}
          </section>
        </div>
      </div>
      <Link
        href="/"
        target={embed ? "_blank" : undefined}
        className={`${embed ? "mt-3" : "mt-6"} inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-ink`}
      >
        <LogoMark className="size-5" /> Powered by SlotFlow
      </Link>
    </div>
  );
}

function DetailsForm({
  ctx,
  startIso,
  timezone,
  accent,
  onBooked,
}: {
  ctx: PublicBookingContext;
  startIso: string;
  timezone: string;
  accent: string;
  onBooked(b: Booking): void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const questions = ctx.branding.intakeQuestions;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Please enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Please enter a valid email.";
    for (const q of questions) if (q.required && !answers[q.id]?.trim()) next[q.id] = "This question is required.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    setSubmitError(null);
    let booking: Booking;
    try {
      booking = await dataSource.createBooking({
      eventTypeId: ctx.eventType.id,
      startTime: startIso,
      inviteeName: name.trim(),
      inviteeEmail: email.trim(),
      inviteeTimezone: timezone,
      answers: questions
        .filter((q) => answers[q.id]?.trim())
        .map((q) => ({ questionId: q.id, question: q.label, answer: answers[q.id].trim() })),
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not book this time. Please try again.");
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    onBooked(booking);
  }

  const brandFocus = { "--color-accent": accent } as CSSProperties;

  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-5 text-left" noValidate style={brandFocus}>
      <h2 className="text-xl font-bold">Enter your details</h2>
      <div>
        <label htmlFor="inv-name" className="label">Name *</label>
        <input id="inv-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        {errors.name && <p className="mt-1 text-xs text-danger">{errors.name}</p>}
      </div>
      <div>
        <label htmlFor="inv-email" className="label">Email *</label>
        <input id="inv-email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        {errors.email && <p className="mt-1 text-xs text-danger">{errors.email}</p>}
      </div>
      {questions.map((q) => (
        <div key={q.id}>
          <label htmlFor={`q-${q.id}`} className="label">{q.label}{q.required && " *"}</label>
          {q.type === "textarea" ? (
            <textarea
              id={`q-${q.id}`}
              rows={4}
              className="input resize-y"
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
            />
          ) : (
            <input
              id={`q-${q.id}`}
              className="input"
              value={answers[q.id] ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
            />
          )}
          {errors[q.id] && <p className="mt-1 text-xs text-danger">{errors[q.id]}</p>}
        </div>
      ))}
      <p className="text-xs text-muted">
        By confirming you agree to share these details with {ctx.profile.name} for this meeting.
      </p>
      {submitError && (
        <p role="alert" className="rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger">{submitError}</p>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="btn px-6 py-3"
        style={{ backgroundColor: accent, color: readableTextOn(accent) }}
      >
        {submitting && <Loader2 className="size-4 animate-spin" />} Schedule Event
      </button>
    </form>
  );
}

function Confirmation({
  ctx,
  booking,
  accent,
  onAccent,
  embed,
}: {
  ctx: PublicBookingContext;
  booking: Booking;
  accent: string;
  onAccent: string;
  embed: boolean;
}) {
  const when = formatRange(booking.startTime, booking.durationMinutes, booking.inviteeTimezone);
  const location = booking.meetingUrl ?? locationLabel(booking.locationKind, booking.locationDetails);

  function addToCalendar() {
    const ics = buildIcs({
      uid: booking.id,
      title: `${booking.eventTitle} with ${ctx.profile.name}`,
      description: [
        `${booking.eventTitle} booked via SlotFlow.`,
        booking.meetingUrl ? `Join: ${booking.meetingUrl}` : "",
        ...booking.answers.map((a) => `${a.question}: ${a.answer}`),
      ].filter(Boolean).join("\n"),
      start: new Date(booking.startTime),
      end: new Date(booking.endTime),
      location,
      url: booking.meetingUrl ?? undefined,
      organizerName: ctx.profile.name,
      organizerEmail: ctx.profile.email,
      attendeeName: booking.inviteeName,
      attendeeEmail: booking.inviteeEmail,
    });
    downloadIcs(`${ctx.eventType.slug}-${booking.startTime.slice(0, 10)}`, ics);
  }

  return (
    <div className="flex flex-col items-start gap-5 py-2">
      <span className="inline-flex size-14 items-center justify-center rounded-full" style={{ backgroundColor: accent, color: onAccent }}>
        <CalendarCheck className="size-7" aria-hidden />
      </span>
      <div>
        <h2 className="text-2xl font-bold">You are scheduled</h2>
        <p className="mt-1 text-sm text-muted">A confirmation with a calendar invite is on its way to {booking.inviteeEmail}.</p>
      </div>
      <dl className="w-full max-w-lg space-y-3 rounded-xl border border-line p-5 text-sm">
        <div className="flex gap-3"><dt className="w-20 shrink-0 text-muted">What</dt><dd className="font-semibold text-ink-strong">{booking.eventTitle}</dd></div>
        <div className="flex gap-3"><dt className="w-20 shrink-0 text-muted">With</dt><dd className="text-ink">{ctx.profile.name}</dd></div>
        <div className="flex gap-3"><dt className="w-20 shrink-0 text-muted">When</dt><dd className="text-ink">{when.time}<br />{when.date}</dd></div>
        <div className="flex gap-3"><dt className="w-20 shrink-0 text-muted">Time zone</dt><dd className="text-ink">{booking.inviteeTimezone.replace(/_/g, " ")} ({tzAbbr(booking.inviteeTimezone)})</dd></div>
        <div className="flex gap-3">
          <dt className="w-20 shrink-0 text-muted">Where</dt>
          <dd className="min-w-0 text-ink">
            {booking.meetingUrl ? (
              <a href={booking.meetingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all font-semibold underline decoration-2 underline-offset-4" style={{ textDecorationColor: accent }}>
                <Video className="size-4 shrink-0" /> {booking.meetingUrl.replace("https://", "")}
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5"><LocationIcon kind={booking.locationKind} className="size-4" /> {location}</span>
            )}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={addToCalendar} className="btn px-5 py-3" style={{ backgroundColor: accent, color: onAccent }}>
          <CalendarPlus className="size-4" /> Add to Calendar
        </button>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-secondary px-5 py-3">
          Book another time
        </button>
      </div>
      {booking.manageUrl && (
        <p className="text-sm text-muted">
          Need to change something?{" "}
          <a
            href={booking.manageUrl}
            // The manage page refuses to load in a frame, so open it in a new tab.
            target={embed ? "_blank" : undefined}
            rel={embed ? "noopener" : undefined}
            className="font-semibold text-ink-strong underline decoration-2 underline-offset-4" style={{ textDecorationColor: accent }}>
            Reschedule or cancel
          </a>{" "}
          (the link is also in your email).
        </p>
      )}
    </div>
  );
}
