# SlotFlow

SlotFlow is a friendly, flat-design alternative to Calendly. Hosts share a link, invitees pick a time in their own timezone, and the meeting lands on the host's calendar with a Google Meet link.

The app has a full backend:
- PostgreSQL through Prisma.
- Sign-in with email and password (with an emailed 6-digit code to verify the address) or with Google.
- Role-based access with an admin area.
- A race-safe public booking engine.
- Confirmation emails with `.ics` invites via Resend.
- Google Calendar sync with automatic Google Meet links.
- A Chrome extension that signs in with a personal API token.

Setting it up for production is covered in [Production setup](#production-setup).

## Features

| Area | Route | What works today |
| --- | --- | --- |
| Landing page | `/` | The five features, an interactive booking-page preview with accent swatches, and Get Started / Sign In buttons |
| Auth | `/login`, `/signup` | Real accounts: bcrypt-hashed passwords, unique username, strong-password rule, clear errors for wrong credentials, duplicates and suspended accounts. "Continue with Google" (when configured) creates the account on first use, with a username and Mon–Fri 9–5 hours |
| Email verification | `/verify-email` | Email sign-ups get a 6-digit code (valid 10 minutes, 5 tries). Six-box input with paste support, expiry countdown, rate-limited **Resend code**. Unverified accounts can't open the dashboard. Google accounts skip this step |
| Dashboard shell | `/dashboard` | Signed-in users only. Sidebar, mobile drawer, summary bar, working **Sign out**, Admin link for admins |
| Event types | `/dashboard/event-types` | Unlimited event types; create/edit slide-over (title, slug, duration, description, buffers, Google Meet with an optional fallback link, or a location); copy link; active toggle; delete |
| Public booking page | `/[username]/[eventSlug]` | Two columns on desktop, stacked on mobile; month calendar; timezone dropdown; open times come from the server (weekly hours, overrides, buffers, confirmed bookings and busy Google Calendar events); intake form; confirmation with **Add to Calendar** and a personal manage link |
| Embed on any website | `/embed.js`, `?embed=1` | An **Embed** button on each event type gives copy-paste code for an inline widget, a popup button, a popup link or a plain iframe (see [Embedding](#embedding-booking-pages-on-other-websites)) |
| Manage a booking | `/booking/<token>` | The invitee's private link (in their email): reschedule to another open time or cancel, until the meeting starts |
| Scheduled events | `/dashboard/bookings` | Upcoming / Past / Cancelled tabs; host and invitee timezones; join link; **Reschedule** and **Cancel** (both people are emailed and the calendar event follows) |
| Availability | `/dashboard/availability` | Mon–Sun grid with per-day toggle and multiple time ranges; date overrides (unavailable or custom hours); host timezone |
| Integrations | `/dashboard/integrations` | Connect Google Calendar (OAuth), real connection status, **Sync now**, disconnect, toggles for calendar sync, conflict checks and automatic Meet links |
| Branding | `/dashboard/branding` | Avatar URL, bio, accent color picker, intake questions (add, edit, reorder, delete), live side-by-side preview; the public page uses these settings |
| Extension | `/dashboard/extension` and `extension/` | Generate and revoke API tokens. The Manifest V3 popup takes a token once, then lists your live event types with one-click copy |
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
- [Resend](https://resend.com) for email; Google Calendar API v3 over `fetch` (no extra SDK)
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

- **Local, no install:** `npx prisma dev` starts a local Prisma Postgres and prints a `postgres://…` URL. Put it in `DATABASE_URL` (keep it running while you develop). It serves one connection at a time, so use a real PostgreSQL to test simultaneous bookings.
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
| `NEXT_PUBLIC_APP_URL` | recommended | Public URL used in email links. Falls back to Vercel's production URL, then to the request's address |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Enable "Continue with Google" and the Google Calendar connection ([setup](#google-cloud)) |
| `TOKEN_ENCRYPTION_KEY` | optional | Encrypts stored Google tokens (AES-256-GCM). If empty, a key is derived from `AUTH_SECRET` |
| `RESEND_API_KEY` | yes in production | Sends verification and booking emails ([setup](#resend)). Without it, development prints emails to the console (and saves an HTML preview in your temp folder's `slotflow-emails`); production skips them with a warning |
| `EMAIL_FROM` | with Resend | Sender, e.g. `SlotFlow <bookings@yourdomain.com>` on a domain verified in Resend |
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

## Production setup

### Deploying to Vercel

1. Create a hosted database (Supabase or Neon). With its URL in your local `.env`, run `npm run db:deploy` and `npm run db:seed` once from your machine.
2. In Vercel → Project → Settings → Environment Variables, add:
   - `DATABASE_URL`. On Supabase, use the **Transaction pooler** URL (port 6543): it suits serverless functions and works with SlotFlow's driver.
   - `AUTH_SECRET`: a new one, not your local value.
   - `RESEND_API_KEY` and `EMAIL_FROM` (see [Resend](#resend)).
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (see [Google Cloud](#google-cloud)).
   - Optionally `NEXT_PUBLIC_APP_URL` (your custom domain) and `TOKEN_ENCRYPTION_KEY`.

   Then set Vercel → Settings → Functions → Region to the one nearest your database (for Supabase `eu-west-1`, Dublin `dub1`).
3. Redeploy. The build runs `prisma generate` automatically. Run `npm run db:deploy` again whenever a new migration is added.

> **Add Resend before you go live.** Email sign-ups must enter the code from their email. Without `RESEND_API_KEY`, nobody receives a code, and new email/password accounts stay on `/verify-email`. Google sign-ups are not affected.

### Google Cloud

One OAuth client serves both "Continue with Google" and the Calendar connection.

1. In [Google Cloud Console](https://console.cloud.google.com), create a project (or pick one).
2. **APIs & Services → Library**: enable the **Google Calendar API**.
3. **Google Auth Platform → Branding / Audience** (the OAuth consent screen):
   - App name, support email and your domain.
   - User type **External**.
   - While the app is in **Testing**, add every Google account that will sign in under **Test users**.
4. **Data Access**: add the scopes `openid`, `…/auth/userinfo.email`, `…/auth/userinfo.profile`, `…/auth/calendar.events` and `…/auth/calendar.readonly`. The calendar scopes are "sensitive": public use needs Google's verification, but test users can use them right away.
5. **Clients → Create client → Web application**. Add these **Authorized redirect URIs** for each domain you use (production and `http://localhost:3000`):
   - `https://<your-domain>/api/auth/callback/google` (sign-in)
   - `https://<your-domain>/api/integrations/google/callback` (Calendar)
6. Copy the client ID and secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (locally in `.env`, in production in Vercel) and redeploy.

How it behaves:
- **Sign-in** asks only for name and email. Google must report the email as verified.
- **Signing in with Google to an existing email/password account** links the two. If that account was never verified, its password is removed, so whoever pre-registered the address can't keep a way in.
- **Calendar** is a separate, explicit step: Dashboard → Integrations → **Connect Google Calendar**.
- **Event creation**: SlotFlow creates the event on the host's primary calendar without Google's own invitation emails, since SlotFlow sends its own. For Google Meet event types, the generated Meet link goes into both emails.
- **Revoked access** (the user removes SlotFlow in their Google account) marks the calendar disconnected on the next request. Bookings keep working without it.

### Resend

1. Sign up at [resend.com](https://resend.com) and create an **API key** with sending access.
2. **Domains → Add domain**: add the DNS records it shows (SPF, DKIM) and wait for "Verified".
3. Set `RESEND_API_KEY` and `EMAIL_FROM` (e.g. `SlotFlow <bookings@yourdomain.com>`) in Vercel and redeploy.

For a quick test without a domain, use `EMAIL_FROM="SlotFlow <onboarding@resend.dev>"`. Resend then only delivers to the address you signed up with.

Emails sent:

| When | To | Content |
| --- | --- | --- |
| Email sign-up, **Resend code** | New user | 6-digit code (10 minutes) |
| Booking confirmed | Invitee | Time in their timezone, join link, their answers, reschedule/cancel link, `.ics` invite |
| Booking confirmed | Host | Time in the host's timezone, invitee details and answers, join link, dashboard link |
| Rescheduled or cancelled (by either side) | Both | What changed and who changed it, updated `.ics` |

Emails are sent while the request runs, so they finish before the response. A failed send is logged and never fails the booking.

### Load the Chrome extension

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. Pin SlotFlow from the puzzle-piece menu.
4. In SlotFlow, open Dashboard → **Browser Extension** → **Generate token**, copy it, open the popup and paste it.

The popup calls `GET /api/extension/event-types` on <https://slotflow-scheduler.vercel.app> with the token. For another host, change `SLOTFLOW_URL` in `extension/popup.js` and `host_permissions` in `extension/manifest.json`.

### Embedding booking pages on other websites

In the dashboard, open **Event Types** and click the `</>` button on an event type. Pick a style and copy the code:

| Style | What the visitor sees |
| --- | --- |
| Inline | The booking page inside a section of the site. The iframe grows to fit its content, so there is no inner scrollbar |
| Popup button | A floating "Book …" button in the corner that opens the booking page in a popup |
| Popup link | Any link or button with `data-slotflow-popup` opens the popup |
| Plain iframe | A fixed-height `<iframe>` for site builders that don't allow scripts |

`/embed.js` exposes `SlotFlow.initInlineWidget({ parentElement, url, minHeight })`, `SlotFlow.initPopupWidget({ url })`, `SlotFlow.initBadgeWidget({ url, text, color, textColor })` and `SlotFlow.closePopupWidget()`. The popup closes with Esc, the close button or a click outside, and below 360 px wide it opens the page in a new tab instead.

A booking page opened with `?embed=1` drops the page padding, uses a transparent background and opens its own links in a new tab. It sends these messages to the parent page, and `embed.js` re-dispatches them as events on `window`:

```js
window.addEventListener("slotflow:event_scheduled", (e) => {
  // e.detail.booking = { id, eventTitle, startTime, endTime, timezone }
});
// also: slotflow:page_ready, slotflow:time_selected ({ startTime })
```

The messages carry no names or email addresses, because any page can embed a booking page.

## Project structure

```
prisma/
  schema.prisma                 Data model (User, Account, Session, EventType, AvailabilityRule, DateOverride, Booking, CalendarConnection, VerificationCode, ApiToken)
  migrations/                   SQL migrations
  seed.ts                       Admin account from env
prisma.config.ts                Prisma CLI config (datasource URL, seed command)
src/
  auth.ts                       Auth.js config: providers, JWT callbacks, suspended-user checks
  proxy.ts                      Route protection (Next.js 16's name for middleware.ts)
  app/
    page.tsx                    Landing page
    (auth)/login, /signup, /verify-email   Auth screens
    dashboard/                  Host dashboard
    admin/                      Admin overview and users
    [username]/[eventSlug]/     Public booking page
    booking/[token]/            Invitee's manage page (reschedule / cancel)
    403/                        Shown when a non-admin opens /admin
    api/                        Route handlers (see below)
  components/                   UI by area (ui/, dashboard/, admin/, booking/, …)
  lib/
    server/                     Server-only code:
      api.ts, schemas.ts, mappers.ts   Guards, Zod schemas, row → type mapping
      scheduling.ts                    Server slot checks, open times per day
      verification.ts                  Email codes (hash, expiry, attempts, rate limits)
      email.ts, booking-emails.ts      Resend client, flat HTML templates
      google-calendar.ts, calendar-sync.ts   OAuth, token refresh, busy times, events + Meet
      manage-token.ts, api-tokens.ts   Invitee manage links, extension tokens
      crypto.ts                        HMAC/SHA-256 helpers, AES-256-GCM token encryption
    data/                       DataSource contract and its API implementation
    store/store-provider.tsx    React context exposing data + actions to the dashboard
    scheduling/                 Slot generation (shared by client and server), timezones, .ics
  types/                        Shared TypeScript types (the API speaks these, not database rows)
extension/                      Manifest V3 popup (plain HTML/CSS/JS, no build step)
```

### Security model

- **Proxy (`src/proxy.ts`):** `/dashboard/*` redirects signed-out visitors to `/login?callbackUrl=…` and unverified users to `/verify-email`; `/admin/*` also requires the ADMIN role (others get a 403 page). Signed-in users skip `/login` and `/signup`.
- **Every API route re-checks the database** through `requireUser()` / `requireAdmin()` in `src/lib/server/api.ts`. A suspended, demoted or deleted user is refused on their very next request, whatever their session cookie says. Sessions also re-read role and status every 60 seconds.
- **Ownership:** user routes query with `where: { id, userId }`. Another user's ids return 404, so ids can't be probed.
- **Validation:** every body and query is parsed with Zod (`src/lib/server/schemas.ts`). Invalid input returns 400 with per-field messages; conflicts return 409; signed out 401; wrong role or suspended 403.
- **Passwords:** bcrypt (cost 12), 10+ characters with upper and lower case letters and a number. Login errors never reveal whether an email exists.
- **Suspension:** a suspended user can't sign in (the form says so), their API calls fail with 403, and their booking pages return "not found".
- **Admin safeguards:** admins can't suspend, demote or delete themselves, or the last active admin.
- **Row Level Security:** a migration enables RLS on every table, so a host's auto-generated API (Supabase's PostgREST) can't read or write SlotFlow's tables with a public key. Prisma connects as the owner and is unaffected. Enable RLS in the migration of any new table.
- **Double booking:** `POST /api/public/bookings` and reschedules re-run the slot rules on the server inside a serializable transaction. If two people take the same time at once, exactly one wins; the other gets 409 "Someone just booked this time".
- **Email codes:** stored only as an HMAC (keyed with `AUTH_SECRET`), compared in constant time, 10-minute expiry, 5 wrong tries per code, 60 s between sends and 5 sends per hour.
- **Secret links and tokens:** invitee manage links and extension tokens have 192–256 random bits and only their SHA-256 is stored. A manage link is replaced when the host reschedules. Extension tokens can only read active event types and can be revoked.
- **Google tokens:** encrypted at rest with AES-256-GCM. The OAuth `state` is checked against an httpOnly cookie.
- **Emails:** every user-supplied value is HTML-escaped; links must be `https`.
- **Framing (clickjacking):** `next.config.ts` sends `Content-Security-Policy: frame-ancestors 'none'` on every route, so no other site can load the login, dashboard, admin, manage-link or API pages in a frame. Only public booking pages (`/{username}/{slug}`) send `frame-ancestors *`. Add any new top-level app route to the reserved list there and in `public/embed.js`. Every response also sends `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.

### API routes

| Route | Methods | Access |
| --- | --- | --- |
| `/api/auth/signup` | POST (creates an unverified account and emails a code) | Public |
| `/api/auth/verify-email` | GET (code status), POST `{code}` | Signed in, unverified |
| `/api/auth/resend-code` | POST | Signed in, unverified (rate-limited) |
| `/api/auth/[...nextauth]` | GET, POST | Auth.js (sign-in, sign-out, session, CSRF) |
| `/api/dashboard` | GET | User: everything the dashboard needs in one call |
| `/api/event-types`, `/api/event-types/:id` | GET, POST / GET, PATCH, DELETE | User (own records only) |
| `/api/availability` | GET, PUT | User |
| `/api/profile` | GET, PATCH (name, username, bio, avatarUrl, brandColor, timezone, intakeQuestions) | User |
| `/api/bookings` | GET (`?status=upcoming\|past\|cancelled`) | User |
| `/api/bookings/:id` | PATCH `{action:"cancel"}` or `{action:"reschedule", startTime}` | User (host) |
| `/api/integrations/google` | GET, PUT (toggles; `connected:false` disconnects) | User |
| `/api/integrations/google/connect`, `/callback` | GET | User (OAuth redirect flow) |
| `/api/integrations/google/sync` | POST | User |
| `/api/tokens`, `/api/tokens/:id` | GET, POST `{name}` / DELETE | User |
| `/api/extension/event-types` | GET | `Authorization: Bearer sfx_…` |
| `/api/public/:username/:eventSlug` | GET | Public (active users and event types only; no host email) |
| `/api/public/availability` | GET `?username&eventSlug&date=YYYY-MM-DD&timezone` | Public: open start times for that day |
| `/api/public/bookings` | POST | Public: returns the booking and its manage link |
| `/api/public/manage/:token` | GET, PATCH `{action:"cancel"}` or `{action:"reschedule", startTime}` | Holder of the manage link |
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
4. is at least 60 minutes from now and at most 60 days ahead;
5. doesn't overlap a busy event on the host's Google Calendar, when it's connected and "Check for conflicts" is on. Events marked "free", declined invitations and SlotFlow's own events are ignored. If Google can't be reached, the check is skipped rather than blocking bookings.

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

## Roadmap

Done: database and migrations, real auth with RBAC and email verification, Google sign-in, admin area, race-safe public booking engine, invitee manage links, booking emails with `.ics`, Google Calendar sync with Meet links, the token-based Chrome extension, and website embeds (inline, popup and badge) with clickjacking protection.

Next:

- [ ] Reminder emails (Vercel Cron) and a retry queue for failed sends.
- [ ] Password reset.
- [ ] Rate limiting on `/api/auth/*` and `/api/public/bookings` by IP (Upstash or Vercel KV).
- [ ] Settings page for name, username, email and password changes.
- [ ] Admin audit log of suspend, role and delete actions.
- [ ] Render dashboard data on the server and drop `BrowserOnly` / `instant = false` where possible.
- [ ] `generateMetadata` for public booking pages (host name, event title, Open Graph image).
- [ ] Avatar uploads instead of a URL field.
- [ ] Extension: options page for `SLOTFLOW_URL`; Chrome Web Store listing.
