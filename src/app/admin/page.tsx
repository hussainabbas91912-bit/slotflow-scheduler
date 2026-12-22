import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/admin-overview";

export const instant = false;
export const metadata: Metadata = { title: { absolute: "Overview · SlotFlow Admin" } };

export default function AdminPage() {
  return <AdminOverview />;
}
