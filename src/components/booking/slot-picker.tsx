"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeft, ChevronRight, Globe, Loader2 } from "lucide-react";
import type { Availability } from "@/types";
import { getSlotsForDate, type BusyBlock, type SlotRules } from "@/lib/scheduling/slots";
import { timezoneOptions } from "@/lib/scheduling/timezones";
import { cn, readableTextOn } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

interface SlotPickerProps {
  availability: Availability;
  rules: SlotRules;
  busy: BusyBlock[];
  timezone: string;
  onTimezoneChange(tz: string): void;
  /** Selected slot, ISO string. */
  selected: string | null;
  onSelect(iso: string): void;
  accent?: string;
  /** Extra timezones to always show in the dropdown (e.g. the visitor's own). */
  extraTimezones?: string[];
  /** Compact layout for modals: calendar above slots. */
  compact?: boolean;
  /**
   * Server-side slots for a date (ISO strings). When given, the chosen day shows
   * these (they include Google Calendar busy times); the calendar highlights still
   * come from the local estimate.
   */
  loadSlots?(dateKey: string, timezone: string): Promise<string[]>;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Month calendar + timezone dropdown + time slots. */
export function SlotPicker({
  availability,
  rules,
  busy,
  timezone,
  onTimezoneChange,
  selected,
  onSelect,
  accent = "#FF922B",
  extraTimezones = [],
  compact,
  loadSlots,
}: SlotPickerProps) {
  const nowMs = useNow();
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = formatInTimeZone(now, timezone, "yyyy-MM-dd");
  const [month, setMonth] = useState(() => startOfMonth(new Date(`${todayKey}T12:00:00`)));
  const [dateKey, setDateKey] = useState<string | null>(() =>
    selected ? formatInTimeZone(new Date(selected), timezone, "yyyy-MM-dd") : null,
  );
  const onAccent = readableTextOn(accent);

  const days = useMemo(
    () => eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) }),
    [month],
  );

  const slotsByDay = useMemo(() => {
    const map = new Map<string, Date[]>();
    for (const d of days) {
      if (!isSameMonth(d, month)) continue;
      const key = format(d, "yyyy-MM-dd");
      if (key < todayKey) continue;
      map.set(key, getSlotsForDate(key, timezone, availability, rules, busy, { now }));
    }
    return map;
  }, [days, month, todayKey, timezone, availability, rules, busy, now]);

  // If the chosen day has no slots in the current timezone, show nothing selected.
  const activeKey = dateKey && (slotsByDay.get(dateKey)?.length ?? 0) > 0 ? dateKey : null;
  const localSlots = activeKey ? slotsByDay.get(activeKey) ?? [] : [];

  // Server slots per "date|timezone"; "error" falls back to the local estimate.
  const [remote, setRemote] = useState<Record<string, string[] | "error">>({});
  const requested = useRef(new Set<string>());
  const remoteKey = loadSlots && activeKey ? `${activeKey}|${timezone}` : null;
  useEffect(() => {
    if (!loadSlots || !remoteKey || requested.current.has(remoteKey)) return;
    requested.current.add(remoteKey);
    const [d, tz] = remoteKey.split("|");
    loadSlots(d, tz).then(
      (list) => setRemote((r) => ({ ...r, [remoteKey]: list })),
      () => setRemote((r) => ({ ...r, [remoteKey]: "error" })),
    );
  }, [loadSlots, remoteKey]);
  const remoteSlots = remoteKey ? remote[remoteKey] : undefined;
  const loadingSlots = Boolean(remoteKey) && remoteSlots === undefined;
  const slots = Array.isArray(remoteSlots) ? remoteSlots.map((iso) => new Date(iso)) : localSlots;
  const canGoBack = startOfMonth(new Date(`${todayKey}T12:00:00`)) < month;
  const tzList = timezoneOptions([timezone, ...extraTimezones]);

  return (
    <div className={cn("grid gap-6", !compact && "md:grid-cols-[minmax(0,1fr)_12rem]")}>
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">{format(month, "MMMM yyyy")}</h3>
          <div className="flex gap-1">
            <button type="button" aria-label="Previous month" className="btn btn-ghost p-2" disabled={!canGoBack} onClick={() => setMonth((m) => subMonths(m, 1))}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" aria-label="Next month" className="btn btn-ghost p-2" onClick={() => setMonth((m) => addMonths(m, 1))}>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold tracking-wide text-muted uppercase">
          {WEEKDAYS.map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-1" role="grid" aria-label="Choose a date">
          {days.map((d) => {
            const key = format(d, "yyyy-MM-dd");
            const inMonth = isSameMonth(d, month);
            const available = inMonth && (slotsByDay.get(key)?.length ?? 0) > 0;
            const isActive = key === activeKey;
            const isToday = key === todayKey;
            return (
              <button
                key={key}
                type="button"
                disabled={!available}
                onClick={() => setDateKey(key)}
                aria-pressed={isActive}
                aria-label={format(d, "EEEE, d MMMM yyyy") + (available ? "" : " (unavailable)")}
                className={cn(
                  "relative mx-auto flex size-10 items-center justify-center rounded-full text-sm transition-colors sm:size-11",
                  !inMonth && "invisible",
                  available ? "font-bold text-ink-strong hover:brightness-95" : "cursor-default text-line-strong",
                )}
                style={
                  isActive
                    ? { backgroundColor: accent, color: onAccent }
                    : available
                      ? { backgroundColor: `${accent}1f`, color: "#3a2d1a" }
                      : undefined
                }
              >
                {format(d, "d")}
                {isToday && <span className="absolute bottom-1 size-1 rounded-full" style={{ backgroundColor: isActive ? onAccent : accent }} />}
              </button>
            );
          })}
        </div>

        <div className="mt-5">
          <label htmlFor="tz-select" className="label flex items-center gap-1.5">
            <Globe className="size-3.5" aria-hidden /> Time zone
          </label>
          <select id="tz-select" className="input" value={timezone} onChange={(e) => onTimezoneChange(e.target.value)}>
            {tzList.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label} ({tz.abbr}) · {formatInTimeZone(now, tz.value, "h:mm a")}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink-strong">
          {activeKey ? format(new Date(`${activeKey}T12:00:00`), "EEEE, d MMMM") : "Select a date"}
        </p>
        {!activeKey ? (
          <p className="mt-2 text-sm text-muted">Days with open times are highlighted.</p>
        ) : loadingSlots ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Checking open times…</p>
        ) : slots.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No open times left on this day. Please pick another date.</p>
        ) : (
          <ul className={cn("mt-3 grid grid-cols-2 gap-2 overflow-y-auto pr-1", compact ? "max-h-56 sm:grid-cols-3" : "md:max-h-[26rem] md:grid-cols-1")}>
            {slots.map((slot) => {
              const iso = slot.toISOString();
              const active = iso === selected;
              return (
                <li key={iso}>
                  <button
                    type="button"
                    onClick={() => onSelect(iso)}
                    aria-pressed={active}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors"
                    style={
                      active
                        ? { backgroundColor: accent, borderColor: accent, color: onAccent }
                        : { borderColor: `${accent}80`, color: "#3a2d1a" }
                    }
                  >
                    {formatInTimeZone(slot, timezone, "h:mm a")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
