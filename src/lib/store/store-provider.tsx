"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  AppData,
  Availability,
  Booking,
  Branding,
  EventType,
  EventTypeInput,
  GoogleCalendarIntegration,
} from "@/types";
import { X } from "lucide-react";
import { dataSource } from "@/lib/data";
import { LoadingScreen } from "@/components/ui/loading-screen";

/**
 * Actions never throw: a failed request shows its message in the error banner
 * and the action resolves to null (or false), leaving local data unchanged.
 */
interface StoreValue {
  data: AppData;
  createEventType(input: EventTypeInput): Promise<EventType | null>;
  updateEventType(id: string, patch: Partial<EventTypeInput>): Promise<EventType | null>;
  deleteEventType(id: string): Promise<boolean>;
  cancelBooking(id: string, reason?: string): Promise<Booking | null>;
  rescheduleBooking(id: string, newStartTime: string): Promise<Booking | null>;
  saveAvailability(availability: Availability): Promise<boolean>;
  saveIntegration(integration: GoogleCalendarIntegration): Promise<boolean>;
  syncIntegration(): Promise<boolean>;
  saveBranding(branding: Branding): Promise<boolean>;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Loads the host's data once and exposes typed actions to the dashboard. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      dataSource.loadDashboard().then(
        (d) => !cancelled && setData(d),
        (e: Error) => !cancelled && setLoadError(e.message),
      );
    void load();
    // Pick up bookings made on the public page while the dashboard was in the background.
    const onFocus = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  /** Runs a request; on failure shows its message and returns the fallback. */
  const attempt = useCallback(async <T, F>(fn: () => Promise<T>, fallback: F): Promise<T | F> => {
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return fallback;
    }
  }, []);

  const patch = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => (prev ? fn(prev) : prev));
  }, []);

  const replaceBooking = useCallback(
    (b: Booking) => patch((d) => ({ ...d, bookings: d.bookings.map((x) => (x.id === b.id ? b : x)) })),
    [patch],
  );

  const value = useMemo<StoreValue | null>(() => {
    if (!data) return null;
    return {
      data,
      createEventType: (input) =>
        attempt(async () => {
          const et = await dataSource.createEventType(input);
          patch((d) => ({ ...d, eventTypes: [...d.eventTypes, et] }));
          return et;
        }, null),
      updateEventType: (id, changes) =>
        attempt(async () => {
          const et = await dataSource.updateEventType(id, changes);
          patch((d) => ({ ...d, eventTypes: d.eventTypes.map((x) => (x.id === id ? et : x)) }));
          return et;
        }, null),
      deleteEventType: (id) =>
        attempt(async () => {
          await dataSource.deleteEventType(id);
          patch((d) => ({ ...d, eventTypes: d.eventTypes.filter((x) => x.id !== id) }));
          return true;
        }, false),
      cancelBooking: (id, reason) =>
        attempt(async () => {
          const b = await dataSource.cancelBooking(id, reason);
          replaceBooking(b);
          return b;
        }, null),
      rescheduleBooking: (id, start) =>
        attempt(async () => {
          const b = await dataSource.rescheduleBooking(id, start);
          replaceBooking(b);
          return b;
        }, null),
      saveAvailability: (availability) =>
        attempt(async () => {
          const a = await dataSource.saveAvailability(availability);
          patch((d) => ({ ...d, availability: a, profile: { ...d.profile, timezone: a.timezone } }));
          return true;
        }, false),
      saveIntegration: (integration) =>
        attempt(async () => {
          const i = await dataSource.saveIntegration(integration);
          patch((d) => ({ ...d, integration: i }));
          return true;
        }, false),
      syncIntegration: () =>
        attempt(async () => {
          const i = await dataSource.syncIntegration();
          patch((d) => ({ ...d, integration: i }));
          return true;
        }, false),
      saveBranding: (branding) =>
        attempt(async () => {
          const b = await dataSource.saveBranding(branding);
          patch((d) => ({ ...d, branding: b }));
          return true;
        }, false),
    };
  }, [data, patch, replaceBooking, attempt]);

  if (loadError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="font-semibold text-ink-strong">Could not load your dashboard</p>
        <p className="text-sm text-muted">{loadError}</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }
  if (!value) return <LoadingScreen />;
  return (
    <StoreContext.Provider value={value}>
      {children}
      {error && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-lg items-start gap-3 rounded-xl border border-[#ecc8bf] bg-danger-soft px-4 py-3 text-sm text-danger shadow-lg">
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="text-danger/70 hover:text-danger">
            <X className="size-4" />
          </button>
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
