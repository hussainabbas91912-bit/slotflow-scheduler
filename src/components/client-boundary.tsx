import { Suspense, type ReactNode } from "react";
import { BrowserOnly } from "./browser-only";
import { LoadingScreen } from "./ui/loading-screen";
import { StoreProvider } from "@/lib/store/store-provider";

/**
 * Wraps browser-only UI: a Suspense fallback for the static shell, then the
 * mock-data store once we are in the browser.
 */
export function ClientBoundary({
  children,
  withStore = true,
  fallback,
}: {
  children: ReactNode;
  withStore?: boolean;
  fallback?: ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? <LoadingScreen />}>
      <BrowserOnly>{withStore ? <StoreProvider>{children}</StoreProvider> : children}</BrowserOnly>
    </Suspense>
  );
}
