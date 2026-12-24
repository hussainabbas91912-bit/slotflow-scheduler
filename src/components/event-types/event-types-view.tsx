"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarPlus, Clock, Code2, ExternalLink, Pencil, Plus, Timer, Trash2 } from "lucide-react";
import type { EventType } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { CopyButton } from "@/components/dashboard/copy-button";
import { Toggle } from "@/components/ui/toggle";
import { Modal } from "@/components/ui/modal";
import { bookingUrl, cn, formatDuration } from "@/lib/utils";
import { EventTypeForm } from "./event-type-form";
import { LocationIcon, locationLabel } from "./location";
import { EmbedCodeModal } from "./embed-code-modal";

export function EventTypesView() {
  const { data, createEventType, updateEventType, deleteEventType } = useStore();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventType | null>(null);
  const [deleting, setDeleting] = useState<EventType | null>(null);
  const [embedding, setEmbedding] = useState<EventType | null>(null);
  const username = data.profile.username;

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(et: EventType) {
    setEditing(et);
    setFormOpen(true);
  }

  const takenSlugs = data.eventTypes.filter((e) => e.id !== editing?.id).map((e) => e.slug);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Event Types"
        description="Create as many meeting types as you like. Each one gets its own booking link."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus className="size-4" /> Create Event Type
          </button>
        }
      />

      {data.eventTypes.length === 0 ? (
        <div className="card flex flex-col items-start gap-3 p-8">
          <CalendarPlus className="size-8 text-accent" aria-hidden />
          <h2 className="text-lg font-bold">No event types yet</h2>
          <p className="text-sm text-muted">Create your first event type to get a shareable booking link.</p>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus className="size-4" /> Create Event Type
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.eventTypes.map((et) => {
            const url = bookingUrl(username, et.slug);
            return (
              <li key={et.id} className={cn("card flex flex-col overflow-hidden", !et.active && "bg-cream")}>
                <div className={cn("h-1.5", et.active ? "bg-accent" : "bg-line-strong")} aria-hidden />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className={cn("text-lg leading-snug font-bold", !et.active && "text-muted")}>{et.title}</h2>
                    <Toggle
                      size="sm"
                      label={et.active ? `Deactivate ${et.title}` : `Activate ${et.title}`}
                      srOnlyLabel
                      checked={et.active}
                      onChange={(active) => void updateEventType(et.id, { active })}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="badge"><Clock className="size-3.5" /> {formatDuration(et.durationMinutes)}</span>
                    <span className="badge"><LocationIcon kind={et.locationKind} /> {locationLabel(et.locationKind, et.locationDetails)}</span>
                    {(et.bufferBeforeMinutes > 0 || et.bufferAfterMinutes > 0) && (
                      <span className="badge"><Timer className="size-3.5" /> {et.bufferBeforeMinutes}/{et.bufferAfterMinutes} min buffer</span>
                    )}
                  </div>
                  {et.description && <p className="prose-justify mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{et.description}</p>}
                  <Link
                    href={`/${username}/${et.slug}`}
                    target="_blank"
                    className="mt-3 inline-flex items-center gap-1 truncate text-xs font-medium text-muted hover:text-ink"
                  >
                    /{username}/{et.slug} <ExternalLink className="size-3" />
                  </Link>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-4 mt-5">
                    <CopyButton text={url} />
                    <div className="flex gap-1">
                      <button type="button" className="btn btn-ghost p-2" aria-label={`Embed ${et.title} on a website`} title="Add to website" onClick={() => setEmbedding(et)}>
                        <Code2 className="size-4" />
                      </button>
                      <button type="button" className="btn btn-ghost p-2" aria-label={`Edit ${et.title}`} onClick={() => openEdit(et)}>
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" className="btn btn-ghost p-2 text-danger" aria-label={`Delete ${et.title}`} onClick={() => setDeleting(et)}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <EmbedCodeModal
        eventType={embedding}
        username={username}
        accentColor={data.branding.accentColor}
        onClose={() => setEmbedding(null)}
      />

      <EventTypeForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        username={username}
        takenSlugs={takenSlugs}
        onSubmit={async (input) => {
          const saved = editing ? await updateEventType(editing.id, input) : await createEventType(input);
          return saved !== null;
        }}
      />

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete event type?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setDeleting(null)}>Keep it</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                if (deleting && (await deleteEventType(deleting.id))) setDeleting(null);
              }}
            >
              <Trash2 className="size-4" /> Delete
            </button>
          </>
        }
      >
        <p className="text-sm text-ink">
          <strong>{deleting?.title}</strong> and its booking link will stop working. Meetings already booked stay on your calendar.
        </p>
      </Modal>
    </section>
  );
}
