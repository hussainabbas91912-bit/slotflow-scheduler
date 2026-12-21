import type { Metadata } from "next";
import { ClientBoundary } from "@/components/client-boundary";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { LoadingScreen } from "@/components/ui/loading-screen";

/**
 * Phase 1: the dashboard reads mock data from localStorage, so it renders only in
 * the browser and navigations into it are allowed to block. Phase 2 can load data
 * on the server and remove this.
 */
export const instant = false;

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · SlotFlow" } };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientBoundary fallback={<LoadingScreen label="Loading your dashboard…" />}>
      <DashboardShell>{children}</DashboardShell>
    </ClientBoundary>
  );
}
