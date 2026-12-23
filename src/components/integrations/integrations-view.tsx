"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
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

/** Messages for ?calendar=… after the OAuth round trip. */
const CALENDAR_NOTICES: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Google Calendar is connected. New bookings will appear on your calendar." },
  denied: { ok: false, text: "Google Calendar wasn't connected because access was cancelled." },
  invalid_state: { ok: false, text: "That connection attempt expired. Please try again." },
  missing_permissions: { ok: false, text: "SlotFlow needs permission to manage calendar events. Please connect again and allow all requested access." },
  not_configured: { ok: false, text: "Google Calendar isn't set up on this server yet (missing Google OAuth client)." },
  error: { ok: false, text: "Google Calendar couldn't be connected. Please try again." },
};

export function IntegrationsView() {
  const { data, saveIntegration, syncIntegration } = useStore();
  const g = data.integration;
  const params = useSearchParams();
  const notice = CALENDAR_NOTICES[params.get("calendar") ?? ""];
  const configured = g.configured !== false;
  const [busy, setBusy] = useState<"connect" | "sync" | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const set = (patch: Partial<GoogleCalendarIntegration>) => saveIntegration({ ...g, ...patch });

  function connect() {
    // Full-page redirect to Google's consent screen (calendar.events + calendar.readonly).
    setBusy("connect");
    // An API route that redirects to Google, so it needs a real page navigation, not the router.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/api/integrations/google/connect");
  }

  async function syncNow() {
    setBusy("sync");
    await syncIntegration();
    setBusy(null);
  }

  const settings: { key: "syncEnabled" | "conflictCheck" | "autoCreateMeet"; title: string; body: string }[] = [
    { key: "syncEnabled", title: "Add bookings to Google Calendar", body: "New meetings appear on your calendar; reschedules move them and cancellations remove them." },
    { key: "conflictCheck", title: "Check for conflicts", body: "Hide booking slots that clash with busy events on your Google Calendar." },
    { key: "autoCreateMeet", title: "Auto-create Google Meet links", body: "Google Meet event types get a unique Meet link on every booking (needs the calendar sync above)." },
  ];

  return (
    <section className="space-y-6">
      <PageHeader title="Integrations" description="Connect the tools you already use. More integrations arrive after launch." />

      {notice && (
        <p
          role={notice.ok ? "status" : "alert"}
          className={cn(
            "max-w-3xl rounded-lg border px-3 py-2 text-sm",
            notice.ok ? "border-[#bfe0ca] bg-success-soft text-success" : "border-[#ecc8bf] bg-danger-soft text-danger",
          )}
        >
          {notice.text}
        </p>
      )}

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
                : configured
                  ? "Connect your Google account to add bookings to your calendar, avoid double-booking and create Meet links."
                  : "Not available yet: the server has no Google OAuth client configured (see README)."}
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
              <button type="button" className="btn btn-primary" onClick={connect} disabled={busy !== null || !configured}>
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
              <Toggle
                label={title}
                srOnlyLabel
                checked={g.connected && g[key] && (key !== "autoCreateMeet" || g.syncEnabled)}
                disabled={!g.connected || (key === "autoCreateMeet" && !g.syncEnabled)}
                onChange={(v) => void set({ [key]: v })}
              />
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
          SlotFlow will stop checking your calendar for conflicts, new bookings won&apos;t be added to Google Calendar and SlotFlow&apos;s access is revoked at Google. Existing events stay where they are.
        </p>
      </Modal>
    </section>
  );
}
