import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/browser-only";
import { BookingView } from "@/components/booking/booking-view";
import { LoadingScreen } from "@/components/ui/loading-screen";

export const metadata: Metadata = { title: "Book a meeting" };

/**
 * Public booking page: /{username}/{eventSlug}.
 * Phase 1 reads the host's data from localStorage (same browser as the dashboard),
 * so the whole view renders in the browser. Phase 2 can fetch on the server.
 */
export default function PublicBookingPage() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<LoadingScreen label="Loading booking page…" />}>
        <BrowserOnly>
          <BookingView />
        </BrowserOnly>
      </Suspense>
    </main>
  );
}
