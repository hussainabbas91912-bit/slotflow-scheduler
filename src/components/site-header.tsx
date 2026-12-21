import Link from "next/link";
import { Logo } from "@/components/ui/logo";

/** Top bar for the marketing and auth pages. */
export function SiteHeader() {
  return (
    <header className="border-b border-line bg-cream">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="flex items-center gap-1 text-sm sm:gap-2">
          <Link href="/#features" className="btn btn-ghost hidden md:inline-flex">Features</Link>
          <Link href="/#preview" className="btn btn-ghost hidden md:inline-flex">Live preview</Link>
          <Link href="/dashboard" className="btn btn-ghost">Sign In</Link>
          <Link href="/dashboard" className="btn btn-primary">Get Started</Link>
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
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/hussain/discovery-call" className="hover:text-ink">Demo booking page</Link>
          <Link href="/login" className="hover:text-ink">Log in</Link>
          <Link href="/signup" className="hover:text-ink">Create account</Link>
          <Link href="/dashboard" className="hover:text-ink">Dashboard</Link>
        </div>
      </div>
    </footer>
  );
}
