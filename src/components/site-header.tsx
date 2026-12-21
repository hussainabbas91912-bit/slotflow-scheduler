import Link from "next/link";
import { Logo } from "@/components/ui/logo";

/** Top bar for the marketing and auth pages. */
export function SiteHeader() {
  return (
    <header className="border-b border-line bg-cream">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/#features" className="btn btn-ghost hidden sm:inline-flex">Features</Link>
          <Link href="/#preview" className="btn btn-ghost hidden sm:inline-flex">Live preview</Link>
          <Link href="/login" className="btn btn-ghost">Sign In</Link>
          <Link href="/signup" className="btn btn-primary">Get Started</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-3 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center">
        <p>© 2026 SlotFlow. Built in Lahore.</p>
        <div className="flex gap-5">
          <Link href="/dashboard" className="hover:text-ink">Dashboard</Link>
          <Link href="/hussain/discovery-call" className="hover:text-ink">Demo booking page</Link>
          <Link href="/login" className="hover:text-ink">Sign In</Link>
        </div>
      </div>
    </footer>
  );
}
