"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarOff, Check, Clock4, Plus, Trash2 } from "lucide-react";
import type { Availability, DateOverride, DayOfWeek } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { useNow } from "@/lib/use-now";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { Toggle } from "@/components/ui/toggle";
import { TIMEZONES } from "@/lib/scheduling/timezones";
import { cn } from "@/lib/utils";
import { TimeRangesEditor, formatTimeLabel, validateRanges } from "./time-ranges";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEK_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export function AvailabilityView() {
  const { data, saveAvailability } = useStore();
  const [draft, setDraft] = useState<Availability>(data.availability);
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.availability);
  const hasErrors =
    draft.weekly.some((d) => d.enabled && validateRanges(d.ranges)) ||
    draft.overrides.some((o) => o.kind === "custom" && (o.ranges.length === 0 || validateRanges(o.ranges)));

  function update(fn: (a: Availability) => Availability) {
    setSaved(false);
    setDraft((d) => fn(structuredClone(d)));
  }

  async function save() {
    await saveAvailability(draft);
    setSaved(true);
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Availability"
        description="Set the hours people can book you. Booking pages only offer times inside these hours, minus buffers and existing meetings."
        actions={
          <>
            {dirty && <button type="button" className="btn btn-secondary" onClick={() => { setDraft(data.availability); setSaved(false); }}>Discard</button>}
            <button type="button" className="btn btn-primary" disabled={!dirty || hasErrors} onClick={save}>
              {saved && !dirty ? <><Check className="size-4" /> Saved</> : "Save changes"}
            </button>
          </>
        }
      />

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="card">
          <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold"><Clock4 className="size-4" /> Weekly hours</h2>
              <p className="text-xs text-muted">Repeats every week.</p>
            </div>
            <div className="sm:w-64">
              <label htmlFor="host-tz" className="sr-only">Your timezone</label>
              <select id="host-tz" className="input" value={draft.timezone} onChange={(e) => update((a) => ({ ...a, timezone: e.target.value }))}>
                {TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label} ({t.abbr})</option>)}
              </select>
            </div>
          </div>
          <ul className="divide-y divide-line">
            {WEEK_ORDER.map((dayNum) => {
              const day = draft.weekly.find((d) => d.day === dayNum)!;
              return (
                <li key={dayNum} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start">
                  <div className="flex w-40 shrink-0 items-center gap-3 pt-1.5">
                    <Toggle
                      size="sm"
                      label={`${DAY_NAMES[dayNum]} available`}
                      srOnlyLabel
                      checked={day.enabled}
                      onChange={(enabled) =>
                        update((a) => {
                          const d = a.weekly.find((x) => x.day === dayNum)!;
                          d.enabled = enabled;
                          if (enabled && d.ranges.length === 0) d.ranges = [{ start: "09:00", end: "17:00" }];
                          return a;
                        })
                      }
                    />
                    <span className={cn("text-sm font-semibold", day.enabled ? "text-ink-strong" : "text-muted")}>{DAY_NAMES[dayNum]}</span>
                  </div>
                  <div className="flex-1">
                    {day.enabled ? (
                      <TimeRangesEditor
                        idPrefix={`day-${dayNum}`}
                        ranges={day.ranges}
                        onChange={(ranges) =>
                          update((a) => {
                            const d = a.weekly.find((x) => x.day === dayNum)!;
                            d.ranges = ranges;
                            if (ranges.length === 0) d.enabled = false;
                            return a;
                          })
                        }
                      />
                    ) : (
                      <p className="pt-2 text-sm text-muted">Unavailable</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <OverridesCard draft={draft} update={update} />
      </div>
    </section>
  );
}

function OverridesCard({
  draft,
  update,
}: {
  draft: Availability;
  update(fn: (a: Availability) => Availability): void;
}) {
  const now = useNow();
  const today = formatInTimeZone(new Date(now), draft.timezone, "yyyy-MM-dd");
  const [date, setDate] = useState("");
  const [kind, setKind] = useState<DateOverride["kind"]>("unavailable");
  const upcoming = draft.overrides.filter((o) => o.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const exists = draft.overrides.some((o) => o.date === date);

  function add() {
    if (!date || exists) return;
    update((a) => {
      a.overrides.push({ date, kind, ranges: kind === "custom" ? [{ start: "10:00", end: "14:00" }] : [] });
      return a;
    });
    setDate("");
  }

  return (
    <div className="card self-start">
      <div className="border-b border-line p-5">
        <h2 className="flex items-center gap-2 text-base font-bold"><CalendarOff className="size-4" /> Date overrides</h2>
        <p className="text-xs text-muted">Block a holiday or set special hours for one day.</p>
      </div>
      <div className="space-y-3 border-b border-line p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="ov-date" className="label">Date</label>
            <input id="ov-date" type="date" min={today} className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ov-kind" className="label">Type</label>
            <select id="ov-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as DateOverride["kind"])}>
              <option value="unavailable">Unavailable all day</option>
              <option value="custom">Custom hours</option>
            </select>
          </div>
        </div>
        {exists && <p className="text-xs text-danger">There is already an override for this date.</p>}
        <button type="button" className="btn btn-secondary w-full" disabled={!date || exists} onClick={add}>
          <Plus className="size-4" /> Add override
        </button>
      </div>
      {upcoming.length === 0 ? (
        <p className="p-5 text-sm text-muted">No upcoming overrides.</p>
      ) : (
        <ul className="divide-y divide-line">
          {upcoming.map((o) => (
            <li key={o.date} className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink-strong">{format(parseISO(o.date), "EEEE, d MMMM yyyy")}</p>
                  <p className="text-xs text-muted">
                    {o.kind === "unavailable" ? "Unavailable all day" : o.ranges.map((r) => `${formatTimeLabel(r.start)} – ${formatTimeLabel(r.end)}`).join(", ") || "No hours set"}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost p-2 text-muted hover:text-danger"
                  aria-label={`Remove override for ${o.date}`}
                  onClick={() => update((a) => ({ ...a, overrides: a.overrides.filter((x) => x.date !== o.date) }))}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="flex gap-2">
                {(["unavailable", "custom"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() =>
                      update((a) => {
                        const x = a.overrides.find((y) => y.date === o.date)!;
                        x.kind = k;
                        if (k === "custom" && x.ranges.length === 0) x.ranges = [{ start: "10:00", end: "14:00" }];
                        return a;
                      })
                    }
                    className={cn("rounded-lg border px-2.5 py-1 text-xs font-semibold", o.kind === k ? "border-accent bg-accent-soft text-ink-strong" : "border-line text-muted")}
                  >
                    {k === "unavailable" ? "Unavailable" : "Custom hours"}
                  </button>
                ))}
              </div>
              {o.kind === "custom" && (
                <TimeRangesEditor
                  idPrefix={`ov-${o.date}`}
                  ranges={o.ranges}
                  onChange={(ranges) =>
                    update((a) => {
                      a.overrides.find((y) => y.date === o.date)!.ranges = ranges;
                      return a;
                    })
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
