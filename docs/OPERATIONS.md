# Operations

## Daily work in the back office

- **Needs attention** (dashboard banner, bookings filter, calendar marker): bookings affected by a block
  (holiday, car maintenance, instructor leave) or paid after their reservation expired. Nothing is changed
  automatically — open the booking, reschedule or reassign (the customer is notified) or cancel/refund.
- **Time-off requests** from instructors appear in *Calendar* and on the instructor's page. Approval blocks
  the time and flags affected bookings; rejection leaves everything as it was.
- **Car issue reports** from instructors appear on the car's page (*Fleet*). Major and critical reports also
  notify fleet managers.
- **Reviews** are published only after moderation, and only customers with a completed lesson can submit one.
- **Waiting list**: when a time is freed it is offered to one customer at a time, who has
  `booking.waitlistOfferMinutes` to accept; otherwise it moves to the next person.

## Scheduled jobs

See [DEPLOYMENT.md → Scheduled jobs](DEPLOYMENT.md#3-scheduled-jobs). To run a job by hand:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/cron/frequent
```

The response lists what each step did. Jobs are idempotent and safe to run concurrently.

## Monitoring

- *Notifications → Outgoing messages*: failed or skipped messages with the provider's error; *Retry
  failed* re-queues them.
- Payment callbacks are stored in `payment_webhook_events` (with signature result and any processing
  error). Payments stuck in `pending` are reconciled by the frequent job.
- *Audit log*: every privileged change (who, what, when, before/after).
- Server errors: Vercel → Project → Logs. Unexpected errors in server actions are logged with the prefix
  `[action]`; customers only see a generic message.

## Backups and restore

**Database.** Supabase includes daily backups on paid plans (retention depends on the plan) and offers
Point-in-Time Recovery as an add-on; check what your plan includes under *Database → Backups*. Independently
of the plan, keep your own encrypted off-site dump, e.g. weekly:

```bash
pg_dump --format=custom --no-owner --no-privileges "$DIRECT_DATABASE_URL" > backup-$(date +%F).dump
```

Use the **direct / session** connection (port 5432), not the transaction pooler. Restore into an empty
database (new Supabase project or local Postgres) — test this at least once:

```bash
pg_restore --no-owner --no-privileges --dbname "$TARGET_DATABASE_URL" backup-YYYY-MM-DD.dump
```

**Media.** With `STORAGE_PROVIDER=supabase` the images are in the `media` bucket; download them with the
Supabase CLI or dashboard as part of the backup. With `STORAGE_PROVIDER=database` they are inside the
database dump.

**Secrets** are not in backups. Keep `SESSION_SECRET`, `CRON_SECRET` and provider keys in your password
manager. Changing `SESSION_SECRET` invalidates existing booking-management and check-in links.

## Personal data requests

- **Access / portability**: *Customers → customer → Export data* (JSON with profile, bookings, payments,
  packages, loyalty, lesson feedback, skill assessments, mock exam results, reviews and messages sent).
  Students can download the same from *Profile → Privacy*. Internal staff notes are not included; add them
  manually if a request requires it.
- **Deletion**: students can request it from their profile; staff see a notice on the customer page.
  *Anonymise* removes name, phone, e-mail, notes and contact identifiers permanently while keeping
  financial records (amounts, dates) without personal details. Upcoming bookings must be cancelled first.
- Analytics events are kept for 400 days, expired sessions and reset tokens are purged daily.

## Security checklist

- Owner and administrators use two-step verification (*My profile*). Give staff the least-privileged role:
  receptionists have no finance or settings access, accountants cannot manage bookings, instructors see only
  their own lessons and students.
- Deactivate accounts of people who leave (*Users*) instead of sharing logins.
- Rotate `CRON_SECRET` and provider keys if they may have leaked; rotate `SESSION_SECRET` only with the
  link invalidation in mind.
- Never set `RATE_LIMIT_DISABLED` or `TEST_PAYMENT_PROVIDER_ENABLED=true` in production.
- Keep RLS enabled in Supabase and do not expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.
- QR check-in codes contain only the booking reference and a signature; scanning requires a signed-in staff
  member with check-in permission, and instructors can only check in their own lessons.

## Updating the schema

Add a new SQL file to `supabase/migrations` (timestamped name, never edit an applied one), run
`npm run db:migrate` locally and in CI, then against production with the direct connection before
deploying code that depends on it.
