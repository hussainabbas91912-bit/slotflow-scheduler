import { SiteFooter, SiteHeader } from "@/components/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-24">
        <span className="badge w-fit">Coming together</span>
        <h1 className="text-4xl font-bold">SlotFlow</h1>
        <p className="prose-justify text-muted">
          Typed models, a mock data layer backed by localStorage and the shared layout shell are in
          place. The landing page, dashboard and booking flow build on top of them.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
