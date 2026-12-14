# AGENTS.md — persistent project instructions (same rules as CLAUDE.md)

Premium driving-school booking & management platform for the Georgian market.
Requirements: `PROJECT_SPEC.md`. Progress checklist: `TASKS.md` (update after every milestone).

## Golden rules

- Georgian (`ka`) is the default locale; locales are exactly `ka`, `en`, `ru` in that order. The public site, auth pages
  and student portal currently serve only `ka` (owner decision; `siteLocales` in `src/lib/locales.ts`), staff areas keep
  all three — still keep all three catalogs complete. Every user-facing
  string goes through `messages/{ka,en,ru}.json` (UI) or `I18nText` JSON columns (DB content). Never hardcode copy.
- Never invent business facts (addresses, phone numbers, real prices, people, reviews, statistics). Seed data is
  demonstration content and must be flagged (`is_demo`, demo banner) so the owner can replace it.
- No fake testimonials, fake scarcity, fake countdowns, emoji, cartoon illustrations, or decorative buttons
  without a working backend.
- Never commit secrets. `.env*` is git-ignored except `.env.example`.
- Never simulate a successful real payment. Online providers stay in labeled test mode until credentials exist.
- Never silently change a confirmed booking (reassignment requires explicit staff action + customer notification).
- Do not claim unfinished modules are complete — keep `TASKS.md` honest.

## Stack

Next.js 16 (App Router, `src/proxy.ts`), React 19, TypeScript 5.9 (strict), Tailwind CSS 4 (tokens in
`src/app/globals.css`), shadcn-style components in `src/components/ui` (Radix primitives), next-intl 4,
React Hook Form + Zod 4, Recharts, Lucide, PostgreSQL (Supabase in production) via `postgres` (postgres.js),
Supabase Auth / Storage via adapters, Vitest, Playwright.

## Architecture

```
src/app/[locale]/(site)        public website (server-rendered, localized SEO)
src/app/[locale]/(auth)        login / register / password reset / MFA
src/app/[locale]/account       student portal (mobile-first, bottom nav)
src/app/[locale]/instructor    instructor portal
src/app/[locale]/admin         administration (dashboard, calendar, CRM, fleet, finance, CMS, settings)
src/app/api                    route handlers (availability, ICS, webhooks, cron, media, check-in)
src/components/{ui,site,booking,admin,portal}
src/server/                    server-only domain modules (import 'server-only')
  db.ts                        postgres.js client; use sql.begin() for transactions
  auth/                        provider adapters (local | supabase), sessions, MFA (TOTP), guards
  booking/                     availability engine, allocation, holds, confirm/cancel/reschedule
  payments/                    provider adapters (manual | test | bog | tbc), webhooks, reconciliation
  notifications/               outbox, templates, channel providers (mock | sms | email | telegram | whatsapp | push)
  ...                          one folder per domain (fleet, finance, crm, marketing, content, ...)
src/lib/                       isomorphic helpers (money, time, i18n text, validation schemas)
supabase/migrations/           SQL migrations (source of truth for the schema; Supabase-CLI compatible)
scripts/                       migrate, seed, create-owner, maintenance scripts (run with tsx)
tests/unit, tests/integration  Vitest (integration tests hit a real Postgres: TEST_DATABASE_URL)
e2e/                           Playwright
```

### Key decisions

- **Booking conflicts are prevented in the database**: `bookings.block_range` (tstzrange incl. buffer) with
  `EXCLUDE USING gist` per vehicle and per instructor for active statuses. Checkout holds are bookings in status
  `hold` with `hold_expires_at`, so holds and bookings share the same constraint. Location capacity is enforced
  inside the transaction under `pg_advisory_xact_lock` on the location. Frontend availability is advisory only.
- **Money** is stored as integer tetri (`*_tetri`, 1 ₾ = 100 tetri). Format with `formatMoney()`.
- **Time**: store `timestamptz` (UTC). Business logic for days/opening hours uses `Asia/Tbilisi` via `src/lib/time.ts`.
- **Translatable DB content** uses `jsonb` `{ "ka": "...", "en": "...", "ru": "..." }` (`I18nText`), read with `t18n()`.
- **Authorization** is enforced server-side on every action/route (`requirePermission()`); RLS is enabled on every
  table as defense-in-depth (the app connects with a privileged role; anon/authenticated API access is denied or
  limited to the user's own rows).
- **Auth** adapters: `AUTH_PROVIDER=supabase` (production) or `local` (scrypt + DB sessions; dev/test/demo).
  App-level TOTP MFA for staff works with both.
- **Notifications** use an outbox table with `dedupe_key` unique; a cron route dispatches.
- **Mutations** are Server Actions validated by Zod schemas in `src/lib/validation`, returning `ActionResult`.
- Audit every privileged mutation with `audit()`.

## Commands

```
npm run dev            # start Next.js (needs DATABASE_URL)
npm run db:migrate     # apply supabase/migrations/*.sql
npm run db:seed        # demo seed (idempotent)
npm run db:reset       # drop & recreate local schema, migrate, seed (local only)
npm run lint           # eslint
npm run typecheck      # tsc --noEmit
npm test               # vitest unit + integration
npm run test:e2e       # playwright
npm run build          # production build
```

## Conventions

- Server-only code imports `'server-only'`. Never import `src/server/*` from client components.
- Validate every input with Zod on the server, even if validated on the client.
- Prefer server components; use client components only for interactivity.
- Design tokens only (CSS variables) — no ad-hoc hex colors in components. Brand accent is configurable at runtime.
- Accessible by default: labels, focus states, keyboard support, status text alongside color.
- Keep the Georgian copy natural; avoid `text-transform: uppercase` for Georgian (renders Mtavruli).
- Commit messages: imperative, scoped (`booking: ...`, `admin: ...`).

## Working with the owner (read first)

- **Talk to the owner in Russian.** Site copy is Georgian (`ka`); keep `en`/`ru` catalogs complete for staff areas.
- Start with `HANDOFF.md` (links, hosting, owner data, open items) and `TASKS.md`.
- Production deploys automatically from Git via Vercel (see `HANDOFF.md` §4 for which branch); the build runs
  `scripts/predeploy.ts`, which applies new `supabase/migrations/*.sql` to the production database. Change production
  data with a **new** migration (never edit an applied one) and mirror it in `scripts/seed-data.ts` / `scripts/seed-lib.ts`.
- Owner decisions: no online payment ever (cash or bank transfer after the lesson); instructors are assigned by the
  school and hidden on the public site (`site.showInstructors`); one Jetta (automatic) + Škoda Octavia (manual);
  theory, mock exam and gift certificates are off; public site is Georgian-only.
- Never run `e2e/booking.spec.ts` against the live site (it creates real bookings). Safe live specs:
  `e2e/i18n.spec.ts`, `e2e/chooser.spec.ts`, and the "public pages fit" test in `e2e/mobile.spec.ts`.
- Before pushing: `npm run lint && npm run typecheck && npm test && npm run build`, plus Playwright locally.
