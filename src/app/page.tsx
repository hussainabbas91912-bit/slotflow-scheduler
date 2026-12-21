import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Features } from "@/components/landing/features";
import { LivePreview, LivePreviewSkeleton } from "@/components/landing/live-preview";
import { BrowserOnly } from "@/components/browser-only";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1fr_1.15fr] lg:py-24">
          <div>
            <span className="badge">Free while in beta · No credit card</span>
            <h1 className="mt-5 text-4xl leading-tight font-bold sm:text-5xl">
              Share one link. Get meetings booked.
            </h1>
            <p className="prose-justify mt-5 max-w-xl text-lg leading-relaxed text-muted">
              SlotFlow shows people when you are free, in their own timezone, and puts the meeting on
              your Google Calendar with a Meet link attached. No more &ldquo;does Tuesday work for you?&rdquo;
              email chains.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dashboard" className="btn btn-primary px-5 py-3 text-base">
                Get Started <ArrowRight className="size-4" />
              </Link>
              <Link href="/dashboard" className="btn btn-secondary px-5 py-3 text-base">Sign In</Link>
            </div>
            <ul className="mt-8 grid gap-2 text-sm text-ink sm:grid-cols-2">
              {["Unlimited event types", "Timezone-smart slots", "Buffers between meetings", "Works on any device"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="size-4 text-accent" aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div id="preview">
            <p className="mb-3 text-sm font-semibold text-muted">Live preview: try booking a call</p>
            <Suspense fallback={<LivePreviewSkeleton />}>
              <BrowserOnly>
                <LivePreview />
              </BrowserOnly>
            </Suspense>
          </div>
        </section>

        <Features />

        <section className="mx-auto w-full max-w-6xl px-5 py-20">
          <div className="card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold">Ready to stop playing calendar ping-pong?</h2>
              <p className="prose-justify mt-2 text-muted">
                Set your hours once, share your link everywhere, and let SlotFlow handle the rest.
              </p>
            </div>
            <Link href="/dashboard" className="btn btn-primary px-5 py-3 text-base">
              Get Started <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
