import { ShieldCheck } from "lucide-react";
import type { Role, Status } from "./admin-api";

export function RoleBadge({ role }: { role: Role }) {
  return role === "ADMIN" ? (
    <span className="badge border-accent bg-accent-soft font-semibold text-ink-strong">
      <ShieldCheck className="size-3.5 text-accent-hover" aria-hidden /> Admin
    </span>
  ) : (
    <span className="badge">User</span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return status === "ACTIVE" ? (
    <span className="badge border-[#c5e3cf] bg-success-soft text-success">
      <span className="size-1.5 rounded-full bg-success" aria-hidden /> Active
    </span>
  ) : (
    <span className="badge border-[#ecc8bf] bg-danger-soft text-danger">
      <span className="size-1.5 rounded-full bg-danger" aria-hidden /> Suspended
    </span>
  );
}
