"use client";

import { useState } from "react";
import type { EventType } from "@/types";
import { Modal } from "@/components/ui/modal";
import { CopyButton } from "@/components/dashboard/copy-button";
import { bookingUrl, cn } from "@/lib/utils";

type Kind = "inline" | "badge" | "link" | "iframe";

const KINDS: { id: Kind; label: string; help: string }[] = [
  { id: "inline", label: "Inline", help: "Shows the booking page inside a section of your website. It grows to fit, with no inner scrollbar." },
  { id: "badge", label: "Popup button", help: "A floating button in the bottom-right corner opens the booking page in a popup." },
  { id: "link", label: "Popup link", help: "Any link or button you mark opens the booking page in a popup. Works well on mobile." },
  { id: "iframe", label: "Plain iframe", help: "For site builders that only accept an iframe. It has a fixed height, so it may scroll." },
];

function snippet(kind: Kind, url: string, origin: string, title: string, color: string): string {
  const script = `<script src="${origin}/embed.js" async></script>`;
  switch (kind) {
    case "inline":
      return `<!-- SlotFlow inline widget -->\n<div class="slotflow-inline-widget" data-url="${url}" style="min-width:320px"></div>\n${script}`;
    case "badge":
      return `<!-- SlotFlow popup button -->\n${script}\n<script>\n  window.addEventListener("load", function () {\n    SlotFlow.initBadgeWidget({\n      url: "${url}",\n      text: "Book ${title.replace(/"/g, "")}",\n      color: "${color}"\n    });\n  });\n</script>`;
    case "link":
      return `<!-- SlotFlow popup link -->\n<a href="${url}" data-slotflow-popup>Book ${title.replace(/</g, "&lt;")}</a>\n${script}`;
    case "iframe":
      return `<iframe src="${url}?embed=1" title="Book ${title.replace(/"/g, "")}" width="100%" height="760" style="border:0;max-width:100%" loading="lazy"></iframe>`;
  }
}

/** Copy-ready embed code for one event type (inline, popup button, popup link, iframe). */
export function EmbedCodeModal({
  eventType,
  username,
  accentColor,
  onClose,
}: {
  eventType: EventType | null;
  username: string;
  accentColor: string;
  onClose(): void;
}) {
  const [kind, setKind] = useState<Kind>("inline");
  if (!eventType) return null;

  const origin = window.location.origin;
  const url = bookingUrl(username, eventType.slug, origin);
  const code = snippet(kind, url, origin, eventType.title, accentColor || "#FF922B");
  const current = KINDS.find((k) => k.id === kind)!;

  return (
    <Modal open onClose={onClose} title={`Add “${eventType.title}” to your website`}>
      <div role="tablist" aria-label="Embed type" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            onClick={() => setKind(k.id)}
            className={cn(
              "rounded-lg border px-2 py-2 text-xs font-semibold",
              kind === k.id ? "border-accent bg-accent-soft text-ink-strong" : "border-line text-muted hover:border-line-strong",
            )}
          >
            {k.label}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">{current.help}</p>
      <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-line bg-cream p-3 text-xs leading-relaxed whitespace-pre-wrap break-all text-ink-strong">
        <code>{code}</code>
      </pre>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Paste it into your site&apos;s HTML where the widget should appear.
          {!eventType.active && " This event type is off, so the widget shows “not available” until you turn it on."}
        </p>
        <CopyButton text={code} label="Copy code" />
      </div>
      <details className="mt-5 border-t border-line pt-4 text-xs text-muted">
        <summary className="cursor-pointer font-semibold text-ink">Track bookings on your site</summary>
        <p className="mt-2">The script fires these events on <code>window</code>. They include the booking time but no personal details:</p>
        <pre className="mt-2 overflow-auto rounded-lg border border-line bg-cream p-2 whitespace-pre-wrap">
          <code>{`window.addEventListener("slotflow:event_scheduled", function (e) {\n  console.log("Booked", e.detail.booking.startTime);\n});`}</code>
        </pre>
      </details>
    </Modal>
  );
}
