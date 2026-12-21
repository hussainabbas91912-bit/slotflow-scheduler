"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarCheck, ChevronLeft, ChevronRight, Clock, Video } from "lucide-react";
import { cn, readableTextOn } from "@/lib/utils";

const ACCENTS = ["#FF922B", "#3F8F5B", "#4C6EF5", "#C2255C"];
const SLOTS = ["09:00", "09:30", "10:00", "11:30", "14:00", "15:30", "16:00", "17:00"];

/** Self-contained demo of the booking flow for the landing page. */
export function LivePreview() {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [selected, setSelected] = useState<Date | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [booked, setBooked] = useState(false);
  const [accent, setAccent] = useState(ACCENTS[0]);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month)),
    end: endOfWeek(endOfMonth(month)),
  });
  const isOpen = (d: Date) => !isBefore(d, today) && d.getDay() !== 0 && d.getDay() !== 6;
  const onAccent = readableTextOn(accent);

  function reset() {
    setBooked(false);
    setSelected(null);
    setSlot(null);
  }

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream px-5 py-3">
        <span className="text-xs font-medium text-muted">slotflow.app/hussain/discovery-call</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">Accent</span>
          {ACCENTS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Use accent ${c}`}
              onClick={() => setAccent(c)}
              className={cn("size-5 rounded-full border-2", accent === c ? "border-ink-strong" : "border-white")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-start gap-4 border-b border-line p-5">
          <span
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full font-display font-bold"
            style={{ backgroundColor: accent, color: onAccent }}
          >
            HA
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Hussain Abbas</p>
            <h3 className="text-xl font-bold">30-min Discovery Call</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="badge"><Clock className="size-3.5" /> 30 min</span>
              <span className="badge"><Video className="size-3.5" /> Google Meet</span>
            </div>
          </div>
        </div>

        <div className="p-6">
          {booked && selected && slot ? (
            <div className="flex h-full flex-col items-start justify-center gap-3 py-8">
              <span className="inline-flex size-12 items-center justify-center rounded-full" style={{ backgroundColor: accent, color: onAccent }}>
                <CalendarCheck className="size-6" />
              </span>
              <h4 className="text-lg font-bold">You&apos;re booked!</h4>
              <p className="text-sm text-muted">
                {format(selected, "EEEE, d MMMM")} at {slot} (PKT). A calendar invite and Meet link are on their way.
              </p>
              <button type="button" className="btn btn-secondary mt-2" onClick={reset}>Try again</button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-display font-bold text-ink-strong">{format(month, "MMMM yyyy")}</p>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="Previous month"
                      className="btn btn-ghost p-1.5"
                      disabled={!isBefore(startOfMonth(today), month)}
                      onClick={() => setMonth((m) => subMonths(m, 1))}
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button type="button" aria-label="Next month" className="btn btn-ghost p-1.5" onClick={() => setMonth((m) => addMonths(m, 1))}>
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-1">
                  {days.map((d) => {
                    const inMonth = isSameMonth(d, month);
                    const open = inMonth && isOpen(d);
                    const active = selected && isSameDay(d, selected);
                    return (
                      <button
                        key={d.toISOString()}
                        type="button"
                        disabled={!open}
                        onClick={() => { setSelected(d); setSlot(null); }}
                        className={cn(
                          "h-9 rounded-lg text-sm transition-colors",
                          !inMonth && "invisible",
                          open ? "font-semibold text-ink-strong hover:bg-cream-deep" : "text-line-strong",
                        )}
                        style={active ? { backgroundColor: accent, color: onAccent } : open ? { backgroundColor: "#FFF7EF" } : undefined}
                      >
                        {format(d, "d")}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="sm:w-36">
                <p className="text-sm font-semibold text-ink-strong">
                  {selected ? format(selected, "EEE, d MMM") : "Pick a day"}
                </p>
                <div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-1">
                  {selected ? (
                    SLOTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSlot(s)}
                        className="rounded-lg border px-3 py-2 text-sm font-semibold transition-colors"
                        style={slot === s ? { backgroundColor: accent, borderColor: accent, color: onAccent } : { borderColor: "#d9ccba" }}
                      >
                        {s}
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-muted">Available days are highlighted.</p>
                  )}
                </div>
                {slot && (
                  <button
                    type="button"
                    className="btn mt-3 w-full"
                    style={{ backgroundColor: accent, color: onAccent }}
                    onClick={() => setBooked(true)}
                  >
                    Confirm {slot}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LivePreviewSkeleton() {
  return <div className="card h-[460px] animate-pulse bg-card" aria-label="Loading preview" />;
}
