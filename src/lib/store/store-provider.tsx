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
import { dataSource } from "@/lib/data";
import { STORAGE_KEY } from "@/lib/data/local-storage-source";
import { LoadingScreen } from "@/components/ui/loading-screen";

interface StoreValue {
  data: AppData;
  createEventType(input: EventTypeInput): Promise<EventType>;
  updateEventType(id: string, patch: Partial<EventTypeInput>): Promise<EventType>;
  deleteEventType(id: string): Promise<void>;
  cancelBooking(id: string, reason?: string): Promise<Booking>;
  rescheduleBooking(id: string, newStartTime: string): Promise<Booking>;
  saveAvailability(availability: Availability): Promise<void>;
  saveIntegration(integration: GoogleCalendarIntegration): Promise<void>;
  saveBranding(branding: Branding): Promise<void>;
  resetDemo(): Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Loads the host's data once and exposes typed actions to the dashboard. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);

  useEffect(() => {
    let cancelled = false;
    dataSource.loadDashboard().then((d) => {
      if (!cancelled) setData(d);
    });
    // Keep tabs in sync (e.g. a booking made on the public page in another tab).
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) dataSource.loadDashboard().then(setData);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onStorage);
    };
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
      async createEventType(input) {
        const et = await dataSource.createEventType(input);
        patch((d) => ({ ...d, eventTypes: [...d.eventTypes, et] }));
        return et;
      },
      async updateEventType(id, changes) {
        const et = await dataSource.updateEventType(id, changes);
        patch((d) => ({ ...d, eventTypes: d.eventTypes.map((x) => (x.id === id ? et : x)) }));
        return et;
      },
      async deleteEventType(id) {
        await dataSource.deleteEventType(id);
        patch((d) => ({ ...d, eventTypes: d.eventTypes.filter((x) => x.id !== id) }));
      },
      async cancelBooking(id, reason) {
        const b = await dataSource.cancelBooking(id, reason);
        replaceBooking(b);
        return b;
      },
      async rescheduleBooking(id, start) {
        const b = await dataSource.rescheduleBooking(id, start);
        replaceBooking(b);
        return b;
      },
      async saveAvailability(availability) {
        const a = await dataSource.saveAvailability(availability);
        patch((d) => ({ ...d, availability: a }));
      },
      async saveIntegration(integration) {
        const i = await dataSource.saveIntegration(integration);
        patch((d) => ({ ...d, integration: i }));
      },
      async saveBranding(branding) {
        const b = await dataSource.saveBranding(branding);
        patch((d) => ({ ...d, branding: b }));
      },
      async resetDemo() {
        setData(await dataSource.resetDemo());
      },
    };
  }, [data, patch, replaceBooking]);

  if (!value) return <LoadingScreen />;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
