"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

/**
 * Renders children only in the browser. These screens load per-user data
 * from the API and depend on "now" and the visitor's timezone, so they are not
 * prerendered. Must sit inside a <Suspense> boundary.
 */
export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("SlotFlow loads signed-in and time-dependent data in the browser."));
  return <>{children}</>;
}
