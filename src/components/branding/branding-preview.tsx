"use client";

import { Clock, Video } from "lucide-react";
import type { Branding, EventType, UserProfile } from "@/types";
import { Avatar } from "@/components/ui/avatar";
import { formatDuration, readableTextOn } from "@/lib/utils";

const SAMPLE_SLOTS = ["9:30 AM", "11:00 AM", "2:00 PM", "3:30 PM"];

/** A scaled-down booking page that reflects unsaved branding changes. */
export function BrandingPreview({
  branding,
  profile,
  eventType,
}: {
  branding: Branding;
  profile: UserProfile;
  eventType?: EventType;
}) {
  const accent = /^#[0-9a-f]{6}$/i.test(branding.accentColor) ? branding.accentColor : "#FF922B";
  const onAccent = readableTextOn(accent);
  const days = Array.from({ length: 14 }, (_, i) => i + 8);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-cream px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="size-2.5 rounded-full bg-line-strong" />
        <span className="ml-2 truncate text-xs text-muted">slotflow.app/{profile.username}/{eventType?.slug ?? "your-event"}</span>
      </div>
      <div className="grid sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="border-b border-line p-5 sm:border-r sm:border-b-0">
          <Avatar name={profile.name} src={branding.avatarUrl} color={accent} className="size-14 text-base" />
          <p className="mt-3 text-xs font-semibold text-muted">{profile.name}</p>
          <p className="font-display text-lg leading-snug font-bold text-ink-strong">{eventType?.title ?? "Your event"}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="badge py-0.5"><Clock className="size-3" /> {formatDuration(eventType?.durationMinutes ?? 30)}</span>
            <span className="badge py-0.5" style={{ backgroundColor: `${accent}1a`, borderColor: `${accent}66` }}><Video className="size-3" /> Google Meet</span>
          </div>
          {branding.bio ? (
            <p className="prose-justify mt-3 text-xs leading-relaxed text-ink">{branding.bio}</p>
          ) : (
            <p className="mt-3 text-xs text-muted italic">Your bio appears here.</p>
          )}
        </div>
        <div className="space-y-4 p-5">
          <div>
            <p className="text-xs font-bold text-ink-strong">Select a date &amp; time</p>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {days.map((d) => {
                const active = d === 16;
                const available = d % 7 !== 6 && d % 7 !== 0;
                return (
                  <span
                    key={d}
                    className="flex h-7 items-center justify-center rounded-full text-[11px] font-semibold"
                    style={active ? { backgroundColor: accent, color: onAccent } : available ? { backgroundColor: `${accent}1f`, color: "#3a2d1a" } : { color: "#d9ccba" }}
                  >
                    {d}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SAMPLE_SLOTS.map((s, i) => (
              <span
                key={s}
                className="rounded-md border py-1.5 text-center text-[11px] font-semibold"
                style={i === 1 ? { backgroundColor: accent, borderColor: accent, color: onAccent } : { borderColor: `${accent}80`, color: "#3a2d1a" }}
              >
                {s}
              </span>
            ))}
          </div>
          <div className="space-y-2 border-t border-line pt-4">
            <p className="text-xs font-bold text-ink-strong">Your details</p>
            {["Name *", "Email *", ...branding.intakeQuestions.map((q) => `${q.label || "Untitled question"}${q.required ? " *" : ""}`)].map((label, i) => (
              <div key={`${label}-${i}`}>
                <p className="mb-1 text-[10px] font-semibold text-ink">{label}</p>
                <div className={`rounded-md border border-line-strong bg-card ${i >= 2 && branding.intakeQuestions[i - 2]?.type === "textarea" ? "h-10" : "h-6"}`} />
              </div>
            ))}
            <span className="mt-1 inline-block rounded-md px-3 py-1.5 text-[11px] font-semibold" style={{ backgroundColor: accent, color: onAccent }}>
              Schedule Event
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
