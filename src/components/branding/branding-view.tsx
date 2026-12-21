"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ExternalLink, Plus, Trash2 } from "lucide-react";
import type { Branding, IntakeQuestion } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { Toggle } from "@/components/ui/toggle";
import { cn, uid } from "@/lib/utils";
import { BrandingPreview } from "./branding-preview";

const SWATCHES = ["#FF922B", "#E8590C", "#3F8F5B", "#0C8599", "#4C6EF5", "#7048E8", "#C2255C", "#57452C"];
const BIO_LIMIT = 320;

export function BrandingView() {
  const { data, saveBranding } = useStore();
  const [draft, setDraft] = useState<Branding>(data.branding);
  const [hexInput, setHexInput] = useState(data.branding.accentColor);
  const [saved, setSaved] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.branding);
  const invalidQuestion = draft.intakeQuestions.some((q) => !q.label.trim());
  const firstActive = data.eventTypes.find((e) => e.active) ?? data.eventTypes[0];

  function update(patch: Partial<Branding>) {
    setSaved(false);
    setDraft((d) => ({ ...d, ...patch }));
  }

  function setAccent(hex: string) {
    setHexInput(hex);
    if (/^#[0-9a-f]{6}$/i.test(hex)) update({ accentColor: hex.toUpperCase() });
  }

  function updateQuestion(id: string, patch: Partial<IntakeQuestion>) {
    update({ intakeQuestions: draft.intakeQuestions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });
  }

  function move(index: number, dir: -1 | 1) {
    const next = [...draft.intakeQuestions];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    update({ intakeQuestions: next });
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Booking Page Customization"
        description="Make your booking page feel like yours. Changes show in the preview instantly and go live when you save."
        actions={
          <>
            {firstActive && (
              <Link href={`/${data.profile.username}/${firstActive.slug}`} target="_blank" className="btn btn-secondary">
                <ExternalLink className="size-4" /> Open booking page
              </Link>
            )}
            {dirty && (
              <button type="button" className="btn btn-secondary" onClick={() => { setDraft(data.branding); setHexInput(data.branding.accentColor); }}>
                Discard
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={!dirty || invalidQuestion}
              onClick={async () => {
                await saveBranding(draft);
                setSaved(true);
              }}
            >
              {saved && !dirty ? <><Check className="size-4" /> Saved</> : "Save changes"}
            </button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Editor */}
        <div className="space-y-5">
          <div className="card space-y-5 p-5">
            <h2 className="text-base font-bold">Profile</h2>
            <div>
              <label htmlFor="avatar-url" className="label">Avatar image URL</label>
              <input
                id="avatar-url"
                type="url"
                className="input"
                placeholder="https://example.com/your-photo.jpg"
                value={draft.avatarUrl}
                onChange={(e) => update({ avatarUrl: e.target.value.trim() })}
              />
              <p className="mt-1 text-xs text-muted">Leave empty to show your initials. Square images look best.</p>
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="bio" className="label">Bio</label>
                <span className={cn("text-xs", draft.bio.length > BIO_LIMIT ? "text-danger" : "text-muted")}>
                  {draft.bio.length}/{BIO_LIMIT}
                </span>
              </div>
              <textarea
                id="bio"
                rows={4}
                maxLength={BIO_LIMIT}
                className="input resize-y"
                value={draft.bio}
                onChange={(e) => update({ bio: e.target.value })}
                placeholder="Tell invitees who you are and what to expect."
              />
            </div>
          </div>

          <div className="card space-y-4 p-5">
            <h2 className="text-base font-bold">Accent color</h2>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Preset colors">
              {SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={draft.accentColor.toUpperCase() === c}
                  aria-label={c}
                  onClick={() => setAccent(c)}
                  className={cn(
                    "size-9 rounded-full border-2 transition-transform",
                    draft.accentColor.toUpperCase() === c ? "scale-110 border-ink-strong" : "border-white ring-1 ring-line",
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex items-center gap-3">
              <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-line-strong" style={{ backgroundColor: draft.accentColor }}>
                <span className="sr-only">Pick a custom color</span>
                <input
                  type="color"
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                  value={draft.accentColor.toLowerCase()}
                  onChange={(e) => setAccent(e.target.value)}
                />
              </label>
              <div className="w-36">
                <label htmlFor="hex" className="sr-only">Hex color</label>
                <input
                  id="hex"
                  className="input font-mono uppercase"
                  value={hexInput}
                  maxLength={7}
                  onChange={(e) => setAccent(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`)}
                />
              </div>
              {!/^#[0-9a-f]{6}$/i.test(hexInput) && <p className="text-xs text-danger">Use a 6-digit hex like #FF922B</p>}
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Intake questions</h2>
                <p className="text-xs text-muted">Asked after name and email, in this order.</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary px-3 py-2"
                onClick={() =>
                  update({ intakeQuestions: [...draft.intakeQuestions, { id: uid("q"), label: "", type: "text", required: false }] })
                }
              >
                <Plus className="size-4" /> Add question
              </button>
            </div>
            {draft.intakeQuestions.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No custom questions. Invitees only give their name and email.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {draft.intakeQuestions.map((q, i) => (
                  <li key={q.id} className="rounded-xl border border-line p-4">
                    <div className="flex items-start gap-3">
                      <span className="mt-2.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-cream-deep text-xs font-bold text-ink">{i + 1}</span>
                      <div className="min-w-0 flex-1 space-y-3">
                        <div>
                          <label htmlFor={`q-label-${q.id}`} className="sr-only">Question {i + 1}</label>
                          <input
                            id={`q-label-${q.id}`}
                            className="input"
                            placeholder="e.g. What is your budget?"
                            value={q.label}
                            onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
                          />
                          {!q.label.trim() && <p className="mt-1 text-xs text-danger">Add the question text.</p>}
                        </div>
                        <div className="flex flex-wrap items-center gap-4">
                          <select
                            aria-label="Answer type"
                            className="input w-auto py-2"
                            value={q.type}
                            onChange={(e) => updateQuestion(q.id, { type: e.target.value as IntakeQuestion["type"] })}
                          >
                            <option value="text">Short answer</option>
                            <option value="textarea">Long answer</option>
                          </select>
                          <Toggle size="sm" label="Required" checked={q.required} onChange={(required) => updateQuestion(q.id, { required })} />
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button type="button" className="btn btn-ghost p-1.5" aria-label="Move question up" disabled={i === 0} onClick={() => move(i, -1)}>
                          <ArrowUp className="size-4" />
                        </button>
                        <button type="button" className="btn btn-ghost p-1.5" aria-label="Move question down" disabled={i === draft.intakeQuestions.length - 1} onClick={() => move(i, 1)}>
                          <ArrowDown className="size-4" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost p-1.5 text-muted hover:text-danger"
                          aria-label="Delete question"
                          onClick={() => update({ intakeQuestions: draft.intakeQuestions.filter((x) => x.id !== q.id) })}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Live preview */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-muted">Live preview</p>
            {dirty && <span className="badge border-accent bg-accent-soft">Unsaved changes</span>}
          </div>
          <BrandingPreview branding={draft} profile={data.profile} eventType={firstActive} />
        </div>
      </div>
    </section>
  );
}
