import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { BrowserOnly } from "@/components/browser-only";
import { LoadingScreen } from "@/components/ui/loading-screen";

export const metadata: Metadata = { title: "Verify your email" };

/** Email/password sign-ups enter the 6-digit code here before using the dashboard. */
export default function VerifyEmailPage() {
  return (
    <AuthSessionProvider>
      {/* The countdown reads the clock, so render in the browser only. */}
      <Suspense fallback={<LoadingScreen label="Loading…" />}>
        <BrowserOnly>
          <VerifyEmailForm />
        </BrowserOnly>
      </Suspense>
    </AuthSessionProvider>
  );
}
