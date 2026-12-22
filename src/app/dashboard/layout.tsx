import type { Metadata } from "next";
import { ClientBoundary } from "@/components/client-boundary";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { LoadingScreen } from "@/components/ui/loading-screen";

/**
 * The dashboard renders in the browser and loads the signed-in user's data
 * from the API, so navigations into it are allowed to block.
 * Access is enforced by src/proxy.ts and by every API route.
 */
export const instant = false;

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s · SlotFlow" } };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientBoundary fallback={<LoadingScreen label="Loading your dashboard…" />}>
      <AuthSessionProvider>
        <DashboardShell>{children}</DashboardShell>
      </AuthSessionProvider>
    </ClientBoundary>
  );
}
