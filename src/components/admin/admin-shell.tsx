"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOut, useSession } from "next-auth/react";
import { ArrowLeft, LayoutDashboard, LogOut, ShieldCheck, Users } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users, exact: false },
];

function AdminNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav className={className} aria-label="Admin">
      {NAV.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
              active ? "border-accent bg-accent-soft text-ink-strong" : "border-transparent text-ink hover:bg-cream-deep",
            )}
          >
            <Icon className={cn("size-4 shrink-0", active ? "text-accent-hover" : "text-muted")} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const user = session?.user;
  return (
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-line bg-card px-4 py-5 lg:flex">
        <div className="space-y-2 px-2">
          <Logo href="/admin" />
          <span className="badge border-accent bg-accent-soft font-semibold text-ink-strong">
            <ShieldCheck className="size-3.5 text-accent-hover" aria-hidden /> Admin
          </span>
        </div>
        <AdminNav className="flex flex-1 flex-col gap-1" />
        <div className="space-y-3 border-t border-line pt-4">
          <Link href="/dashboard" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-cream-deep">
            <ArrowLeft className="size-4 text-muted" aria-hidden /> My dashboard
          </Link>
          {user && (
            <div className="flex items-center gap-3 px-1">
              <Avatar name={user.name ?? user.email ?? "Admin"} src={user.image ?? undefined} className="size-9 text-xs" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-strong">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
          )}
          <button type="button" className="btn btn-secondary w-full py-2 text-sm" onClick={() => void signOut({ redirectTo: "/login" })}>
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-card px-4 lg:hidden">
          <div className="flex h-14 items-center justify-between">
            <div className="flex items-center gap-2">
              <Logo href="/admin" />
              <span className="badge border-accent bg-accent-soft py-0.5 font-semibold text-ink-strong">Admin</span>
            </div>
            <button type="button" className="btn btn-ghost p-2" aria-label="Sign out" onClick={() => void signOut({ redirectTo: "/login" })}>
              <LogOut className="size-5" />
            </button>
          </div>
          <AdminNav className="-mx-1 flex gap-1 overflow-x-auto pb-2" />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
