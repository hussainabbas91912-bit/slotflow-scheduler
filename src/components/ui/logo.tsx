import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#FF922B" />
      <rect x="8" y="9" width="16" height="4" rx="2" fill="#3A2D1A" />
      <rect x="8" y="15" width="10" height="4" rx="2" fill="#3A2D1A" />
      <rect x="8" y="21" width="6" height="4" rx="2" fill="#3A2D1A" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight text-ink-strong">SlotFlow</span>
    </Link>
  );
}
