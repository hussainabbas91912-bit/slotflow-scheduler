"use client";

import { use, type ReactNode } from "react";
import { browser } from "react-dom";

/**
 * Renders children only in the browser. Phase 1 data lives in localStorage and
 * the scheduling UI depends on "now" and the visitor's timezone, so it cannot
 * be prerendered. Must sit inside a <Suspense> boundary.
 */
export function BrowserOnly({ children }: { children: ReactNode }) {
  use(browser("SlotFlow reads mock data from localStorage."));
  return <>{children}</>;
}
