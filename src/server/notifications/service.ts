import 'server-only';
import { sql, type Queryable } from '../db';
import { env } from '../env';
import { getSettingsUncached } from '../settings';
import { DEFAULT_TEMPLATES, renderTemplate, type TemplateKey } from './templates';
import { emailHtml, providerFor, type Channel } from './providers';
import { formatDate, formatTime } from '@/lib/time';
import { manageTokenFor } from '../booking/tokens';
import { formatMoney } from '@/lib/money';
import { formatPhone } from '@/lib/phone';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { isLocale, type Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';

interface QueueRow {
  recipientKind: 'student' | 'staff';
  studentId?: string | null;
  profileId?: string | null;
  bookingId?: string | null;
  channel: Channel;
  templateKey: string;
  locale: Locale;
  to: string | null;
  subject: string | null;
  body: string;
  payload?: Record<string, unknown>;
  dedupeKey: string | null;
  scheduledFor?: Date;
}

async function templateFor(db: Queryable, key: string, channel: Channel, locale: Locale): Promise<{ subject: string; body: string }> {
  const candidates: Channel[] = [channel];
  if (channel === 'whatsapp' || channel === 'telegram') candidates.push('sms');
  if (channel === 'push') candidates.push('in_app', 'sms');
  if (channel === 'in_app') candidates.push('sms');
  const rows = await db<{ channel: Channel; subject: string | null; body: string }[]>`
    select channel, subject, body from notification_templates
    where key = ${key} and locale = ${locale} and is_active and channel = any(${candidates})
  `;
  for (const c of candidates) {
    const r = rows.find((x) => x.channel === c);
    if (r) return { subject: r.subject ?? DEFAULT_TEMPLATES[key as TemplateKey]?.[locale]?.subject ?? '', body: r.body };
  }
  const d = DEFAULT_TEMPLATES[key as TemplateKey]?.[locale];
  return d ?? { subject: key, body: key };
}

export async function enqueue(db: Queryable, rows: QueueRow[]): Promise<number> {
  let inserted = 0;
  for (const r of rows) {
    const res = await db`
      insert into notifications (recipient_kind, student_id, profile_id, booking_id, channel, template_key, locale, to_address,
        subject, body, payload, dedupe_key, scheduled_for, status)
      values (${r.recipientKind}, ${r.studentId ?? null}, ${r.profileId ?? null}, ${r.bookingId ?? null}, ${r.channel}, ${r.templateKey},
        ${r.locale}, ${r.to}, ${r.subject}, ${r.body}, ${db.json((r.payload ?? {}) as never)}, ${r.dedupeKey}, ${r.scheduledFor ?? new Date()},
        ${r.channel === 'in_app' ? 'sent' : 'queued'})
      on conflict (dedupe_key) do nothing
      returning id
    `;
    inserted += res.length;
  }
  return inserted;
}

interface StudentRecipient {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  preferred_locale: Locale;
  profile_id: string | null;
  consent_sms: boolean;
  consent_email: boolean;
  consent_whatsapp: boolean;
  consent_telegram: boolean;
  telegram_chat_id: string | null;
  anonymized_at: Date | null;
}

async function studentChannels(db: Queryable, s: StudentRecipient, settings: BusinessSettings): Promise<{ channel: Channel; to: string | null }[]> {
  if (s.anonymized_at) return [];
  const c = settings.notifications.channels;
  const out: { channel: Channel; to: string | null }[] = [];
  if (c.sms && s.consent_sms && s.phone) out.push({ channel: 'sms', to: s.phone });
  if (c.email && s.consent_email && s.email) out.push({ channel: 'email', to: s.email });
  if (c.whatsapp && s.consent_whatsapp && s.phone) out.push({ channel: 'whatsapp', to: s.phone });
  if (c.telegram && s.consent_telegram && s.telegram_chat_id) out.push({ channel: 'telegram', to: s.telegram_chat_id });
  if (s.profile_id) {
    out.push({ channel: 'in_app', to: null });
    if (c.push) {
      const subs = await db<{ endpoint: string; p256dh: string; auth: string }[]>`select endpoint, p256dh, auth from push_subscriptions where profile_id = ${s.profile_id}`;
      for (const sub of subs) out.push({ channel: 'push', to: JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }) });
    }
  }
  return out;
}

/** Queues a templated message for a student on every channel they consented to. */
export async function notifyStudent(
  studentId: string,
  key: TemplateKey,
  vars: Record<string, string>,
  opts: { dedupe: string; bookingId?: string | null; locale?: Locale; scheduledFor?: Date; db?: Queryable; dispatch?: boolean },
) {
  const db = opts.db ?? sql;
  const settings = await getSettingsUncached();
  const rows = await db<StudentRecipient[]>`select * from students where id = ${studentId}`;
  const s = rows[0];
  if (!s) return 0;
  const locale = opts.locale ?? s.preferred_locale;
  const baseVars = { business: t18n(settings.brand.name, locale), name: s.full_name.split(' ')[0], ...vars };
  const queue: QueueRow[] = [];
  for (const ch of await studentChannels(db, s, settings)) {
    const tpl = await templateFor(db, key, ch.channel, locale);
    queue.push({
      recipientKind: 'student',
      studentId,
      profileId: s.profile_id,
      bookingId: opts.bookingId ?? null,
      channel: ch.channel,
      templateKey: key,
      locale,
      to: ch.to,
      subject: renderTemplate(tpl.subject, baseVars),
      body: renderTemplate(tpl.body, baseVars),
      payload: vars,
      dedupeKey: `${opts.dedupe}:${ch.channel}${ch.channel === 'push' ? `:${ch.to?.slice(-24)}` : ''}`,
      scheduledFor: opts.scheduledFor,
    });
  }
  const n = await enqueue(db, queue);
  if (opts.dispatch !== false) scheduleDispatch();
  return n;
}

interface BookingInfo {
  id: string;
  reference: string;
  group_id: string | null;
  student_id: string | null;
  starts_at: Date;
  locale: Locale;
  manage_token_version: number;
  service_name: I18nText;
  location_name: I18nText;
  brand: string;
  model: string;
  license_plate: string | null;
  instructor_name: I18nText;
  instructor_profile_id: string | null;
}

export function manageUrl(locale: Locale, groupId: string | null, version: number) {
  if (!groupId) return `${env.siteUrl}/${locale}/manage`;
  return `${env.siteUrl}/${locale}/manage/${manageTokenFor(groupId, version)}`;
}

/** Booking notifications. Confirmations are grouped per checkout; other events are per booking. */
export async function notifyBookings(bookingIds: string[], key: string, extra: Record<string, string> = {}) {
  if (!bookingIds.length) return;
  const rows = await sql<BookingInfo[]>`
    select b.id, b.reference, b.group_id, b.student_id, b.starts_at, b.locale, b.manage_token_version,
      s.name as service_name, l.name as location_name, v.brand, v.model, v.license_plate,
      i.display_name as instructor_name, i.profile_id as instructor_profile_id
    from bookings b
    join services s on s.id = b.service_id
    join training_locations l on l.id = b.location_id
    join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id
    where b.id = any(${bookingIds}::uuid[])
    order by b.starts_at
  `;
  const grouped = key === 'booking_confirmed' || key === 'booking_pending';
  const batches: BookingInfo[][] = grouped
    ? Object.values(rows.reduce<Record<string, BookingInfo[]>>((acc, r) => ((acc[r.group_id ?? r.id] ??= []).push(r), acc), {}))
    : rows.map((r) => [r]);

  for (const batch of batches) {
    const first = batch[0];
    if (!first.student_id) continue;
    const locale = isLocale(first.locale) ? first.locale : 'ka';
    const lessons = batch.map((b) => `${formatDate(b.starts_at, locale, 'short')} ${formatTime(b.starts_at, locale)}`).join('; ');
    const vars: Record<string, string> = {
      reference: batch.map((b) => b.reference).join(', '),
      lessons,
      date: formatDate(first.starts_at, locale, 'medium'),
      time: formatTime(first.starts_at, locale),
      service: t18n(first.service_name, locale),
      location: t18n(first.location_name, locale),
      vehicle: `${first.brand} ${first.model}${first.license_plate ? ` (${first.license_plate})` : ''}`,
      instructor: t18n(first.instructor_name, locale),
      manage_url: manageUrl(locale, first.group_id, first.manage_token_version),
      booking_url: `${env.siteUrl}/${locale}/booking`,
      ...extra,
    };
    const stamp =
      key === 'booking_rescheduled' || key.endsWith('_reassigned')
        ? `:${first.starts_at.getTime()}:${Date.now()}`
        : key.startsWith('booking_reminder')
          ? `:${first.starts_at.getTime()}` // a rescheduled lesson gets a fresh reminder
          : '';
    await notifyStudent(first.student_id, key as TemplateKey, vars, {
      dedupe: `${key}:${grouped ? (first.group_id ?? first.id) : first.id}${stamp}`,
      bookingId: first.id,
      locale,
      dispatch: false,
    });
    // Keep the assigned instructor informed about changes to their schedule.
    if (first.instructor_profile_id && ['booking_confirmed', 'booking_cancelled', 'booking_rescheduled', 'instructor_reassigned'].includes(key)) {
      await notifyProfile(first.instructor_profile_id, 'instructor_schedule_changed', { reference: vars.reference, date: vars.date, time: vars.time }, `isc:${key}:${first.id}${stamp}`);
    }
  }
  scheduleDispatch();
}

/** In-app notification for a staff profile (instructor schedule changes etc.). */
export async function notifyProfile(profileId: string, key: TemplateKey, vars: Record<string, string>, dedupe: string) {
  const settings = await getSettingsUncached();
  const p = await sql<{ locale: Locale }[]>`select locale from profiles where id = ${profileId}`;
  const locale = p[0]?.locale ?? 'ka';
  const tpl = await templateFor(sql, key, 'in_app', locale);
  const all = { business: t18n(settings.brand.name, locale), ...vars };
  await enqueue(sql, [
    { recipientKind: 'staff', profileId, channel: 'in_app', templateKey: key, locale, to: null, subject: renderTemplate(tpl.subject, all), body: renderTemplate(tpl.body, all), payload: vars, dedupeKey: dedupe },
  ]);
}

type StaffVars = Record<string, string> | ((locale: Locale) => Record<string, string>);

/**
 * Notifies all active staff holding any of the permissions (in-app), plus the admin e-mail and the owner's
 * Telegram chat when configured. `vars` may depend on the reader's language (dates, links).
 */
export async function notifyStaff(key: TemplateKey, vars: StaffVars, permissions: string[], dedupe?: string) {
  const varsFor = typeof vars === 'function' ? vars : () => vars;
  const settings = await getSettingsUncached();
  const staff = await sql<{ id: string; locale: Locale }[]>`
    select distinct p.id, p.locale from profiles p
    join role_permissions rp on rp.role_key = p.role_key
    where p.is_active and rp.permission_key = any(${permissions})
  `;
  const stamp = dedupe ?? `${key}:${Date.now()}`;
  for (const s of staff) await notifyProfile(s.id, key, varsFor(isLocale(s.locale) ? s.locale : 'ka'), `${stamp}:${s.id}`);
  if (settings.notifications.adminEmail) {
    const tpl = await templateFor(sql, key, 'email', 'ka');
    const all = { business: t18n(settings.brand.name, 'ka'), ...varsFor('ka') };
    await enqueue(sql, [
      { recipientKind: 'staff', channel: 'email', templateKey: key, locale: 'ka', to: settings.notifications.adminEmail, subject: renderTemplate(tpl.subject, all), body: renderTemplate(tpl.body, all), dedupeKey: `${stamp}:admin-email` },
    ]);
  }
  const chat = settings.notifications.adminTelegramChatId;
  if (chat) {
    const locale = settings.notifications.adminTelegramLocale;
    const tpl = await templateFor(sql, key, 'telegram', locale);
    const all = { business: t18n(settings.brand.name, locale), ...varsFor(locale) };
    await enqueue(sql, [
      { recipientKind: 'staff', channel: 'telegram', templateKey: key, locale, to: chat, subject: null, body: renderTemplate(tpl.body, all), dedupeKey: `${stamp}:admin-telegram` },
    ]);
  }
  scheduleDispatch();
}

/** Tells staff about bookings a customer has just made on the website (one alert per checkout). */
export async function notifyNewBooking(bookingIds: string[]) {
  if (!bookingIds.length) return;
  const rows = await sql<{ id: string; reference: string; group_id: string | null; starts_at: Date; service_name: I18nText; full_name: string | null; phone: string | null }[]>`
    select b.id, b.reference, b.group_id, b.starts_at, s.name as service_name, st.full_name, st.phone
    from bookings b
    join services s on s.id = b.service_id
    left join students st on st.id = b.student_id
    where b.id = any(${bookingIds}::uuid[])
    order by b.starts_at
  `;
  const first = rows[0];
  if (!first) return;
  await notifyStaff(
    'booking_new',
    (locale) => ({
      reference: rows.map((r) => r.reference).join(', '),
      name: first.full_name ?? '',
      phone: first.phone ? formatPhone(first.phone) : '',
      service: [...new Set(rows.map((r) => t18n(r.service_name, locale)))].join(', '),
      lessons: rows.map((r) => `${formatDate(r.starts_at, locale, 'short')} ${formatTime(r.starts_at, locale)}`).join('; '),
      admin_url: `${env.siteUrl}/${locale}/admin/bookings/${first.id}`,
    }),
    ['bookings.manage'],
    `booking_new:${first.group_id ?? first.id}`,
  );
}

/** Sends due queued messages. Safe to run concurrently (row locks with SKIP LOCKED). */
export async function dispatchDue(limit = 50): Promise<{ sent: number; failed: number }> {
  const settings = await getSettingsUncached();
  const due = await sql.begin(async (tx) => {
    const rows = await tx<{ id: string; channel: Channel; to_address: string | null; subject: string | null; body: string; attempts: number }[]>`
      select id, channel, to_address, subject, body, attempts from notifications
      where status = 'queued' and scheduled_for <= now()
      order by scheduled_for limit ${limit}
      for update skip locked
    `;
    if (rows.length) await tx`update notifications set status = 'sending', attempts = attempts + 1 where id = any(${rows.map((r) => r.id)}::uuid[])`;
    return rows;
  });
  let sent = 0;
  let failed = 0;
  for (const n of due) {
    if (!n.to_address) {
      await sql`update notifications set status = 'skipped', last_error = 'no address' where id = ${n.id}`;
      continue;
    }
    const provider = providerFor(n.channel);
    let res;
    try {
      res = await provider.send({
        channel: n.channel,
        to: n.to_address,
        subject: n.subject,
        body: n.body,
        html: n.channel === 'email' ? emailHtml(t18n(settings.brand.name, 'ka'), n.subject ?? '', n.body, settings.brand.accentColor) : null,
      });
    } catch (err) {
      res = { ok: false as const, provider: provider.name, error: String((err as Error).message) };
    }
    if (res.ok) {
      sent++;
      await sql`update notifications set status = 'sent', sent_at = now(), provider = ${res.provider}, provider_message_id = ${res.messageId ?? null}, last_error = null where id = ${n.id}`;
    } else {
      failed++;
      const retry = !('permanent' in res && res.permanent) && n.attempts + 1 < 5;
      await sql`
        update notifications set status = ${retry ? 'queued' : 'failed'}, provider = ${res.provider}, last_error = ${res.error},
          scheduled_for = now() + make_interval(mins => ${Math.pow(2, n.attempts + 1)})
        where id = ${n.id}
      `;
    }
  }
  return { sent, failed };
}

/** Dispatches after the current response when running inside a request; otherwise immediately. */
export function scheduleDispatch() {
  const run = () => dispatchDue().catch((err) => console.error('[notifications] dispatch failed', err));
  import('next/server')
    .then(({ after }) => {
      try {
        after(run);
      } catch {
        void run();
      }
    })
    .catch(() => void run());
}

export { formatMoney };
