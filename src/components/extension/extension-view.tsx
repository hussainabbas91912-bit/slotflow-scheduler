"use client";

import { Puzzle } from "lucide-react";
import { useStore } from "@/lib/store/store-provider";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { CopyButton } from "@/components/dashboard/copy-button";
import { LogoMark } from "@/components/ui/logo";
import { bookingUrl, formatDuration } from "@/lib/utils";
import { ApiTokensCard } from "./api-tokens-card";

const STEPS = [
  <>Open <code className="rounded bg-cream-deep px-1.5 py-0.5 text-xs">chrome://extensions</code> in Chrome.</>,
  <>Turn on <strong>Developer mode</strong> (top-right switch).</>,
  <>Click <strong>Load unpacked</strong> and choose the <code className="rounded bg-cream-deep px-1.5 py-0.5 text-xs">extension</code> folder in this repository.</>,
  <>Pin SlotFlow from the puzzle-piece menu so it stays in your toolbar.</>,
  <>Generate a token below, open the popup and paste it once.</>,
];

export function ExtensionView() {
  const { data } = useStore();
  const active = data.eventTypes.filter((e) => e.active);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Browser Extension"
        description="Copy any booking link from the Chrome toolbar while you write an email, a DM or a proposal."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="flex items-center gap-2 text-base font-bold"><Puzzle className="size-4" /> Install in Chrome</h2>
          <ol className="mt-4 space-y-3 text-sm text-ink">
            {STEPS.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-ink-strong">{i + 1}</span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          <p className="prose-justify mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            The popup loads your live event types from slotflow-scheduler.vercel.app with your token and
            copies booking links in one click.
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-muted">What the popup shows</p>
          <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-xl border border-line bg-cream">
            <div className="flex items-center justify-between border-b border-line bg-card px-4 py-3">
              <span className="flex items-center gap-2 font-display font-bold text-ink-strong"><LogoMark className="size-6" /> SlotFlow</span>
              <span className="text-xs text-muted">{data.profile.name}</span>
            </div>
            <ul className="space-y-2 p-4">
              {active.map((et) => (
                <li key={et.id} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5">
                  <span className="h-9 w-2 shrink-0 rounded bg-accent" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-strong">{et.title}</span>
                    <span className="block truncate text-xs text-muted">{formatDuration(et.durationMinutes)} · /{data.profile.username}/{et.slug}</span>
                  </span>
                  <CopyButton text={bookingUrl(data.profile.username, et.slug)} label="Copy" className="rounded-full px-2.5 py-1 text-xs" />
                </li>
              ))}
            </ul>
            <div className="px-4 pb-4">
              <span className="btn btn-primary w-full">Open Dashboard</span>
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-3xl">
        <ApiTokensCard />
      </div>
    </section>
  );
}
