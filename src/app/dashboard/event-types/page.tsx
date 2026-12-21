import type { Metadata } from "next";
import { EventTypesView } from "@/components/event-types/event-types-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Event Types" };

export default function EventTypesPage() {
  return <EventTypesView />;
}
