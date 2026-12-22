import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Access denied" };

export default function ForbiddenPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-5">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-start justify-center gap-3 px-5 pb-24">
        <ShieldAlert className="size-9 text-danger" aria-hidden />
        <p className="text-sm font-semibold text-muted">403 · Forbidden</p>
        <h1 className="text-3xl font-bold">You don&apos;t have access to this page</h1>
        <p className="text-sm text-muted">The admin area is only available to platform administrators.</p>
        <Link href="/dashboard" className="btn btn-primary mt-2">Back to my dashboard</Link>
      </main>
    </div>
  );
}
