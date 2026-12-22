import type { Metadata } from "next";
import { ClientBoundary } from "@/components/client-boundary";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { AdminShell } from "@/components/admin/admin-shell";
import { LoadingScreen } from "@/components/ui/loading-screen";

/**
 * Admin area. src/proxy.ts only lets ADMIN sessions in, and every
 * /api/admin/* route re-checks the role in the database.
 */
export const instant = false;

export const metadata: Metadata = { title: { default: "Admin", template: "%s · SlotFlow Admin" } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientBoundary withStore={false} fallback={<LoadingScreen label="Loading admin…" />}>
      <AuthSessionProvider>
        <AdminShell>{children}</AdminShell>
      </AuthSessionProvider>
    </ClientBoundary>
  );
}
