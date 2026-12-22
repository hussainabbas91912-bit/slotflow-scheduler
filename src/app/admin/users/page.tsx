import type { Metadata } from "next";
import { UsersTable } from "@/components/admin/users-table";

export const instant = false;
export const metadata: Metadata = { title: "Users" };

export default function AdminUsersPage() {
  return <UsersTable />;
}
