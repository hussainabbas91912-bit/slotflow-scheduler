import type { Metadata } from "next";
import { AvailabilityView } from "@/components/availability/availability-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Availability" };

export default function AvailabilityPage() {
  return <AvailabilityView />;
}
