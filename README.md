# SlotFlow

SlotFlow is a friendly, flat-design alternative to Calendly. Hosts share a link, invitees pick a time in their own timezone, and the meeting lands on the host's calendar with a Google Meet link.

The app has a real backend: PostgreSQL through Prisma, Auth.js sign-in (email + password, Google optional), role-based access with an admin area, and Zod-validated API routes. Google Calendar sync, emails and Meet links are next ([Backend Part 2 plan](#backend-part-2-plan)).

## Features

| Area | Route | What works today |
| --- | --- | --- |
| Landing page | `/` | The five features, an interactive booking-page preview with accent swatches, and Get Started / Sign In buttons |
| Auth | `/login`, `/signup` | Real accounts: bcrypt-hashed passwords, unique username, strong-password rule, clear errors for wrong credentials, duplicates and suspended accounts. "Continue with Google" appears when Google credentials are set |
| Dashboard shell | `/dashboard` | Signed-in users only. Sidebar, mobile drawer, summary bar, working **Sign out**, Admin link for admins |
| Event types | `/dashboard/event-types` | Unlimited event types; create/edit slide-over (title, slug, duration, description, buffers, Google Meet or location); copy link; active toggle; delete |
| Public booking page | `/[username]/[eventSlug]` | Two columns on desktop, stacked on mobile; month calendar; timezone dropdown with `date-fns-tz` conversion; slots that respect weekly hours, overrides, buffers and existing bookings; intake form; confirmation with **Add to Calendar** (.ics download) |
| Scheduled events | `/dashboard/bookings` | Upcoming / Past / Cancelled tabs; host and invitee timezones; join link; working **Reschedule** and **Cancel** |
| Availability | `/dashboard/availability` | Mon–Sun grid with per-day toggle and multiple time ranges; date overrides (unavailable or custom hours); host timezone |
| Integrations | `/dashboard/integrations` | Google Calendar settings are saved per user. The real OAuth connection is Backend Part 2 |
| Branding | `/dashboard/branding` | Avatar URL, bio, accent color picker, intake questions (add, edit, reorder, delete), live side-by-side preview; the public page uses these settings |
| Extension | `/dashboard/extension` and `extension/` | Manifest V3 Chrome popup listing event types with one-click copy and "Copied!" feedback, plus Open Dashboard |
| Admin overview | `/admin` | ADMIN only. Total, active and suspended users, event types, bookings, newest accounts |
| Admin users | `/admin/users` | Search by name, email or username; filter by role and status; event type and booking counts; details modal; suspend/reactivate, promote/demote and delete, each behind a confirmation |

Create an account at `/signup`, add an event type, and open its link (`/{username}/{slug}`) in a private window to book yourself.

## Tech stack

- [Next.js 16](https://nextjs.org) App Router with Cache Components, TypeScript, React 19
- Tailwind CSS v4 (design tokens in `src/app/globals.css`)
- `lucide-react` icons
- `date-fns` and `date-fns-tz` for calendars and timezone conversion
- PostgreSQL + [Prisma 7](https://www.prisma.io) (`@prisma/adapter-pg` driver adapter)
- [Auth.js v5](https://authjs.dev) (`next-auth@beta`) with the Prisma adapter, JWT sessions, Credentials + Google providers
- `bcryptjs` for password hashing, `zod` for request validation
- DM Sans (headings) and Inter (body) via `next/font/google`

## Getting started

Requirements: Node.js 20.9 or newer, npm, and a PostgreSQL database.

```bash
git clone https://github.com/hussainabbas91912-bit/slotflow-scheduler.git
cd slotflow-scheduler
npm install            # also runs `prisma generate`
cp .env.example .env   # then fill it in (see below)
npm run db:migrate     # creates the tables
npm run db:seed        # creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev
```

Open <http://localhost:3000>, sign up, or sign in with the admin account and visit `/admin`.

### Database options

Any PostgreSQL 14+ database works. Pick one:

- **Local, no install:** `npx prisma dev` starts a local Prisma Postgres and prints a `postgres://…` URL. Put it in `DATABASE_URL` (keep it running while you develop).
- **Supabase:** Project → Connect → Direct → copy the *Session pooler* string (port 5432) for your machine and migrations. The "Direct connection" host is IPv6-only, and the Transaction pooler (6543) can't run migrations. SlotFlow doesn't use the Supabase client libraries or `NEXT_PUBLIC_SUPABASE_*` keys: Supabase only hosts the database.
- **Neon:** copy the connection string from the dashboard (`?sslmode=require`).
- **Your own Postgres or Docker:** `postgresql://USER:PASSWORD@localhost:5432/slotflow`.

### Environment variables

All variables are listed with comments in [`.env.example`](.env.example). `.env` is git-ignored: never commit it.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Signs session tokens. Generate with `npx auth secret` or `openssl rand -base64 32` |
| `AUTH_URL` | optional | Public URL of the app. Not needed on Vercel: Auth.js reads it from each request (`trustHost`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Enables "Continue with Google". Redirect URI: `https://<your-domain>/api/auth/callback/google` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | for seeding | The first admin account. Password: 10+ characters with upper and lower case letters and a number |
| `ADMIN_NAME`, `ADMIN_USERNAME` | optional | Defaults: "SlotFlow Admin", `admin` |

The seed never contains a password: it reads the admin's credentials from the environment, hashes the password, and upserts the account. Run it again to reset the admin password.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | `prisma generate` + production build (type-checks the app) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Create/apply migrations in development (`prisma migrate dev`) |
| `npm run db:deploy` | Apply migrations in production (`prisma migrate deploy`) |
| `npm run db:seed` | Create or update the admin account |
| `npm run db:studio` | Browse the database in Prisma Studio |

### Deploying to Vercel

1. Create a hosted database (Supabase or Neon). With its URL in your local `.env`, run `npm run db:deploy` and `npm run db:seed` once from your machine.
2. In Vercel → Project → Settings → Environment Variables, add `DATABASE_URL` and `AUTH_SECRET` (a new one, not your local value), plus the Google variables if you use Google sign-in. On Supabase, use the **Transaction pooler** URL (port 6543) for Vercel's `DATABASE_URL`: it suits serverless functions and works with SlotFlow's driver.
   Set Vercel → Settings → Functions → Region to the one nearest your database (for Supabase `eu-west-1`, Dublin `dub1`).
3. Redeploy. The build runs `prisma generate` automatically. Run `npm run db:deploy` again whenever a new migration is added.

### Load the Chrome extension

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Pin SlotFlow from the puzzle-piece menu.

The popup loads your event types from <https://slotflow-scheduler.vercel.app> with the SlotFlow session already in your browser (sign in on the site first). For another host, change `SLOTFLOW_URL` in `extension/popup.js` and `host_permissions` in `extension/manifest.json`.

## Project structure

```
prisma/
  schema.prisma                 Data model (User, Account, Session, EventType, AvailabilityRule, DateOverride, Booking, CalendarConnection)
  migrations/                   SQL migrations
  seed.ts                       Admin account from env
prisma.config.ts                Prisma CLI config (datasource URL, seed command)
src/
  auth.ts                       Auth.js config: providers, JWT callbacks, suspended-user checks
  proxy.ts                      Route protection (Next.js 16's name for middleware.ts)
  app/
    page.tsx                    Landing page
    (auth)/login, (auth)/signup Auth screens
    dashboard/                  Host dashboard
    admin/                      Admin overview and users
    [username]/[eventSlug]/     Public booking page
    403/                        Shown when a non-admin opens /admin
    api/                        Route handlers (see below)
  components/                   UI by area (ui/, dashboard/, admin/, booking/, …)
  lib/
    server/                     Server-only: db client, auth guards, Zod schemas, mappers, scheduling checks
    data/                       DataSource contract and its API implementation
    store/store-provider.tsx    React context exposing data + actions to the dashboard
    scheduling/                 Slot generation (shared by client and server), timezones, .ics
  types/                        Shared TypeScript types (the API speaks these, not database rows)
extension/                      Manifest V3 popup (plain HTML/CSS/JS, no build step)
```

### Security model

- **Proxy (`src/proxy.ts`):** `/dashboard/*` redirects signed-out visitors to `/login?callbackUrl=…`; `/admin/*` also requires the ADMIN role (others get a 403 page). Signed-in users skip `/login` and `/signup`.
- **Every API route re-checks the database** through `requireUser()` / `requireAdmin()` in `src/lib/server/api.ts`. A suspended, demoted or deleted user is refused on their very next request, whatever their session cookie says. Sessions also re-read role and status every 60 seconds.
- **Ownership:** user routes query with `where: { id, userId }`. Another user's ids return 404, so ids can't be probed.
- **Validation:** every body and query is parsed with Zod (`src/lib/server/schemas.ts`). Invalid input returns 400 with per-field messages; conflicts return 409; signed out 401; wrong role or suspended 403.
- **Passwords:** bcrypt (cost 12), 10+ characters with upper and lower case letters and a number. Login errors never reveal whether an email exists.
- **Suspension:** a suspended user can't sign in (the form says so), their API calls fail with 403, and their booking pages return "not found".
- **Admin safeguards:** admins can't suspend, demote or delete themselves, or the last active admin.
- **Row Level Security:** a migration enables RLS on every table, so a host's auto-generated API (Supabase's PostgREST) can't read or write SlotFlow's tables with a public key. Prisma connects as the owner and is unaffected. Enable RLS in the migration of any new table.
- **Double booking:** `POST /api/public/bookings` and reschedules re-run the slot rules on the server inside a serializable transaction.

### API routes

| Route | Methods | Access |
| --- | --- | --- |
| `/api/auth/signup` | POST | Public |
| `/api/auth/[...nextauth]` | GET, POST | Auth.js (sign-in, sign-out, session, CSRF) |
| `/api/dashboard` | GET | User: everything the dashboard needs in one call |
| `/api/event-types`, `/api/event-types/:id` | GET, POST / GET, PATCH, DELETE | User (own records only) |
| `/api/availability` | GET, PUT | User |
| `/api/profile` | GET, PATCH (name, username, bio, avatarUrl, brandColor, timezone, intakeQuestions) | User |
| `/api/bookings` | GET (`?status=upcoming\|past\|cancelled`) | User |
| `/api/bookings/:id` | PATCH `{action:"cancel"}` or `{action:"reschedule", startTime}` | User (host) |
| `/api/integrations/google` | GET, PUT | User |
| `/api/public/:username/:eventSlug` | GET | Public (active users and event types only; no host email) |
| `/api/public/bookings` | POST | Public |
| `/api/admin/stats` | GET | Admin |
| `/api/admin/users` | GET (`q`, `role`, `status`, `page`, `pageSize`) | Admin |
| `/api/admin/users/:id` | GET, PATCH `{status}` or `{role}`, DELETE | Admin |

### How data flows

```
Dashboard components ──► useStore() ──► dataSource (apiSource) ──► /api/* ──► Prisma ──► PostgreSQL
Booking page ─────────────────────────► dataSource (apiSource) ──► /api/public/*
Admin pages ──────────────────────────► /api/admin/*
```

Components still depend only on the `DataSource` interface (`src/lib/data/data-source.ts`). Server routes map database rows to the shared types in `src/types` (`src/lib/server/mappers.ts`), so the UI never sees Prisma shapes.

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

- **`middleware.ts` is now `proxy.ts`.** Next.js 16 renamed the file and its export (the old name still works but is deprecated). It runs on the Node.js runtime by default, which lets it use the Auth.js session directly.
- **Cache Components** (`cacheComponents: true`): dashboard, admin and booking views load per-user, time-dependent data in the browser, so they sit inside `<Suspense>` + `<BrowserOnly>` (`use(browser())` from React 19.3) and export `instant = false`. GET route handlers are dynamic by default; `handle()` uses `unstable_rethrow` so Next.js' internal signals pass through its error handling.

## Backend Part 2 plan

Done in Part 1: database and migrations, admin seed, real auth with RBAC, route protection, user and public APIs with server-side slot validation, admin APIs and UI, removal of all mock data.

### Google Calendar (OAuth + sync)

- [ ] "Connect Google Calendar" starts an incremental-consent OAuth flow for `calendar.events` and `calendar.readonly`. Store tokens in `Account`/`CalendarConnection`, refresh tokens encrypted (`TOKEN_ENCRYPTION_KEY`).
- [ ] Conflict check: call `freebusy.query` and merge the results into `busy` in `GET /api/public/:username/:eventSlug` and the server slot check.
- [ ] Create, update and delete Google events on book, reschedule and cancel. Save the event id on `Booking`.
- [ ] Real Meet links via `conferenceData.createRequest`, replacing `placeholderMeetLink()` in `src/lib/server/scheduling.ts`.
- [ ] Handle revoked tokens: mark the connection disconnected and show it on the Integrations page.

### Notifications

- [ ] Confirmation, reschedule and cancellation emails (Resend or similar) to host and invitee, with the `.ics` attached (`src/lib/scheduling/ics.ts` already builds it).
- [ ] Reminder emails (Vercel Cron).
- [ ] Invitee-side cancel and reschedule links with signed, expiring tokens.

### Accounts

- [ ] Email verification and password reset (Auth.js `VerificationToken` is already in the schema).
- [ ] Rate limiting on `/api/auth/*` and `/api/public/bookings` (Upstash or Vercel KV).
- [ ] Settings page for name, username, email and password changes (the `PATCH /api/profile` route already supports name and username).
- [ ] Admin audit log of suspend, role and delete actions.

### Frontend

- [ ] Render dashboard data on the server and drop `BrowserOnly` / `instant = false` where possible.
- [ ] `generateMetadata` for public booking pages (host name, event title, Open Graph image).
- [ ] Avatar uploads (Supabase Storage or Vercel Blob) instead of a URL field.
- [ ] Extension: options page for `SLOTFLOW_URL`; Chrome Web Store listing.

### Environment variables Part 2 will add

```
TOKEN_ENCRYPTION_KEY=
RESEND_API_KEY=
EMAIL_FROM=
```
