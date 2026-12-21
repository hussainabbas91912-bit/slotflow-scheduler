import type { Metadata } from "next";
import { ExtensionView } from "@/components/extension/extension-view";

// Rendered inside the dashboard's browser-only boundary (see dashboard/layout.tsx).
export const instant = false;
export const metadata: Metadata = { title: "Browser Extension" };

export default function ExtensionPage() {
  return <ExtensionView />;
}
