import type { Metadata } from "next";
import { IntegrationsView } from "@/components/integrations/integrations-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Integrations" };

export default function IntegrationsPage() {
  return <IntegrationsView />;
}
