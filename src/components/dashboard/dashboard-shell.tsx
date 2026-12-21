"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogOut, Menu, RotateCcw, X } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { useStore } from "@/lib/store/store-provider";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-items";
import { SummaryBar } from "./summary-bar";

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Dashboard">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-accent bg-accent-soft text-ink-strong"
                : "border-transparent text-ink hover:bg-cream-deep",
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

function SidebarFooter() {
  const { data, resetDemo } = useStore();
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex items-center gap-3">
        <Avatar name={data.profile.name} src={data.branding.avatarUrl} color={data.branding.accentColor} className="size-9 text-xs" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-strong">{data.profile.name}</p>
          <p className="truncate text-xs text-muted">{data.profile.email}</p>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-ghost flex-1 px-2 py-1.5 text-xs"
          onClick={() => {
            if (confirm("Reset all demo data to the original mock data?")) void resetDemo();
          }}
        >
          <RotateCcw className="size-3.5" /> Reset demo
        </button>
        <Link href="/" className="btn btn-ghost flex-1 px-2 py-1.5 text-xs">
          <LogOut className="size-3.5" /> Sign out
        </Link>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-1">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-line bg-card px-4 py-5 lg:flex">
        <Logo href="/dashboard" className="px-2" />
        <div className="flex-1 overflow-y-auto">
          <SidebarNav />
        </div>
        <SidebarFooter />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink-strong/30" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col gap-6 border-r border-line bg-card px-4 py-5">
            <div className="flex items-center justify-between">
              <Logo href="/dashboard" className="px-2" />
              <button type="button" className="btn btn-ghost p-2" aria-label="Close menu" onClick={() => setOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <SidebarNav onNavigate={() => setOpen(false)} />
            </div>
            <SidebarFooter />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-card px-4 lg:hidden">
          <Logo href="/dashboard" />
          <button type="button" className="btn btn-ghost p-2" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu className="size-5" />
          </button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <SummaryBar />
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
