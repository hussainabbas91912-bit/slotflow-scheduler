import { redirect } from "next/navigation";

export const instant = false;

export default function DashboardIndex() {
  redirect("/dashboard/event-types");
}
