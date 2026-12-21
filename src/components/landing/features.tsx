import { CalendarSync, Infinity as InfinityIcon, Palette, Puzzle, UserRound } from "lucide-react";

const FEATURES = [
  {
    icon: InfinityIcon,
    title: "Unlimited event types",
    body: "Create as many meeting types as you need: quick intros, paid consults, workshops. Each gets its own link, duration, buffers and location.",
  },
  {
    icon: UserRound,
    title: "One-on-one scheduling",
    body: "Invitees see only the times you are truly free, converted to their own timezone, and book in three clicks without creating an account.",
  },
  {
    icon: Palette,
    title: "Custom branding",
    body: "Add your photo, a short bio, your accent color and your own intake questions so every booking page feels like part of your business.",
  },
  {
    icon: CalendarSync,
    title: "Google Calendar sync",
    body: "Busy events block your slots automatically, new bookings land on your calendar and every meeting gets a Google Meet link.",
  },
  {
    icon: Puzzle,
    title: "Browser extension",
    body: "Copy any booking link from the Chrome toolbar while you write an email or a DM. No tab switching, no hunting for URLs.",
  },
];

export function Features() {
  return (
    <section id="features" className="border-t border-line bg-card">
      <div className="mx-auto w-full max-w-6xl px-5 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-accent-hover">Everything you need, nothing you don&apos;t</p>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Five features that end the back-and-forth</h2>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="card p-6">
              <span className="inline-flex size-10 items-center justify-center rounded-lg border border-line bg-accent-soft text-ink-strong">
                <Icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="prose-justify mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
