"use client";

import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { CheckCircle2, Loader2, RefreshCw, Unplug } from "lucide-react";
import type { GoogleCalendarIntegration } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { Toggle } from "@/components/ui/toggle";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

function GoogleCalendarIcon({ className = "size-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect x="6" y="6" width="36" height="36" rx="4" fill="#fff" stroke="#4285F4" strokeWidth="3" />
      <rect x="6" y="6" width="36" height="9" rx="3" fill="#4285F4" />
      <rect x="33" y="33" width="9" height="9" fill="#FBBC04" />
      <rect x="6" y="33" width="9" height="9" fill="#34A853" />
      <rect x="33" y="6" width="9" height="9" fill="#EA4335" />
      <text x="24" y="35" textAnchor="middle" fontSize="15" fontWeight="700" fill="#4285F4" fontFamily="Arial, sans-serif">31</text>
    </svg>
  );
}

export function IntegrationsView() {
  const { data, saveIntegration } = useStore();
  const g = data.integration;
  const [busy, setBusy] = useState<"connect" | "sync" | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const set = (patch: Partial<GoogleCalendarIntegration>) => saveIntegration({ ...g, ...patch });

  async function connect() {
    // TODO(phase-2): redirect to Google OAuth consent (calendar.events + calendar.readonly scopes).
    setBusy("connect");
    await new Promise((r) => setTimeout(r, 900));
    await set({
      connected: true,
      accountEmail: `${data.profile.username}.calendar@gmail.com`,
      syncEnabled: true,
      conflictCheck: true,
      autoCreateMeet: true,
      lastSyncedAt: new Date().toISOString(),
    });
    setBusy(null);
  }

  async function syncNow() {
    setBusy("sync");
    await new Promise((r) => setTimeout(r, 700));
    await set({ lastSyncedAt: new Date().toISOString() });
    setBusy(null);
  }

  const settings: { key: "syncEnabled" | "conflictCheck" | "autoCreateMeet"; title: string; body: string }[] = [
    { key: "syncEnabled", title: "Sync bookings to Google Calendar", body: "New, rescheduled and cancelled meetings are mirrored to your calendar." },
    { key: "conflictCheck", title: "Check for conflicts", body: "Hide booking slots that clash with busy events on your Google Calendar (demo: a 9:00–9:30 weekday stand-up)." },
    { key: "autoCreateMeet", title: "Auto-create Google Meet links", body: "Every Google Meet event type gets a unique Meet link when it is booked." },
  ];

  return (
    <section className="space-y-6">
      <PageHeader title="Integrations" description="Connect the tools you already use. More integrations arrive after launch." />

      <div className="card max-w-3xl">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <GoogleCalendarIcon />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">Google Calendar</h2>
              <span
                className={cn(
                  "badge",
                  g.connected ? "border-[#bfe0ca] bg-success-soft text-success" : "text-muted",
                )}
              >
                <span className={cn("size-1.5 rounded-full", g.connected ? "bg-success" : "bg-line-strong")} />
                {g.connected ? "Connected" : "Not connected"}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {g.connected
                ? <>Signed in as <strong className="text-ink">{g.accountEmail}</strong>{g.lastSyncedAt && <> · last synced {formatDistanceToNow(new Date(g.lastSyncedAt), { addSuffix: true })}</>}</>
                : "Connect your Google account to sync bookings, avoid double-booking and add Meet links."}
            </p>
          </div>
          <div className="flex gap-2">
            {g.connected ? (
              <>
                <button type="button" className="btn btn-secondary" onClick={syncNow} disabled={busy !== null}>
                  <RefreshCw className={cn("size-4", busy === "sync" && "animate-spin")} /> Sync now
                </button>
                <button type="button" className="btn btn-danger" onClick={() => setConfirmDisconnect(true)}>
                  <Unplug className="size-4" /> Disconnect
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={connect} disabled={busy !== null}>
                {busy === "connect" ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                Connect Google Calendar
              </button>
            )}
          </div>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {settings.map(({ key, title, body }) => (
            <li key={key} className={cn("flex items-center justify-between gap-6 px-6 py-4", !g.connected && "opacity-60")}>
              <div>
                <p className="text-sm font-semibold text-ink-strong">{title}</p>
                <p className="text-xs text-muted">{body}</p>
              </div>
              <Toggle label={title} srOnlyLabel checked={g.connected && g[key]} disabled={!g.connected} onChange={(v) => void set({ [key]: v })} />
            </li>
          ))}
        </ul>
      </div>

      <div className="grid max-w-3xl gap-3 sm:grid-cols-3">
        {["Outlook Calendar", "Zoom", "Stripe payments"].map((name) => (
          <div key={name} className="card flex items-center justify-between px-4 py-3">
            <span className="text-sm font-semibold text-ink">{name}</span>
            <span className="badge">Soon</span>
          </div>
        ))}
      </div>

      <Modal
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        title="Disconnect Google Calendar?"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDisconnect(false)}>Stay connected</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await set({ connected: false, accountEmail: null, lastSyncedAt: null });
                setConfirmDisconnect(false);
              }}
            >
              Disconnect
            </button>
          </>
        }
      >
        <p className="text-sm text-ink">
          SlotFlow will stop checking your calendar for conflicts and new bookings won&apos;t be added to Google Calendar. Existing events stay where they are.
        </p>
      </Modal>
    </section>
  );
}
