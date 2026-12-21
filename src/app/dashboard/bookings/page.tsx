import type { Metadata } from "next";
import { BookingsView } from "@/components/bookings/bookings-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Scheduled Events" };

export default function BookingsPage() {
  return <BookingsView />;
}
