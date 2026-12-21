"use client";

import { Plus, Trash2 } from "lucide-react";
import type { TimeRange } from "@/types";

/** "HH:mm" options in 15-minute steps, 00:00 to 24:00. */
export const TIME_OPTIONS: string[] = Array.from({ length: 97 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});

export function formatTimeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (h === 24) return "12:00 am (midnight)";
  const suffix = h < 12 ? "am" : "pm";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Returns an error message when ranges are invalid, otherwise null. */
export function validateRanges(ranges: TimeRange[]): string | null {
  const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  for (const r of sorted) if (r.end <= r.start) return "End time must be after start time.";
  for (let i = 1; i < sorted.length; i++) if (sorted[i].start < sorted[i - 1].end) return "Time ranges overlap.";
  return null;
}

/** Suggest a new range after the last one. */
export function nextRange(ranges: TimeRange[]): TimeRange {
  const last = [...ranges].sort((a, b) => a.end.localeCompare(b.end)).at(-1);
  if (!last) return { start: "09:00", end: "17:00" };
  const idx = TIME_OPTIONS.indexOf(last.end);
  const start = TIME_OPTIONS[Math.min(idx + 4, 95)];
  const end = TIME_OPTIONS[Math.min(idx + 8, 96)];
  return { start, end };
}

export function TimeRangesEditor({
  ranges,
  onChange,
  idPrefix,
}: {
  ranges: TimeRange[];
  onChange(next: TimeRange[]): void;
  idPrefix: string;
}) {
  const error = validateRanges(ranges);
  return (
    <div className="space-y-2">
      {ranges.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <select
            aria-label="Start time"
            id={`${idPrefix}-start-${i}`}
            className="input w-auto min-w-0 flex-1 py-2 sm:flex-none"
            value={r.start}
            onChange={(e) => onChange(ranges.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
          >
            {TIME_OPTIONS.slice(0, 96).map((t) => <option key={t} value={t}>{formatTimeLabel(t)}</option>)}
          </select>
          <span className="text-muted">–</span>
          <select
            aria-label="End time"
            className="input w-auto min-w-0 flex-1 py-2 sm:flex-none"
            value={r.end}
            onChange={(e) => onChange(ranges.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
          >
            {TIME_OPTIONS.slice(1).map((t) => <option key={t} value={t}>{formatTimeLabel(t)}</option>)}
          </select>
          <button
            type="button"
            className="btn btn-ghost p-2 text-muted hover:text-danger"
            aria-label="Remove time range"
            onClick={() => onChange(ranges.filter((_, j) => j !== i))}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost px-2 py-1.5 text-xs" onClick={() => onChange([...ranges, nextRange(ranges)])}>
        <Plus className="size-3.5" /> Add time range
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
