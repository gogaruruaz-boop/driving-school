import 'server-only';
import { sql } from '../db';
import { env } from '../env';
import { getSettingsUncached } from '../settings';
import { DomainError } from '../errors';
import { randomToken, sha256 } from '../auth/crypto';
import { findOrCreateStudent } from '../students';
import { getDaySlots, type Transmission } from '../booking/engine';
import { loadAvailabilityContext } from '../booking/context';
import { createHolds, lockBookings } from '../booking/holds';
import { manageTokenFor } from '../booking/tokens';
import { notifyBookings, notifyNewBooking, notifyStudent } from '../notifications/service';
import { formatDate, formatTime, toLocalDate, timeToMinutes, toLocalTime } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export interface JoinWaitlistInput {
  serviceId: string;
  transmission: Transmission;
  durationMinutes: number;
  vehicleId?: string | null;
  instructorId?: string | null;
  preferredDate: string;
  timeFrom: string;
  timeTo: string;
  contact: { fullName: string; phone: string; email?: string | null };
  locale: Locale;
  profileId?: string | null;
}

export async function joinWaitlist(input: JoinWaitlistInput) {
  const settings = await getSettingsUncached();
  if (!settings.booking.waitlistEnabled) throw new DomainError('waitlist_disabled');
  if (timeToMinutes(input.timeTo) - timeToMinutes(input.timeFrom) < input.durationMinutes) throw new DomainError('waitlist_range_too_short');
  if (input.preferredDate < toLocalDate(Date.now())) throw new DomainError('waitlist_date_past');
  const manageToken = randomToken(24);
  const id = await sql.begin(async (tx) => {
    const student = await findOrCreateStudent(tx, { ...input.contact, locale: input.locale, profileId: input.profileId ?? null, source: 'waitlist' });
    const dup = await tx`
      select 1 from waiting_list_entries
      where student_id = ${student.id} and service_id = ${input.serviceId} and preferred_date = ${input.preferredDate}
        and status in ('active', 'offered')
    `;
    if (dup.length) throw new DomainError('waitlist_duplicate');
    const rows = await tx<{ id: string }[]>`
      insert into waiting_list_entries (student_id, service_id, transmission, vehicle_id, instructor_id, duration_minutes,
        preferred_date, time_from, time_to, manage_token_hash, locale)
      values (${student.id}, ${input.serviceId}, ${input.transmission}, ${input.vehicleId ?? null}, ${input.instructorId ?? null},
        ${input.durationMinutes}, ${input.preferredDate}, ${input.timeFrom}, ${input.timeTo}, ${sha256(manageToken)}, ${input.locale})
      returning id
    `;
    return rows[0].id;
  });
  // A matching slot may already be free (e.g. freed between page load and submit).
  await processWaitlistForDate(input.serviceId, input.preferredDate);
  return { id, manageToken };
}

export async function cancelWaitlistEntry(entryId: string, manageToken: string) {
  const rows = await sql<{ offered_booking_id: string | null }[]>`
    update waiting_list_entries set status = 'cancelled'
    where id = ${entryId} and manage_token_hash = ${sha256(manageToken)} and status in ('active', 'offered')
    returning offered_booking_id
  `;
  if (!rows.length) throw new DomainError('waitlist_not_found');
  if (rows[0].offered_booking_id) {
    await sql`update bookings set status = 'expired', hold_expires_at = now() where id = ${rows[0].offered_booking_id} and status = 'hold'`;
  }
}

interface EntryRow {
  id: string;
  student_id: string;
  service_id: string;
  transmission: Transmission;
  vehicle_id: string | null;
  instructor_id: string | null;
  duration_minutes: number;
  preferred_date: string;
  time_from: string;
  time_to: string;
  locale: Locale;
}

/** Offers newly available slots to waiting customers, one hold per customer, in priority order. */
export async function processWaitlistForDate(serviceId: string, localDate: string): Promise<number> {
  const settings = await getSettingsUncached();
  if (!settings.booking.waitlistEnabled) return 0;
  const order = settings.booking.waitlistPriority === 'priority_then_fifo' ? sql`priority desc, created_at` : sql`created_at`;
  const entries = await sql<EntryRow[]>`
    select id, student_id, service_id, transmission, vehicle_id, instructor_id, duration_minutes, preferred_date,
      time_from::text, time_to::text, locale
    from waiting_list_entries
    where status = 'active' and service_id = ${serviceId} and preferred_date = ${localDate}
    order by ${order}
  `;
  let offered = 0;
  for (const e of entries) {
    const ctx = await loadAvailabilityContext(sql, { serviceId, fromLocal: localDate, toLocal: localDate, rules: settings.booking });
    const slots = getDaySlots(ctx, { transmission: e.transmission, durationMinutes: e.duration_minutes, vehicleId: e.vehicle_id, instructorId: e.instructor_id }, localDate).filter((s) => {
      const startMin = timeToMinutes(toLocalTime(s.start));
      return startMin >= timeToMinutes(e.time_from) && startMin + e.duration_minutes <= timeToMinutes(e.time_to);
    });
    if (!slots.length) continue;
    const hold = await createHolds({
      serviceId,
      transmission: e.transmission,
      durationMinutes: e.duration_minutes,
      vehicleId: e.vehicle_id,
      instructorId: e.instructor_id,
      starts: [slots[0].start],
      studentId: e.student_id,
      locale: e.locale,
      source: 'waitlist',
      holdMinutes: settings.booking.waitlistOfferMinutes,
    }).catch(() => null);
    const outcome = hold?.outcomes[0];
    if (!hold || !outcome?.ok) continue;
    const offerToken = randomToken(24);
    const updated = await sql`
      update waiting_list_entries set status = 'offered', offered_booking_id = ${outcome.bookingId},
        offer_token_hash = ${sha256(offerToken)}, offer_expires_at = ${new Date(hold.expiresAt)}
      where id = ${e.id} and status = 'active'
      returning id
    `;
    if (!updated.length) {
      await sql`update bookings set status = 'expired' where id = ${outcome.bookingId} and status = 'hold'`;
      continue;
    }
    offered++;
    const svc = await sql<{ name: I18nText }[]>`select name from services where id = ${serviceId}`;
    await notifyStudent(
      e.student_id,
      'waitlist_offer',
      {
        date: formatDate(slots[0].start, e.locale, 'medium'),
        time: formatTime(slots[0].start, e.locale),
        service: t18n(svc[0]?.name, e.locale),
        expires: formatTime(hold.expiresAt, e.locale),
        offer_url: `${env.siteUrl}/${e.locale}/waitlist/offer/${e.id}?t=${encodeURIComponent(offerToken)}`,
      },
      { dedupe: `waitlist_offer:${e.id}:${outcome.bookingId}`, bookingId: outcome.bookingId, locale: e.locale },
    );
  }
  return offered;
}

export async function processWaitlistForSlot(serviceId: string, start: Date, _end: Date) {
  // A freed vehicle/instructor can serve other services too, so re-check every service for that day.
  const services = await sql<{ id: string }[]>`select id from services where is_active`;
  const date = toLocalDate(start);
  let total = 0;
  for (const s of [serviceId, ...services.map((x) => x.id).filter((id) => id !== serviceId)]) total += await processWaitlistForDate(s, date);
  return total;
}

export async function getOffer(entryId: string, token: string) {
  const rows = await sql<{
    id: string;
    status: string;
    offer_expires_at: Date | null;
    booking_id: string | null;
    starts_at: Date | null;
    ends_at: Date | null;
    booking_status: string | null;
    service_name: I18nText;
    transmission: Transmission;
  }[]>`
    select w.id, w.status, w.offer_expires_at, b.id as booking_id, b.starts_at, b.ends_at, b.status as booking_status,
      s.name as service_name, w.transmission
    from waiting_list_entries w
    join services s on s.id = w.service_id
    left join bookings b on b.id = w.offered_booking_id
    where w.id = ${entryId} and w.offer_token_hash = ${sha256(token)}
  `;
  return rows[0] ?? null;
}

/** Accepting confirms the held booking. Only the offered customer holds the slot, so no double confirmation is possible. */
export async function acceptOffer(entryId: string, token: string) {
  const settings = await getSettingsUncached();
  const res = await sql.begin(async (tx) => {
    await lockBookings(tx);
    const rows = await tx<{ id: string; offered_booking_id: string; offer_expires_at: Date }[]>`
      select id, offered_booking_id, offer_expires_at from waiting_list_entries
      where id = ${entryId} and offer_token_hash = ${sha256(token)} and status = 'offered'
      for update
    `;
    const e = rows[0];
    if (!e) throw new DomainError('offer_not_found');
    if (e.offer_expires_at.getTime() < Date.now()) throw new DomainError('offer_expired');
    const held = await tx<{ id: string; group_id: string }[]>`
      select id, group_id from bookings where id = ${e.offered_booking_id} and status = 'hold' for update
    `;
    if (!held.length) throw new DomainError('offer_expired');
    const manageToken = manageTokenFor(held[0].group_id, 1);
    const b = await tx<{ id: string }[]>`
      update bookings set status = ${settings.booking.autoConfirm ? 'confirmed' : 'pending'}, payment_method = 'on_site',
        hold_expires_at = null, confirmed_at = ${settings.booking.autoConfirm ? new Date() : null},
        manage_token_hash = ${sha256(manageToken)}
      where id = ${held[0].id}
      returning id
    `;
    await tx`update waiting_list_entries set status = 'booked' where id = ${e.id}`;
    await tx`insert into booking_events (booking_id, type, actor_role, data) values (${b[0].id}, 'confirmed', 'student', ${tx.json({ via: 'waitlist' })})`;
    return { bookingId: b[0].id, manageToken };
  });
  await notifyBookings([res.bookingId], settings.booking.autoConfirm ? 'booking_confirmed' : 'booking_pending').catch(() => {});
  await notifyNewBooking([res.bookingId]).catch(() => {});
  return res;
}

export async function declineOffer(entryId: string, token: string) {
  const rows = await sql<{ offered_booking_id: string | null; service_id: string; preferred_date: string }[]>`
    update waiting_list_entries set status = 'cancelled'
    where id = ${entryId} and offer_token_hash = ${sha256(token)} and status = 'offered'
    returning offered_booking_id, service_id, preferred_date
  `;
  if (!rows.length) throw new DomainError('offer_not_found');
  if (rows[0].offered_booking_id) await sql`update bookings set status = 'expired', hold_expires_at = now() where id = ${rows[0].offered_booking_id} and status = 'hold'`;
  await processWaitlistForDate(rows[0].service_id, rows[0].preferred_date);
}

/** Cron: expire unanswered offers and pass the slot to the next customer; expire past entries. */
export async function expireWaitlistOffers() {
  const expired = await sql<{ service_id: string; preferred_date: string; offered_booking_id: string | null }[]>`
    update waiting_list_entries set status = 'expired'
    where status = 'offered' and offer_expires_at < now()
    returning service_id, preferred_date, offered_booking_id
  `;
  for (const e of expired) {
    if (e.offered_booking_id) await sql`update bookings set status = 'expired' where id = ${e.offered_booking_id} and status = 'hold'`;
  }
  await sql`update waiting_list_entries set status = 'expired' where status = 'active' and preferred_date < (now() at time zone 'Asia/Tbilisi')::date`;
  const seen = new Set<string>();
  for (const e of expired) {
    const k = `${e.service_id}:${e.preferred_date}`;
    if (seen.has(k)) continue;
    seen.add(k);
    await processWaitlistForDate(e.service_id, e.preferred_date);
  }
  return expired.length;
}
