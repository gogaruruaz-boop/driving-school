import 'server-only';
import { sql } from './db';
import { getSettingsUncached } from './settings';
import { env } from './env';
import { expireStaleHolds } from './booking/holds';
import { manageTokenFor } from './booking/tokens';
import { dispatchDue, notifyBookings, notifyStudent } from './notifications/service';
import { expireWaitlistOffers } from './waitlist/service';
import { reconcilePendingPayments } from './payments/service';
import { packageMaintenance } from './packages';
import { fleetReminderSweep } from './fleet';
import { isLocale } from '@/lib/locales';

/** Lesson reminders. Dedupe keys include the start time, so each lesson time is reminded once per channel. */
export async function sendReminders() {
  const settings = await getSettingsUncached();
  let n = 0;
  if (settings.notifications.reminder24h) {
    const rows = await sql<{ id: string }[]>`
      select id from bookings where status in ('confirmed', 'pending') and student_id is not null
        and starts_at > now() + interval '2 hours' and starts_at <= now() + interval '24 hours'
    `;
    await notifyBookings(rows.map((r) => r.id), 'booking_reminder_24h');
    n += rows.length;
  }
  if (settings.notifications.reminder1h) {
    const rows = await sql<{ id: string }[]>`
      select id from bookings where status in ('confirmed', 'pending') and student_id is not null
        and starts_at > now() and starts_at <= now() + interval '75 minutes'
    `;
    await notifyBookings(rows.map((r) => r.id), 'booking_reminder_1h');
    n += rows.length;
  }
  return n;
}

/** Invites students to review a lesson a few hours after it was completed (one request per booking). */
export async function sendReviewRequests() {
  const rows = await sql<{ id: string; student_id: string; group_id: string | null; manage_token_version: number; locale: string }[]>`
    select b.id, b.student_id, b.group_id, b.manage_token_version, b.locale from bookings b
    where b.status = 'completed' and b.student_id is not null and b.group_id is not null and b.manage_token_hash is not null
      and b.completed_at between now() - interval '48 hours' and now() - interval '2 hours'
      and not exists (select 1 from reviews r where r.booking_id = b.id)
      and not exists (select 1 from notifications n where n.dedupe_key like ${'review_request:'} || b.id::text || '%')
    limit 100
  `;
  for (const b of rows) {
    const locale = isLocale(b.locale) ? b.locale : 'ka';
    const token = manageTokenFor(b.group_id!, b.manage_token_version);
    await notifyStudent(b.student_id, 'review_request', { review_url: `${env.siteUrl}/${locale}/review/${token}?b=${b.id}` }, { dedupe: `review_request:${b.id}`, bookingId: b.id, locale, dispatch: false });
  }
  return rows.length;
}

export const JOBS = {
  /** Every few minutes: expire holds/offers, send due messages, reconcile online payments. */
  frequent: async () => ({
    holds: await expireStaleHolds(sql),
    waitlist: await expireWaitlistOffers(),
    reminders: await sendReminders(),
    payments: await reconcilePendingPayments(),
    dispatched: await dispatchDue(200),
  }),
  /** Daily: package expiry/balances, fleet reminders, review requests, housekeeping. */
  daily: async () => ({
    packages: await packageMaintenance(),
    fleet: await fleetReminderSweep(),
    reviews: await sendReviewRequests(),
    housekeeping: await housekeeping(),
    dispatched: await dispatchDue(200),
  }),
} as const;

/** Deletes expired sessions, used reset tokens, old rate-limit buckets and raw analytics beyond retention. */
export async function housekeeping() {
  const r = await sql.begin(async (tx) => {
    const sessions = await tx`delete from sessions where expires_at < now() - interval '1 day'`;
    const resets = await tx`delete from password_reset_tokens where expires_at < now() - interval '7 days'`;
    const limits = await tx`delete from rate_limits where window_start < now() - interval '2 days'`;
    const analytics = await tx`delete from analytics_events where created_at < now() - interval '400 days'`;
    return { sessions: sessions.count, resets: resets.count, limits: limits.count, analytics: analytics.count };
  });
  return r;
}

export type JobName = keyof typeof JOBS;
