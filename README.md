# Driving school platform

Booking and management platform for a driving school in Georgia: a public website with live availability
and online booking, a student portal, an instructor portal and a back office (calendar, CRM, fleet, finance,
marketing, content, notifications). Georgian is the default language; English and Russian are complete.

> **Demonstration content.** Prices, instructors ("Instructor 1–3"), locations, texts and legal documents
> in the seed are placeholders and are labelled as such on the site. Replace them in the admin panel before
> launch and switch off *Settings → Analytics and website → Show demonstration notice*.

## What is included

| Area | Highlights |
| --- | --- |
| Public website | Home, cars (filters, live next-free time), Stage 1 / Stage 2 / mock exam pages, pricing, packages, instructors, FAQ, contacts, legal pages, gift certificates, campaign landing pages (`/offers/<slug>`), SEO (hreflang, canonical, JSON-LD, sitemap, robots), PWA with offline fallback |
| Booking | Step-by-step wizard, guest booking (name + phone), real-time availability per car / instructor / location capacity, automatic allocation, checkout holds, multi-lesson and weekly recurring booking, promo codes and automatic discounts, loyalty points, packages, gift certificates, waiting list with single-customer offers, confirmation with QR, ICS and Google Calendar, secure manage link (cancel / reschedule within policy) |
| Double-booking protection | PostgreSQL `EXCLUDE` constraints per car and per instructor (holds included), location capacity under an advisory lock; tested with parallel requests |
| Student portal | Lessons, reschedule/cancel, progress (skills, readiness, mock exam results), payments and receipts, packages, rewards and referrals, notifications, profile, data export and deletion request |
| Instructor portal | Today, week/month schedule, own students only, check-in / start / complete / no-show, lesson feedback with skill levels, mock exam scoring, time-off requests, own working hours (if allowed), car issue reports, QR scanner |
| Back office | Dashboard with real KPIs, master calendar (day/week/month, drag to move, block time), bookings, staff booking (phone / walk-in), CRM (notes, tags, duplicates, export, anonymisation), fleet (photos, maintenance, reminders, condition reports), instructors, working hours, services and prices, payments (manual, refunds), finance (revenue, expenses, profitability, compensation, CSV export), packages, marketing, website content with preview, notification templates, users and roles, settings, audit log |
| Payments | Provider adapters for Bank of Georgia and TBC (**test mode until merchant credentials are configured and verified**), internal test checkout for development, manual payments, refunds, reconciliation; a successful real payment is never simulated |
| Notifications | Outbox with de-duplication; SMS, e-mail, WhatsApp, Telegram and web push providers (mock in development); editable templates in three languages; 24 h / 1 h reminders, review requests |
| Security | Role-based permissions on every server action and route, row-level security as defence in depth, TOTP two-step verification for staff, rate limiting, audit log, signed tokens; QR codes carry no personal data and need a signed-in staff member |

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, next-intl, Zod, PostgreSQL (Supabase in
production) via `postgres`, Supabase Auth / Storage (or the built-in local adapters), Recharts, Vitest,
Playwright. Details and conventions: [`CLAUDE.md`](CLAUDE.md). Full requirements: [`PROJECT_SPEC.md`](PROJECT_SPEC.md).
Progress: [`TASKS.md`](TASKS.md).

## Local development

Requirements: Node.js 22+, PostgreSQL 15+ (16 recommended).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Edit `.env.local`: set `DATABASE_URL`, `TEST_DATABASE_URL` (a separate database — tests drop it) and a
`SESSION_SECRET` of at least 32 random characters (`openssl rand -base64 48`).

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Open <http://localhost:3000> (redirects to `/ka`).

### Demo accounts (local only)

The seed creates these accounts **only for a local database** (`localhost`), never for a remote one unless
`--demo-users` is passed explicitly. Password: `Demo-Password-2026` (override with `SEED_DEMO_PASSWORD`).

| E-mail | Role | Lands on |
| --- | --- | --- |
| `owner@demo.local` | Owner | `/ka/admin` |
| `admin@demo.local` | Administrator | `/ka/admin` |
| `reception@demo.local` | Receptionist | `/ka/admin` |
| `accountant@demo.local` | Accountant | `/ka/admin` |
| `instructor1@demo.local` … `instructor3@demo.local` | Instructor | `/ka/instructor` |
| `student@demo.local` | Student | `/ka/account` |

Online payments use the internal **test checkout** in development (`TEST_PAYMENT_PROVIDER_ENABLED=true`).
Messages are written to the server log by the mock providers.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint (incl. React Compiler rules) |
| `npm run typecheck` | TypeScript |
| `npm run i18n:check` | ka/en/ru key parity and missing-key check against the code |
| `npm test` | Unit + integration tests (integration tests need `TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright (builds must exist: run `npm run build` first) |
| `npm run db:migrate` | Apply `supabase/migrations/*.sql` |
| `npm run db:seed` | Idempotent demo seed |
| `npm run db:reset` | Drop and recreate the schema, migrate, seed — refuses anything but a local database |
| `npm run create-owner -- owner@example.ge "Full Name"` | Create or promote the owner account (production) |

## Documentation

- [Deployment on Vercel + Supabase](docs/DEPLOYMENT.md)
- [Integrations: payments, SMS, e-mail, WhatsApp, Telegram, push, analytics](docs/INTEGRATIONS.md)
- [Operations: scheduled jobs, backups and restore, data requests, security checklist](docs/OPERATIONS.md)
- [Testing](docs/TESTING.md)

## Project layout

```
src/app/[locale]/(site)      public website
src/app/[locale]/(auth)      sign in, registration, password reset, two-step verification
src/app/[locale]/account     student portal
src/app/[locale]/instructor  instructor portal
src/app/[locale]/admin       back office
src/app/[locale]/checkin     staff-only QR check-in
src/app/api                  availability, ICS/calendar feeds, media, cron, payment callbacks, auth callback
src/server                   server-only domain modules (booking, payments, notifications, …)
src/lib                      shared helpers (time, money, i18n text, validation, permissions)
messages/                    translations: <locale>.json (site), app/<locale>.json (portals), admin/<locale>.json
supabase/migrations          database schema (source of truth)
scripts/                     migrate, seed, reset, create-owner, i18n checks
tests/                       Vitest unit and integration tests
e2e/                         Playwright tests
```

## Before launch

See the checklist in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#launch-checklist). In short: real business
information and photos, reviewed legal texts, payment provider verification with the bank, SMS / e-mail
credentials, scheduled jobs, owner account with two-step verification, demo notice off.
