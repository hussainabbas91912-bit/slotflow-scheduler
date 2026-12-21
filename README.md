# SlotFlow

SlotFlow is a friendly, flat-design alternative to Calendly. Hosts share a link, invitees pick a time in their own timezone, and the meeting lands on the host's calendar with a Google Meet link.

This repository is **Phase 1: the complete frontend**, running on realistic mock data stored in the browser. Phase 2 swaps the mock data layer for a real backend (Next.js API routes, Supabase, Prisma, Google OAuth). See the [handoff checklist](#phase-2-backend-handoff-checklist).

## Features

| Area | Route | What works today |
| --- | --- | --- |
| Landing page | `/` | The five features, an interactive booking-page preview with accent swatches, and Get Started / Sign In buttons |
| Auth screens | `/login`, `/signup` | Email + password forms with validation, "Continue with Google" button wired to a stub |
| Dashboard shell | `/dashboard` | Sidebar, mobile drawer, summary bar (event types, upcoming meetings, calendar status), reset demo data |
| Event types | `/dashboard/event-types` | Unlimited event types; create/edit slide-over (title, slug, duration, description, buffers, Google Meet or location); copy link; active toggle; delete |
| Public booking page | `/[username]/[eventSlug]` | Two columns on desktop, stacked on mobile; month calendar; timezone dropdown with `date-fns-tz` conversion; slots that respect weekly hours, overrides, buffers and existing bookings; intake form; confirmation with **Add to Calendar** (.ics download) |
| Scheduled events | `/dashboard/bookings` | Upcoming / Past / Cancelled tabs; host and invitee timezones; join link; working **Reschedule** and **Cancel** |
| Availability | `/dashboard/availability` | Mon–Sun grid with per-day toggle and multiple time ranges; date overrides (unavailable or custom hours); host timezone |
| Integrations | `/dashboard/integrations` | Google Calendar connect/disconnect, sync now, sync / conflict-check / auto-Meet toggles |
| Branding | `/dashboard/branding` | Avatar URL, bio, accent color picker, intake questions (add, edit, reorder, delete), live side-by-side preview; the public page uses these settings |
| Extension | `/dashboard/extension` and `extension/` | Manifest V3 Chrome popup listing event types with one-click copy and "Copied!" feedback, plus Open Dashboard |

Try the demo booking page at **`/hussain/discovery-call`** (also `/hussain/quick-chat` and `/hussain/strategy-session`).

## Tech stack

- [Next.js 16](https://nextjs.org) App Router with Cache Components, TypeScript, React 19
- Tailwind CSS v4 (design tokens in `src/app/globals.css`)
- `lucide-react` icons
- `date-fns` and `date-fns-tz` for calendars and timezone conversion
- DM Sans (headings) and Inter (body) via `next/font/google`

## Getting started

Requirements: Node.js 20.9 or newer and npm.

```bash
git clone https://github.com/hussainabbas91912-bit/slotflow-scheduler.git
cd slotflow-scheduler
npm install
npm run dev
```

Open <http://localhost:3000>. Everything is interactive straight away: the first visit seeds demo data into `localStorage` (key `slotflow:v1`). Use **Reset demo** in the dashboard sidebar to restore it.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build (type-checks the app) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |

### Load the Chrome extension

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Pin SlotFlow from the puzzle-piece menu.

The popup links to `http://localhost:3000`. Change `SLOTFLOW_URL` at the top of `extension/popup.js` for another host.

## Project structure

```
src/
  app/
    page.tsx                    Landing page
    (auth)/login, (auth)/signup Auth screens
    dashboard/                  Dashboard layout + one folder per section
    [username]/[eventSlug]/     Public booking page
  components/
    ui/                         Toggle, SlideOver, Modal, Avatar, Logo…
    dashboard/ event-types/ booking/ bookings/ availability/ integrations/ branding/ extension/ landing/ auth/
  lib/
    data/                       DataSource contract, localStorage implementation, mock seed data
    store/store-provider.tsx    React context exposing data + actions to the dashboard
    scheduling/                 Slot generation, timezone list, .ics builder
    auth.ts                     Auth stubs (Phase 2: real OAuth)
  types/                        All shared TypeScript types
extension/                      Manifest V3 popup (plain HTML/CSS/JS, no build step)
```

### How data flows

Components never touch `localStorage` or mock data directly. They go through one interface:

```
UI components ──► useStore() (dashboard) ──► dataSource ──► localStorageSource (Phase 1)
Booking page  ──────────────────────────────► dataSource          ▲
                                                                  └─ swap for apiSource (Phase 2)
```

- `src/lib/data/data-source.ts` defines `DataSource`: every read and write the app needs, all async.
- `src/lib/data/local-storage-source.ts` implements it over `localStorage`.
- `src/lib/data/index.ts` exports the active implementation. Phase 2 changes this one line.

### Scheduling rules (`src/lib/scheduling/slots.ts`)

A slot is offered when it:

1. falls inside the host's weekly hours, or a date override's custom hours (an "unavailable" override blocks the day);
2. fits completely in the range (start + duration ≤ range end), stepping every `min(duration, 30)` minutes;
3. keeps the new event's buffer before/after clear of other meetings, and keeps existing meetings' buffers clear of the new one;
4. is at least 60 minutes from now and at most 60 days ahead.

Host hours are stored as wall-clock times in the host's timezone; slots are computed as UTC instants and formatted in whatever timezone the invitee picks.

### Design system

Flat UI: no gradients, no heavy shadows, crisp 1px borders. Tokens live in `src/app/globals.css`:

| Token | Value | Use |
| --- | --- | --- |
| `cream` | `#FAF6F1` | Page background |
| `card` | `#FFFFFF` | Cards and panels |
| `ink` | `#57452C` | Body text |
| `ink-strong` | `#3A2D1A` | Headings, text on orange buttons |
| `muted` | `#8C7B66` | Secondary text |
| `line` | `#E8DFD3` | 1px borders |
| `accent` | `#FF922B` | Primary buttons, active slots, focus rings |

Long descriptive paragraphs use `.prose-justify`; labels, lists and forms stay left-aligned. Shared component classes: `.card`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger`, `.input`, `.label`, `.badge`.

### Next.js 16 notes

The project uses Cache Components (`cacheComponents: true`). Because Phase 1 data lives in `localStorage` and depends on the visitor's clock and timezone, browser-only views are wrapped in `<Suspense>` + `<BrowserOnly>` (`use(browser())` from React 19.3). Dashboard routes export `instant = false` so dev-mode instant-navigation validation skips them. Once data comes from the server in Phase 2, most of this can be prerendered and those exports removed.

## Phase 2 backend handoff checklist

### Database (Supabase Postgres + Prisma)

- [ ] Add Prisma and create models that mirror `src/types/`: `User`, `EventType`, `Booking` (with `IntakeAnswer` as JSON or a child table), `Availability` + `WeeklyRange` + `DateOverride`, `Branding` + `IntakeQuestion`, `GoogleCalendarConnection`.
- [ ] Constraints: unique `User.username`; unique `(userId, slug)` on `EventType`; index `Booking(userId, startTime)`.
- [ ] Store all instants as `timestamptz` (UTC). Keep availability as `HH:mm` strings plus the host's IANA timezone, as the types already do.
- [ ] Seed script that ports `src/lib/data/mock-data.ts`.

### Auth (Google OAuth)

- [ ] Add Auth.js (NextAuth) or Supabase Auth with the Google provider. Request `openid email profile` at sign-in.
- [ ] Replace the stubs in `src/lib/auth.ts` (`signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`). The "Continue with Google" buttons already call `signInWithGoogle()`.
- [ ] Protect `/dashboard/*` (middleware/proxy or a server check in `dashboard/layout.tsx`) and remove the "Sign In goes straight to the dashboard" demo shortcut.
- [ ] Pick a username at sign-up (validate against reserved words: `dashboard`, `login`, `signup`, `api`).

### API routes (one per `DataSource` method)

- [ ] `GET /api/dashboard` → `loadDashboard`
- [ ] `POST /api/event-types`, `PATCH /api/event-types/:id`, `DELETE /api/event-types/:id`
- [ ] `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `POST /api/bookings/:id/reschedule`
- [ ] `PUT /api/availability`, `PUT /api/integrations/google`, `PUT /api/branding`
- [ ] Public: `GET /api/public/:username/:eventSlug` → `loadPublicBooking`, `POST /api/public/bookings` → `createBooking`
- [ ] Validate every body with Zod. **Re-run slot generation on the server inside `createBooking`/`rescheduleBooking`** and reject taken or out-of-hours slots (use a transaction or a unique/exclusion constraint to stop double booking).
- [ ] Write `src/lib/data/api-source.ts` implementing `DataSource` with `fetch`, then switch the export in `src/lib/data/index.ts`.
- [ ] Move `getSlotsForDate` into a shared module used by both client and server (it is already framework-free).

### Google Calendar

- [ ] Request `https://www.googleapis.com/auth/calendar.events` and `calendar.readonly` (incremental consent from the Integrations page). Store refresh tokens encrypted.
- [ ] Conflict check: call `freebusy.query` and merge results into `busy` in `loadPublicBooking` (replaces `mockGoogleBusy`).
- [ ] Sync: create/update/delete Google events on book, reschedule and cancel.
- [ ] Auto Meet: create events with `conferenceData.createRequest` and save `hangoutLink` as `Booking.meetingUrl` (replaces `generateMeetLink`).
- [ ] Handle token revocation: flip `connected` to false and show the disconnected state.

### Notifications

- [ ] Confirmation, reschedule and cancellation emails (Resend or similar) to host and invitee, with the `.ics` attached (`src/lib/scheduling/ics.ts` already builds it).
- [ ] Reminder emails (Vercel Cron or Supabase scheduled function).
- [ ] Invitee-side cancel/reschedule links with signed tokens.

### Frontend clean-up after the backend lands

- [ ] Load dashboard data on the server and pass it to the client store; drop `BrowserOnly` where it is no longer needed and remove `export const instant = false`.
- [ ] `generateMetadata` for the public booking page (host name + event title, Open Graph image).
- [ ] Image uploads for avatars (Supabase Storage) instead of a URL field.
- [ ] Extension: authenticate (cookie or token), fetch live event types from the API, and make `SLOTFLOW_URL` configurable in an options page.

### Environment variables to add

```
DATABASE_URL=
DIRECT_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
AUTH_SECRET=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
TOKEN_ENCRYPTION_KEY=
RESEND_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

