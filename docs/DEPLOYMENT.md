# Deployment: Vercel + Supabase

The application is a standard Next.js app that needs one PostgreSQL database. The recommended production
setup is **Vercel** (hosting, region `fra1`) with **Supabase** (PostgreSQL, Auth, Storage) in the Frankfurt
region, which is the closest pairing for users in Georgia.

## Quick test deployment (about 10 minutes, no terminal needed)

For a private test link with demo data:

1. On [vercel.com](https://vercel.com) sign in with GitHub → *Add New → Project* → import this repository.
2. In the new project: *Storage → Create Database → Supabase* (or *Neon*; free plan, region Frankfurt) and connect it
   to **all environments**. Alternatively create a Supabase project on supabase.com and add its *Transaction pooler*
   connection string as `DATABASE_URL`. This adds `POSTGRES_URL`, `SUPABASE_JWT_SECRET` and the other variables the app
   understands automatically.
3. *Settings → Environment Variables* (all environments):
   - `DEPLOY_SEED` = `demo`
   - `SEED_DEMO_PASSWORD` = a private password (10+ characters, letters and numbers) for the demo accounts
4. Deploy the branch you want to test (*Deployments → … → Redeploy*, or push to the branch). The build runs
   `npm run vercel-build`: migrations, then — only on an empty database — the demo seed, then `next build`.
5. Sign in at `/ka/login` with `owner@demo.local` (or any demo account from the README) and your password.

Without `SESSION_SECRET` the signing key is derived from `SUPABASE_JWT_SECRET` (or, failing that, from the database connection string); without `NEXT_PUBLIC_SITE_URL`
the deployment's own Vercel URL is used. Preview deployments are protected by Vercel Authentication by default
(only members of your Vercel team can open them). Payments stay in test mode and messages are not sent.
Do not reuse a demo database for the real launch.

## Quick test deployment on Render (alternative)

`render.yaml` is a Render Blueprint that creates a free web service and a free PostgreSQL database in
Frankfurt with everything wired up (database URL, generated `SESSION_SECRET` and `CRON_SECRET`, demo seed):

1. [render.com](https://render.com) → sign in with GitHub → *New → Blueprint* → choose this repository and the
   branch `claude/driving-school-platform`.
2. When asked for `SEED_DEMO_PASSWORD`, enter a private password (10+ characters, letters and numbers) for the
   demo accounts, then *Apply*.
3. After the first build (several minutes) the site is at `https://driving-school-….onrender.com`
   (`RENDER_EXTERNAL_URL` is used for links). Sign in at `/ka/login` as `owner@demo.local` with that password.

Free-plan limits to keep in mind: the web service sleeps after a period without traffic and the first request
afterwards takes up to about a minute; free databases are temporary (Render removes them after a limited period —
check the current limit in Render's dashboard); scheduled jobs (reminders) are not included — Render cron jobs are a
paid feature. Render's database user may not be allowed to create Supabase's API roles; the migrations then skip
the grants and policies for those roles (there is no public data API on Render) and keep row-level security
enabled on every table. If a build runs out of memory, choose a larger build/instance type in Render or deploy on
Vercel instead.

## 1. Supabase project

1. Create a project (region: *Central EU (Frankfurt)*). Store the database password in your password manager.
2. **Connection strings** (*Project Settings → Database → Connection string*):
   - **Transaction pooler** (port `6543`) — use this as `DATABASE_URL` on Vercel. The app already disables
     prepared statements, which the transaction pooler requires.
   - **Direct connection** or **Session pooler** (port `5432`) — use this from your computer to run migrations.
3. **Run the migrations** from your computer (the schema lives in `supabase/migrations`, which is also the
   layout the Supabase CLI understands):

   ```bash
   DATABASE_URL="postgres://postgres.<ref>:<password>@<session-host>:5432/postgres" npm run db:migrate
   ```

4. **Seed the catalogue** (services, durations, locations, cars, schedules, notification templates, website
   texts, legal *templates*). Demo accounts are **not** created for a remote database:

   ```bash
   DATABASE_URL="postgres://…:5432/postgres" npm run db:seed
   ```

   Everything seeded is demonstration content flagged `is_demo` / shown with a demo notice. Replace it in the
   admin panel.
5. **Auth** (*Authentication → URL Configuration*):
   - Site URL: `https://<your-domain>`
   - Redirect URLs: `https://<your-domain>/api/auth/callback`
   - Enable e-mail confirmations. Configure a custom SMTP sender (*Authentication → SMTP Settings*) before
     launch; Supabase's built-in sender is rate-limited and meant for testing.
6. **Storage**: create a **public** bucket named `media` (or set `SUPABASE_STORAGE_BUCKET`). Only processed,
   public images are stored there (car photos, logo, instructor photos); uploads are re-encoded to WebP and
   stripped of location metadata by the server.
7. Row-level security is enabled on every table by the migrations. The app connects with the database owner
   role; anonymous and authenticated API roles can only read their own rows where policies allow. Do not
   disable RLS.

## 2. Vercel project

1. Import the GitHub repository. Framework preset: Next.js. Node.js 22.
2. Environment variables (*Settings → Environment Variables*, Production and Preview). See `.env.example`
   for the full list with comments.

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` (used in SMS/e-mail links, canonical URLs, QR codes) |
   | `DATABASE_URL` | Supabase **transaction pooler** URL (port 6543) |
   | `SESSION_SECRET` | 32+ random characters (`openssl rand -base64 48`). Required: production refuses to sign links without it |
   | `AUTH_PROVIDER` | `supabase` |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from *Project Settings → API* |
   | `SUPABASE_SERVICE_ROLE_KEY` | from *Project Settings → API* (server-only; never expose) |
   | `STORAGE_PROVIDER` | `supabase` |
   | `CRON_SECRET` | random string; protects `/api/cron/*` |
   | `PAYMENTS_MODE` | `test` until the bank integration is verified (see INTEGRATIONS.md) |
   | `TEST_PAYMENT_PROVIDER_ENABLED` | `false` in production |
   | SMS / e-mail / WhatsApp / Telegram / VAPID | see [INTEGRATIONS.md](INTEGRATIONS.md); leave empty to keep the mock providers |

   Never set `RATE_LIMIT_DISABLED` in production.
3. Deploy, then add your domain (*Settings → Domains*) and update `NEXT_PUBLIC_SITE_URL` and the Supabase
   Auth URLs if the domain changed.

## 3. Scheduled jobs

Two idempotent jobs exist. Both require `Authorization: Bearer <CRON_SECRET>` (GET or POST).

| Path | Schedule | Does |
| --- | --- | --- |
| `/api/cron/frequent` | every 5 minutes | expires checkout holds and waiting-list offers, sends 24 h and 1 h reminders, reconciles pending online payments, dispatches queued messages |
| `/api/cron/daily` | once a day | package expiry and balance notices, fleet reminders (insurance, inspection, service, oil), review requests, housekeeping |

`vercel.json` schedules **only the daily job**, because Vercel's Hobby plan allows cron jobs at most once a
day. Schedule the frequent job in one of these ways (reminders depend on it):

- **Vercel Pro**: add `{ "path": "/api/cron/frequent", "schedule": "*/5 * * * *" }` to `vercel.json`
  (Vercel sends the `CRON_SECRET` bearer header automatically).
- **Supabase `pg_cron` + `pg_net`** (works on the free plan). Enable both extensions (*Database →
  Extensions*), then run in the SQL editor:

  ```sql
  select cron.schedule(
    'driving-school-frequent',
    '*/5 * * * *',
    $$ select net.http_get(
         url := 'https://<your-domain>/api/cron/frequent',
         headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
       ) $$
  );
  ```

  The secret is stored in the job definition; store it in Supabase Vault instead if your policy requires it.
- **Any external scheduler** (e.g. a GitHub Actions `schedule` workflow or an uptime monitor) calling the
  URL with the bearer header.

## 4. First owner account

Run once from your computer against production (with `AUTH_PROVIDER=supabase`,
`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set in your shell or `.env.local`):

```bash
npm run create-owner -- owner@your-school.ge "Owner Name"
```

The password is asked for interactively (or read from `OWNER_PASSWORD`). After signing in, enable
two-step verification (*My profile → Two-step verification*) and create the other staff accounts under
*Users*. Instructor accounts can also be created from the instructor's page.

## 5. Payments

Online payments stay in **test mode** until you configure and verify a provider. Follow
[INTEGRATIONS.md](INTEGRATIONS.md#payments). Until then the booking flow offers payment at the school
(and packages / gift certificates can be sold at the office).

## Launch checklist

- [ ] Business details in *Settings*: name, phone, e-mail, address, map link, working hours, legal name and
      identification code, social links — all left empty until confirmed.
- [ ] Services, durations and prices; locations and capacity; cars (real year, plate, photos); instructors
      (real names, photos, bios — with their consent); working hours and holidays.
- [ ] Website texts (*Website content*), FAQ, and the three legal documents (terms, privacy, cancellation
      policy) reviewed by a lawyer — the seeded versions are marked *Template*.
- [ ] Demo notice off (*Settings → Analytics and website*); `is_demo` content replaced or deleted.
- [ ] Payment provider verified with the bank in its test environment, then `PAYMENTS_MODE=live` and
      `TEST_PAYMENT_PROVIDER_ENABLED=false`.
- [ ] SMS and e-mail providers configured; send a test booking to your own phone.
- [ ] Both scheduled jobs running (check *Notifications → Outgoing messages* for reminders).
- [ ] Owner and administrator accounts use two-step verification; demo accounts do not exist.
- [ ] Supabase backups enabled (see [OPERATIONS.md](OPERATIONS.md#backups-and-restore)).
- [ ] Analytics IDs (GA4 / Meta Pixel) only if you use them; they load after visitor consent.
- [ ] Search Console: submit `https://<your-domain>/sitemap.xml`.
