"use client";

import { useState, type FormEvent } from "react";
import type { EventType, EventTypeInput, LocationKind } from "@/types";
import { SlideOver } from "@/components/ui/slide-over";
import { Toggle } from "@/components/ui/toggle";
import { slugify } from "@/lib/utils";

const DURATIONS = [15, 30, 45, 60, 90];
const BUFFERS = [0, 5, 10, 15, 30];

const EMPTY: EventTypeInput = {
  title: "",
  slug: "",
  durationMinutes: 30,
  description: "",
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 10,
  locationKind: "google_meet",
  locationDetails: "",
  active: true,
};

interface Props {
  open: boolean;
  onClose(): void;
  /** When set, the form edits this event type. */
  editing: EventType | null;
  username: string;
  takenSlugs: string[];
  /** Resolves true when saved; on false the form stays open (the error banner explains why). */
  onSubmit(input: EventTypeInput): Promise<boolean>;
}

export function EventTypeForm(props: Props) {
  // Remount the inner form per target so its state starts fresh.
  if (!props.open) return null;
  return <EventTypeFormInner key={props.editing?.id ?? "new"} {...props} />;
}

function EventTypeFormInner({ open, onClose, editing, username, takenSlugs, onSubmit }: Props) {
  const [form, setForm] = useState<EventTypeInput>(() => (editing ? { ...editing } : EMPTY));
  const [slugTouched, setSlugTouched] = useState(Boolean(editing));
  const [errors, setErrors] = useState<Partial<Record<keyof EventTypeInput, string>>>({});
  const [saving, setSaving] = useState(false);
  const customDuration = !DURATIONS.includes(form.durationMinutes);

  function set<K extends keyof EventTypeInput>(key: K, value: EventTypeInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const slug = slugify(form.slug);
    if (!form.title.trim()) next.title = "Give your event a name.";
    if (!slug) next.slug = "Add a URL slug.";
    else if (takenSlugs.includes(slug)) next.slug = "You already use this slug for another event type.";
    if (!form.durationMinutes || form.durationMinutes < 5 || form.durationMinutes > 480) next.durationMinutes = "Duration must be between 5 and 480 minutes.";
    if (form.locationKind !== "google_meet" && !form.locationDetails.trim())
      next.locationDetails = form.locationKind === "phone" ? "Add the phone number to call." : "Add an address.";
    if (form.locationKind === "google_meet" && form.locationDetails.trim() && !/^https:\/\/\S+\.\S+$/.test(form.locationDetails.trim()))
      next.locationDetails = "Use a full https:// link, or leave it empty.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const ok = await onSubmit({ ...form, title: form.title.trim(), slug, description: form.description.trim() });
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={editing ? "Edit event type" : "Create Event Type"}
      description="Invitees see these details on your booking page."
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="event-type-form" className="btn btn-primary" disabled={saving}>
            {editing ? "Save changes" : "Create event type"}
          </button>
        </>
      }
    >
      <form id="event-type-form" onSubmit={handleSubmit} className="space-y-5 text-left" noValidate>
        <div>
          <label htmlFor="et-title" className="label">Title</label>
          <input
            id="et-title"
            className="input"
            value={form.title}
            placeholder="e.g. 30-min Discovery Call"
            autoFocus
            onChange={(e) => {
              const title = e.target.value;
              setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }));
            }}
          />
          {errors.title && <p className="mt-1 text-xs text-danger">{errors.title}</p>}
        </div>

        <div>
          <label htmlFor="et-slug" className="label">URL slug</label>
          <div className="flex items-stretch overflow-hidden rounded-[10px] border border-line-strong focus-within:border-accent">
            <span className="flex items-center border-r border-line bg-cream px-3 text-xs text-muted">/{username}/</span>
            <input
              id="et-slug"
              className="w-full bg-card px-3 py-2.5 text-sm text-ink-strong outline-none"
              value={form.slug}
              placeholder="discovery-call"
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
              }}
            />
          </div>
          {errors.slug && <p className="mt-1 text-xs text-danger">{errors.slug}</p>}
        </div>

        <fieldset>
          <legend className="label">Duration</legend>
          <div className="flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => set("durationMinutes", d)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold ${form.durationMinutes === d ? "border-accent bg-accent-soft text-ink-strong" : "border-line-strong text-ink hover:bg-cream"}`}
              >
                {d} min
              </button>
            ))}
            <label className={`flex items-center gap-2 rounded-lg border px-3 text-sm ${customDuration ? "border-accent bg-accent-soft" : "border-line-strong"}`}>
              <span className="text-muted">Custom</span>
              <input
                type="number"
                min={5}
                max={480}
                aria-label="Custom duration in minutes"
                className="w-16 bg-transparent py-2 font-semibold text-ink-strong outline-none"
                value={customDuration ? form.durationMinutes || "" : ""}
                placeholder="min"
                onChange={(e) => set("durationMinutes", Number(e.target.value))}
              />
            </label>
          </div>
          {errors.durationMinutes && <p className="mt-1 text-xs text-danger">{errors.durationMinutes}</p>}
        </fieldset>

        <div>
          <label htmlFor="et-desc" className="label">Description</label>
          <textarea
            id="et-desc"
            rows={4}
            className="input resize-y"
            value={form.description}
            placeholder="What should invitees know before booking?"
            onChange={(e) => set("description", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="et-buf-before" className="label">Buffer before</label>
            <select id="et-buf-before" className="input" value={form.bufferBeforeMinutes} onChange={(e) => set("bufferBeforeMinutes", Number(e.target.value))}>
              {BUFFERS.map((b) => <option key={b} value={b}>{b === 0 ? "No buffer" : `${b} min`}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="et-buf-after" className="label">Buffer after</label>
            <select id="et-buf-after" className="input" value={form.bufferAfterMinutes} onChange={(e) => set("bufferAfterMinutes", Number(e.target.value))}>
              {BUFFERS.map((b) => <option key={b} value={b}>{b === 0 ? "No buffer" : `${b} min`}</option>)}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-line p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink-strong">Google Meet</p>
              <p className="text-xs text-muted">Attach a Meet link to every booking.</p>
            </div>
            <Toggle
              label="Use Google Meet"
              srOnlyLabel
              checked={form.locationKind === "google_meet"}
              onChange={(on) => {
                set("locationKind", on ? "google_meet" : "in_person");
                set("locationDetails", "");
              }}
            />
          </div>
          {form.locationKind === "google_meet" && (
            <div className="mt-4">
              <label htmlFor="et-meet-fallback" className="label">Fallback meeting link (optional)</label>
              <input
                id="et-meet-fallback"
                className="input"
                inputMode="url"
                value={form.locationDetails}
                placeholder="https://meet.google.com/abc-defg-hij"
                onChange={(e) => set("locationDetails", e.target.value)}
              />
              <p className="mt-1 text-xs text-muted">
                With Google Calendar connected, every booking gets its own Meet link. Otherwise this link is sent to invitees.
              </p>
              {errors.locationDetails && <p className="mt-1 text-xs text-danger">{errors.locationDetails}</p>}
            </div>
          )}
          {form.locationKind !== "google_meet" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-[9rem_1fr]">
              <div>
                <label htmlFor="et-loc-kind" className="label">Location</label>
                <select id="et-loc-kind" className="input" value={form.locationKind} onChange={(e) => set("locationKind", e.target.value as LocationKind)}>
                  <option value="in_person">In person</option>
                  <option value="phone">Phone call</option>
                </select>
              </div>
              <div>
                <label htmlFor="et-loc-details" className="label">{form.locationKind === "phone" ? "Phone number" : "Address"}</label>
                <input
                  id="et-loc-details"
                  className="input"
                  value={form.locationDetails}
                  placeholder={form.locationKind === "phone" ? "+92 300 1234567" : "Office 4, MM Alam Road, Lahore"}
                  onChange={(e) => set("locationDetails", e.target.value)}
                />
                {errors.locationDetails && <p className="mt-1 text-xs text-danger">{errors.locationDetails}</p>}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl border border-line p-4">
          <div>
            <p className="text-sm font-semibold text-ink-strong">Active</p>
            <p className="text-xs text-muted">Inactive event types are hidden from your booking page.</p>
          </div>
          <Toggle label="Event type active" srOnlyLabel checked={form.active} onChange={(v) => set("active", v)} />
        </div>
      </form>
    </SlideOver>
  );
}
