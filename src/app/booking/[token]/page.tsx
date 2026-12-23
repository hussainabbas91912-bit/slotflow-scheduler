import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowserOnly } from "@/components/browser-only";
import { ManageBookingView } from "@/components/booking/manage-booking-view";
import { LoadingScreen } from "@/components/ui/loading-screen";

export const metadata: Metadata = { title: "Your booking", robots: { index: false, follow: false } };

/** Invitee's private page (link from the confirmation email): view, reschedule or cancel. */
export default function ManageBookingPage() {
  return (
    <main className="flex flex-1 flex-col">
      <Suspense fallback={<LoadingScreen label="Loading your booking…" />}>
        <BrowserOnly>
          <ManageBookingView />
        </BrowserOnly>
      </Suspense>
    </main>
  );
}
