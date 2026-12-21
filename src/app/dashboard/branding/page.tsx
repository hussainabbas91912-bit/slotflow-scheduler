import type { Metadata } from "next";
import { BrandingView } from "@/components/branding/branding-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Booking Page Customization" };

export default function BrandingPage() {
  return <BrandingView />;
}
