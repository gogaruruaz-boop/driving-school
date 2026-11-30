import 'server-only';
import crypto from 'node:crypto';
import { sql, isExclusionViolation, type Tx, type Queryable } from '../db';
import { getSettingsUncached } from '../settings';
import { DomainError } from '../errors';
import { randomToken, sha256 } from '../auth/crypto';
import { randomCode } from '../students';
import { allocate, alternatives, findOptions, type AvailabilityContext, type SlotQuery, type Transmission } from './engine';
import { findDurationPrice, loadAvailabilityContext, studentAllocationHistory } from './context';
import { toLocalDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

/** Serializes all booking writes. Conflicts are additionally prevented by EXCLUDE constraints. */
export const BOOKING_LOCK_KEY = 7_420_001;

export async function lockBookings(tx: Tx) {
  await tx`select pg_advisory_xact_lock(${BOOKING_LOCK_KEY})`;
}

export async function expireStaleHolds(db: Queryable) {
  await db`
    update bookings set status = 'expired'
    where status = 'hold' and hold_expires_at <= now()
  `;
}

export async function uniqueBookingReference(db: Queryable): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const ref = `DS-${randomCode(6)}`;
    const rows = await db`select 1 from bookings where reference = ${ref}`;
    if (!rows.length) return ref;
  }
  throw new Error('Could not allocate a booking reference');
}

export interface HoldRequest {
  serviceId: string;
  transmission: Transmission;
  durationMinutes: number;
  vehicleId?: string | null;
  instructorId?: string | null;
  starts: number[]; // epoch ms
  studentId?: string | null;
  locale: Locale;
  source?: 'web' | 'portal' | 'campaign' | 'waitlist';
  utm?: Record<string, string> | null;
  /** Add to an existing checkout (multi-lesson booking). */
  groupId?: string | null;
  groupToken?: string | null;
  seriesRule?: { weeks: number } | null;
  holdMinutes?: number;
}

export interface SlotSuggestion {
  start: string;
  end: string;
}

export type HoldOutcome =
  | { start: string; ok: true; bookingId: string; reference: string; vehicleId: string; instructorId: string; locationId: string }
  | { start: string; ok: false; reason: 'unavailable'; sameTimeAnyResource: SlotSuggestion | null; alternatives: SlotSuggestion[] };

export interface HoldResult {
  groupId: string;
  groupToken: string;
  expiresAt: string;
  outcomes: HoldOutcome[];
}

function toSuggestion(s: { start: number; end: number }): SlotSuggestion {
  return { start: new Date(s.start).toISOString(), end: new Date(s.end).toISOString() };
}

export async function createHolds(req: HoldRequest): Promise<HoldResult> {
  const settings = await getSettingsUncached();
  const rules = settings.booking;
  if (!req.starts.length) throw new DomainError('no_slots_selected');

  return sql.begin(async (tx) => {
    await lockBookings(tx);
    await expireStaleHolds(tx);

    let groupId = req.groupId ?? null;
    let groupToken = req.groupToken ?? null;
    if (groupId) {
      const existing = await tx<{ n: number }[]>`
        select count(*)::int as n from bookings
        where group_id = ${groupId} and hold_token_hash = ${sha256(groupToken ?? '')} and status = 'hold'
      `;
      if (!existing[0].n) {
        groupId = null;
        groupToken = null;
      } else if (existing[0].n + req.starts.length > rules.maxLessonsPerCheckout) {
        throw new DomainError('too_many_lessons', { max: rules.maxLessonsPerCheckout });
      }
    }
    if (req.starts.length > rules.maxLessonsPerCheckout) throw new DomainError('too_many_lessons', { max: rules.maxLessonsPerCheckout });
    if (!groupId) {
      groupId = crypto.randomUUID();
      groupToken = randomToken(24);
    }

    const price = await findDurationPrice(tx, req.serviceId, req.transmission, req.durationMinutes);
    if (!price) throw new DomainError('invalid_duration');

    const sorted = [...req.starts].sort((a, b) => a - b);
    const ctx = await loadAvailabilityContext(tx, {
      serviceId: req.serviceId,
      fromLocal: toLocalDate(sorted[0]),
      toLocal: toLocalDate(sorted[sorted.length - 1]),
      rules,
    });
    const history = await studentAllocationHistory(tx, req.studentId ?? null);
    const query: SlotQuery = {
      transmission: req.transmission,
      durationMinutes: req.durationMinutes,
      vehicleId: req.vehicleId ?? null,
      instructorId: req.instructorId ?? null,
    };

    let seriesId: string | null = null;
    if (req.seriesRule && req.starts.length > 1) {
      const s = await tx<{ id: string }[]>`
        insert into booking_series (student_id, rule) values (${req.studentId ?? null}, ${tx.json(req.seriesRule)}) returning id
      `;
      seriesId = s[0].id;
    }

    const holdMinutes = req.holdMinutes ?? rules.holdMinutes;
    const expiresAt = new Date(Date.now() + holdMinutes * 60_000);
    const outcomes: HoldOutcome[] = [];

    for (const start of sorted) {
      const options = findOptions(ctx, query, start);
      const choice = allocate(ctx, options, start, history);
      if (!choice) {
        const alt = alternatives(ctx, query, start);
        outcomes.push({
          start: new Date(start).toISOString(),
          ok: false,
          reason: 'unavailable',
          sameTimeAnyResource: alt.sameTimeAnyResource ? toSuggestion(alt.sameTimeAnyResource) : null,
          alternatives: alt.nearby.map(toSuggestion),
        });
        continue;
      }
      const reference = await uniqueBookingReference(tx);
      const end = start + req.durationMinutes * 60_000;
      try {
        const rows = await tx<{ id: string }[]>`
          insert into bookings (
            reference, student_id, service_id, vehicle_id, instructor_id, location_id, transmission,
            starts_at, ends_at, buffer_minutes, status, price_tetri, total_tetri,
            hold_token_hash, hold_expires_at, group_id, series_id,
            vehicle_preference, instructor_preference, source, utm, locale, block_range
          ) values (
            ${reference}, ${req.studentId ?? null}, ${req.serviceId}, ${choice.vehicleId}, ${choice.instructorId}, ${choice.locationId},
            ${req.transmission}, ${new Date(start)}, ${new Date(end)}, ${rules.bufferMinutes}, 'hold', ${price.price_tetri}, ${price.price_tetri},
            ${sha256(groupToken!)}, ${expiresAt}, ${groupId}, ${seriesId},
            ${req.vehicleId ? 'specific' : 'any'}, ${req.instructorId ? 'specific' : 'any'}, ${req.source ?? 'web'},
            ${req.utm ? tx.json(req.utm) : null}, ${req.locale}, tstzrange(${new Date(start)}, ${new Date(end)})
          ) returning id
        `;
        ctx.reservations.push({
          id: rows[0].id,
          vehicleId: choice.vehicleId,
          instructorId: choice.instructorId,
          locationId: choice.locationId,
          studentId: req.studentId ?? null,
          start,
          end,
          blockEnd: end + rules.bufferMinutes * 60_000,
        });
        outcomes.push({
          start: new Date(start).toISOString(),
          ok: true,
          bookingId: rows[0].id,
          reference,
          vehicleId: choice.vehicleId,
          instructorId: choice.instructorId,
          locationId: choice.locationId,
        });
      } catch (err) {
        if (!isExclusionViolation(err)) throw err;
        // Should not happen under the advisory lock, but the constraint is the final guard.
        throw new DomainError('slot_taken');
      }
    }

    // Keep every hold in the checkout on the same expiry.
    await tx`update bookings set hold_expires_at = ${expiresAt} where group_id = ${groupId} and status = 'hold'`;
    return { groupId: groupId!, groupToken: groupToken!, expiresAt: expiresAt.toISOString(), outcomes };
  });
}

export async function releaseHolds(groupId: string, groupToken: string, bookingIds?: string[]) {
  await sql`
    update bookings set status = 'expired', hold_expires_at = now(), hold_token_hash = null
    where group_id = ${groupId} and hold_token_hash = ${sha256(groupToken)} and status = 'hold'
      ${bookingIds?.length ? sql`and id = any(${bookingIds}::uuid[])` : sql``}
  `;
}

export type { AvailabilityContext };
