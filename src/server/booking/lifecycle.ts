import 'server-only';
import crypto from 'node:crypto';
import { sql, isExclusionViolation, type Tx } from '../db';
import { getSettingsUncached } from '../settings';
import { DomainError } from '../errors';
import { sha256 } from '../auth/crypto';
import { findOrCreateStudent } from '../students';
import { allocate, alternatives, findOptions, type SlotQuery, type Transmission } from './engine';
import { findDurationPrice, loadAvailabilityContext, studentAllocationHistory } from './context';
import { expireStaleHolds, lockBookings, uniqueBookingReference } from './holds';
import { toLocalDate } from '@/lib/time';
import type { CurrentUser } from '../auth/session';
import type { Locale } from '@/lib/locales';

export type Actor =
  | { kind: 'staff'; user: Pick<CurrentUser, 'id' | 'role'> }
  | { kind: 'student'; user: Pick<CurrentUser, 'id' | 'role'>; studentId: string }
  | { kind: 'token'; manageToken: string }
  | { kind: 'system' };

interface BookingRow {
  id: string;
  reference: string;
  student_id: string | null;
  service_id: string;
  vehicle_id: string;
  instructor_id: string;
  location_id: string;
  transmission: Transmission;
  starts_at: Date;
  ends_at: Date;
  duration_minutes: number;
  status: string;
  payment_method: string | null;
  package_purchase_id: string | null;
  vehicle_preference: 'any' | 'specific';
  instructor_preference: 'any' | 'specific';
  reschedule_count: number;
  manage_token_hash: string | null;
  group_id: string | null;
}

async function loadForUpdate(tx: Tx, bookingId: string): Promise<BookingRow> {
  const rows = await tx<BookingRow[]>`select * from bookings where id = ${bookingId} for update`;
  if (!rows.length) throw new DomainError('booking_not_found');
  return rows[0];
}

function assertActorCanAccess(b: BookingRow, actor: Actor) {
  if (actor.kind === 'staff' || actor.kind === 'system') return;
  if (actor.kind === 'student' && b.student_id === actor.studentId) return;
  if (actor.kind === 'token' && b.manage_token_hash && b.manage_token_hash === sha256(actor.manageToken)) return;
  throw new DomainError('booking_not_found');
}

function actorRole(actor: Actor): 'student' | 'staff' | 'system' {
  return actor.kind === 'staff' ? 'staff' : actor.kind === 'system' ? 'system' : 'student';
}

function actorId(actor: Actor): string | null {
  return actor.kind === 'staff' || actor.kind === 'student' ? actor.user.id : null;
}

async function event(tx: Tx, bookingId: string, type: string, actor: Actor, data: Record<string, unknown> = {}) {
  await tx`
    insert into booking_events (booking_id, type, actor_id, actor_role, data)
    values (${bookingId}, ${type}, ${actorId(actor)}, ${actorRole(actor)}, ${tx.json(data as never)})
  `;
}

/** Reverses package credit, gift certificate, promo and loyalty usage of a booking. */
async function reverseEntitlements(tx: Tx, b: BookingRow, restorePackage: boolean) {
  if (restorePackage && b.package_purchase_id) {
    const r = await tx`update package_redemptions set reversed_at = now() where booking_id = ${b.id} and reversed_at is null returning id`;
    if (r.length) {
      await tx`
        update package_purchases set lessons_used = greatest(lessons_used - 1, 0),
          status = case when status = 'exhausted' then 'active' else status end
        where id = ${b.package_purchase_id}
      `;
    }
  }
  const gifts = await tx<{ certificate_id: string; amount_tetri: number }[]>`
    update gift_certificate_redemptions set reversed_at = now()
    where booking_id = ${b.id} and reversed_at is null returning certificate_id, amount_tetri
  `;
  for (const g of gifts) {
    await tx`
      update gift_certificates set balance_tetri = least(balance_tetri + ${g.amount_tetri}, initial_tetri), status = 'active'
      where id = ${g.certificate_id}
    `;
  }
  await tx`update promo_code_redemptions set reversed_at = now() where booking_id = ${b.id} and reversed_at is null`;
  const redeemed = await tx<{ points: number }[]>`
    select coalesce(sum(points), 0)::int as points from loyalty_transactions where booking_id = ${b.id} and kind = 'redeem'
  `;
  if (redeemed[0].points < 0 && b.student_id) {
    await tx`insert into loyalty_transactions (student_id, points, kind, booking_id, note) values (${b.student_id}, ${-redeemed[0].points}, 'reverse', ${b.id}, 'cancellation')`;
    await tx`update students set loyalty_points = loyalty_points + ${-redeemed[0].points} where id = ${b.student_id}`;
  }
}

export interface CancelResult {
  late: boolean;
  freed: { serviceId: string; start: Date; end: Date };
}

export async function cancelBooking(bookingId: string, actor: Actor, reason?: string | null): Promise<CancelResult> {
  const settings = await getSettingsUncached();
  const rules = settings.booking;
  const result = await sql.begin(async (tx) => {
    await lockBookings(tx);
    const b = await loadForUpdate(tx, bookingId);
    assertActorCanAccess(b, actor);
    if (!['pending', 'confirmed', 'hold'].includes(b.status)) throw new DomainError('booking_not_cancellable');
    const hoursBefore = (b.starts_at.getTime() - Date.now()) / 3_600_000;
    const late = hoursBefore < rules.cancellationNoticeHours;
    if (actorRole(actor) === 'student') {
      if (!rules.allowStudentCancel) throw new DomainError('cancel_not_allowed');
      if (hoursBefore <= 0) throw new DomainError('booking_not_cancellable');
      if (late && !rules.allowLateCancellation) throw new DomainError('cancel_too_late', { hours: rules.cancellationNoticeHours });
    }
    await tx`
      update bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = ${actorId(actor)},
        cancelled_by_role = ${actorRole(actor)}, cancellation_reason = ${reason?.slice(0, 500) || null},
        late_cancellation = ${late}, needs_attention = false
      where id = ${b.id}
    `;
    // Late student cancellations keep the package lesson as used (policy); staff cancellations always restore it.
    await reverseEntitlements(tx, b, !(late && actorRole(actor) === 'student'));
    await event(tx, b.id, 'cancelled', actor, { reason: reason ?? null, late });
    return { late, freed: { serviceId: b.service_id, start: b.starts_at, end: b.ends_at } };
  });
  await afterChange([bookingId], 'booking_cancelled', result.freed);
  return result;
}

export interface RescheduleInput {
  bookingId: string;
  newStart: number;
  actor: Actor;
  /** Staff drag & drop onto a specific vehicle / instructor row. */
  vehicleId?: string | null;
  instructorId?: string | null;
}

export async function rescheduleBooking(input: RescheduleInput) {
  const settings = await getSettingsUncached();
  const rules = settings.booking;
  const res = await sql.begin(async (tx) => {
    await lockBookings(tx);
    await expireStaleHolds(tx);
    const b = await loadForUpdate(tx, input.bookingId);
    assertActorCanAccess(b, input.actor);
    if (!['pending', 'confirmed'].includes(b.status)) throw new DomainError('booking_not_reschedulable');
    const isStudent = actorRole(input.actor) === 'student';
    if (isStudent) {
      if (!rules.allowStudentReschedule) throw new DomainError('reschedule_not_allowed');
      if ((b.starts_at.getTime() - Date.now()) / 3_600_000 < rules.rescheduleNoticeHours) {
        throw new DomainError('reschedule_too_late', { hours: rules.rescheduleNoticeHours });
      }
      if (b.reschedule_count >= rules.maxReschedules) throw new DomainError('reschedule_limit', { max: rules.maxReschedules });
    }

    const ctx = await loadAvailabilityContext(tx, {
      serviceId: b.service_id,
      fromLocal: toLocalDate(input.newStart),
      toLocal: toLocalDate(input.newStart),
      rules,
    });
    const query: SlotQuery = {
      transmission: b.transmission,
      durationMinutes: b.duration_minutes,
      vehicleId: input.vehicleId ?? (b.vehicle_preference === 'specific' ? b.vehicle_id : null),
      instructorId: input.instructorId ?? (b.instructor_preference === 'specific' ? b.instructor_id : null),
      excludeReservationIds: [b.id],
      ignoreBookingWindow: !isStudent,
    };
    // Keep the current vehicle and instructor whenever they are free at the new time.
    const options = findOptions(ctx, query, input.newStart);
    const choice = allocate(
      { ...ctx, rules: { ...ctx.rules, vehicleAllocation: 'continuity', instructorAllocation: 'continuity' } },
      options,
      input.newStart,
      { lastVehicleId: b.vehicle_id, lastInstructorId: b.instructor_id },
    );
    if (!choice) {
      const alt = alternatives(ctx, query, input.newStart);
      throw new DomainError('slot_unavailable', {
        alternatives: alt.nearby.map((s) => ({ start: new Date(s.start).toISOString(), end: new Date(s.end).toISOString() })),
      });
    }
    const newEnd = input.newStart + b.duration_minutes * 60_000;
    try {
      await tx`
        update bookings set starts_at = ${new Date(input.newStart)}, ends_at = ${new Date(newEnd)},
          vehicle_id = ${choice.vehicleId}, instructor_id = ${choice.instructorId}, location_id = ${choice.locationId},
          reschedule_count = reschedule_count + ${isStudent ? 1 : 0}, needs_attention = false, attention_reason = null
        where id = ${b.id}
      `;
    } catch (err) {
      if (isExclusionViolation(err)) throw new DomainError('slot_unavailable', { alternatives: [] });
      throw err;
    }
    const vehicleChanged = choice.vehicleId !== b.vehicle_id;
    await event(tx, b.id, 'rescheduled', input.actor, {
      from: b.starts_at.toISOString(),
      to: new Date(input.newStart).toISOString(),
      vehicleChanged,
      instructorChanged: choice.instructorId !== b.instructor_id,
    });
    return { freed: { serviceId: b.service_id, start: b.starts_at, end: b.ends_at }, vehicleChanged };
  });
  await afterChange([input.bookingId], 'booking_rescheduled', res.freed);
  return res;
}

/** Explicit staff reassignment of vehicle and/or instructor at the same time slot. Never automatic. */
export async function reassignBooking(bookingId: string, actor: Actor, target: { vehicleId?: string | null; instructorId?: string | null }) {
  const settings = await getSettingsUncached();
  const changed = await sql.begin(async (tx) => {
    await lockBookings(tx);
    const b = await loadForUpdate(tx, bookingId);
    if (!['pending', 'confirmed', 'hold'].includes(b.status)) throw new DomainError('booking_not_reschedulable');
    const ctx = await loadAvailabilityContext(tx, {
      serviceId: b.service_id,
      fromLocal: toLocalDate(b.starts_at),
      toLocal: toLocalDate(b.starts_at),
      rules: settings.booking,
    });
    const options = findOptions(ctx, {
      transmission: b.transmission,
      durationMinutes: b.duration_minutes,
      vehicleId: target.vehicleId ?? b.vehicle_id,
      instructorId: target.instructorId ?? b.instructor_id,
      excludeReservationIds: [b.id],
      ignoreBookingWindow: true,
    }, b.starts_at.getTime());
    if (!options.length) throw new DomainError('resource_unavailable');
    const o = options[0];
    try {
      await tx`
        update bookings set vehicle_id = ${o.vehicleId}, instructor_id = ${o.instructorId},
          needs_attention = false, attention_reason = null
        where id = ${b.id}
      `;
    } catch (err) {
      if (isExclusionViolation(err)) throw new DomainError('resource_unavailable');
      throw err;
    }
    await event(tx, b.id, 'reassigned', actor, {
      fromVehicle: b.vehicle_id,
      toVehicle: o.vehicleId,
      fromInstructor: b.instructor_id,
      toInstructor: o.instructorId,
    });
    return { vehicle: o.vehicleId !== b.vehicle_id, instructor: o.instructorId !== b.instructor_id };
  });
  if (changed.vehicle) await afterChange([bookingId], 'vehicle_reassigned');
  if (changed.instructor) await afterChange([bookingId], 'instructor_reassigned');
  return changed;
}

/** Compatible vehicles that are free for an existing booking's time slot (for reassignment UIs). */
export async function reassignmentOptions(bookingId: string) {
  const settings = await getSettingsUncached();
  const rows = await sql<BookingRow[]>`select * from bookings where id = ${bookingId}`;
  const b = rows[0];
  if (!b) throw new DomainError('booking_not_found');
  const ctx = await loadAvailabilityContext(sql, {
    serviceId: b.service_id,
    fromLocal: toLocalDate(b.starts_at),
    toLocal: toLocalDate(b.starts_at),
    rules: { ...settings.booking, enforceInstructorVehicleAssignment: false },
  });
  const options = findOptions(ctx, {
    transmission: b.transmission,
    durationMinutes: b.duration_minutes,
    excludeReservationIds: [b.id],
    ignoreBookingWindow: true,
  }, b.starts_at.getTime());
  return {
    vehicleIds: [...new Set(options.map((o) => o.vehicleId))],
    instructorIds: [...new Set(options.map((o) => o.instructorId))],
    pairs: options,
  };
}

export type StatusAction = 'check_in' | 'start' | 'complete' | 'no_show' | 'confirm';

export async function updateLessonStatus(bookingId: string, action: StatusAction, actor: Actor, opts: { instructorId?: string | null } = {}) {
  const res = await sql.begin(async (tx) => {
    const b = await loadForUpdate(tx, bookingId);
    if (opts.instructorId && b.instructor_id !== opts.instructorId) throw new DomainError('booking_not_found');
    const now = Date.now();
    switch (action) {
      case 'confirm':
        if (b.status !== 'pending') throw new DomainError('invalid_status_transition');
        await tx`update bookings set status = 'confirmed', confirmed_at = now() where id = ${b.id}`;
        break;
      case 'check_in':
        if (!['confirmed', 'pending', 'in_progress'].includes(b.status)) throw new DomainError('invalid_status_transition');
        if (b.starts_at.getTime() - now > 12 * 3_600_000) throw new DomainError('checkin_too_early');
        await tx`update bookings set checked_in_at = coalesce(checked_in_at, now()), checked_in_by = coalesce(checked_in_by, ${actorId(actor)}) where id = ${b.id}`;
        break;
      case 'start':
        if (!['confirmed', 'pending'].includes(b.status)) throw new DomainError('invalid_status_transition');
        if (b.starts_at.getTime() - now > 2 * 3_600_000) throw new DomainError('checkin_too_early');
        await tx`update bookings set status = 'in_progress', started_at = now(), checked_in_at = coalesce(checked_in_at, now()), checked_in_by = coalesce(checked_in_by, ${actorId(actor)}) where id = ${b.id}`;
        break;
      case 'complete':
        if (!['in_progress', 'confirmed', 'pending'].includes(b.status)) throw new DomainError('invalid_status_transition');
        if (b.starts_at.getTime() > now) throw new DomainError('lesson_not_started');
        await tx`update bookings set status = 'completed', completed_at = now(), started_at = coalesce(started_at, starts_at) where id = ${b.id}`;
        break;
      case 'no_show':
        if (!['confirmed', 'pending'].includes(b.status)) throw new DomainError('invalid_status_transition');
        if (b.starts_at.getTime() > now) throw new DomainError('lesson_not_started');
        await tx`update bookings set status = 'no_show', no_show_at = now() where id = ${b.id}`;
        break;
    }
    await event(tx, b.id, action, actor);
    return b;
  });
  if (action === 'complete') {
    const { onLessonCompleted } = await import('../loyalty');
    await onLessonCompleted(bookingId).catch((err) => console.error('[loyalty]', err));
  }
  if (action === 'confirm') await afterChange([bookingId], 'booking_confirmed');
  return res;
}

export interface StaffBookingInput {
  serviceId: string;
  transmission: Transmission;
  durationMinutes: number;
  start: number;
  vehicleId?: string | null;
  instructorId?: string | null;
  student: { id: string } | { fullName: string; phone: string; email?: string | null };
  source: 'admin' | 'walk_in' | 'phone';
  priceTetri?: number | null;
  notes?: string | null;
  internalNotes?: string | null;
  locale: Locale;
  notify: boolean;
}

/** Manual / walk-in booking created by staff: confirmed immediately, conflict-checked. */
export async function createStaffBooking(input: StaffBookingInput, actor: { id: string; role: CurrentUser['role'] }) {
  const settings = await getSettingsUncached();
  const res = await sql.begin(async (tx) => {
    await lockBookings(tx);
    await expireStaleHolds(tx);
    const studentId =
      'id' in input.student
        ? input.student.id
        : (await findOrCreateStudent(tx, { ...input.student, locale: input.locale, source: input.source, createdBy: actor.id })).id;
    const price = await findDurationPrice(tx, input.serviceId, input.transmission, input.durationMinutes);
    if (!price && input.priceTetri == null) throw new DomainError('invalid_duration');
    const ctx = await loadAvailabilityContext(tx, {
      serviceId: input.serviceId,
      fromLocal: toLocalDate(input.start),
      toLocal: toLocalDate(input.start),
      rules: settings.booking,
    });
    const options = findOptions(ctx, {
      transmission: input.transmission,
      durationMinutes: input.durationMinutes,
      vehicleId: input.vehicleId ?? null,
      instructorId: input.instructorId ?? null,
      ignoreBookingWindow: true,
    }, input.start);
    const choice = allocate(ctx, options, input.start, await studentAllocationHistory(tx, studentId));
    if (!choice) {
      const alt = alternatives(ctx, { transmission: input.transmission, durationMinutes: input.durationMinutes, vehicleId: input.vehicleId, instructorId: input.instructorId, ignoreBookingWindow: true }, input.start);
      throw new DomainError('slot_unavailable', {
        alternatives: alt.nearby.map((s) => ({ start: new Date(s.start).toISOString(), end: new Date(s.end).toISOString() })),
      });
    }
    const amount = input.priceTetri ?? price!.price_tetri;
    const reference = await uniqueBookingReference(tx);
    const end = input.start + input.durationMinutes * 60_000;
    try {
      const rows = await tx<{ id: string }[]>`
        insert into bookings (reference, student_id, service_id, vehicle_id, instructor_id, location_id, transmission,
          starts_at, ends_at, buffer_minutes, status, price_tetri, total_tetri, payment_method, group_id,
          vehicle_preference, instructor_preference, source, locale, customer_notes, internal_notes, confirmed_at, created_by, block_range)
        values (${reference}, ${studentId}, ${input.serviceId}, ${choice.vehicleId}, ${choice.instructorId}, ${choice.locationId},
          ${input.transmission}, ${new Date(input.start)}, ${new Date(end)}, ${settings.booking.bufferMinutes}, 'confirmed',
          ${amount}, ${amount}, 'on_site', ${crypto.randomUUID()},
          ${input.vehicleId ? 'specific' : 'any'}, ${input.instructorId ? 'specific' : 'any'}, ${input.source}, ${input.locale},
          ${input.notes || null}, ${input.internalNotes || null}, now(), ${actor.id}, tstzrange(${new Date(input.start)}, ${new Date(end)}))
        returning id
      `;
      await tx`insert into booking_events (booking_id, type, actor_id, actor_role, data) values (${rows[0].id}, 'created_by_staff', ${actor.id}, 'staff', ${tx.json({ source: input.source })})`;
      return { id: rows[0].id, reference };
    } catch (err) {
      if (isExclusionViolation(err)) throw new DomainError('slot_unavailable', { alternatives: [] });
      throw err;
    }
  });
  if (input.notify) await afterChange([res.id], 'booking_confirmed');
  return res;
}

/**
 * After a vehicle/instructor/location exception is created, flag affected active bookings for staff.
 * Bookings are never changed automatically.
 */
export async function flagBookingsForException(exceptionId: string): Promise<number> {
  const rows = await sql<{ id: string }[]>`
    update bookings b set needs_attention = true,
      attention_reason = case e.resource_type when 'vehicle' then 'vehicle_unavailable' when 'instructor' then 'instructor_unavailable'
        when 'location' then 'location_unavailable' else 'business_closed' end
    from availability_exceptions e
    where e.id = ${exceptionId} and e.status = 'approved'
      and b.status in ('pending', 'confirmed', 'hold')
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(e.starts_at, e.ends_at, '[)')
      and (e.resource_type = 'business'
        or (e.resource_type = 'vehicle' and b.vehicle_id = e.resource_id)
        or (e.resource_type = 'instructor' and b.instructor_id = e.resource_id)
        or (e.resource_type = 'location' and b.location_id = e.resource_id))
    returning b.id
  `;
  if (rows.length) {
    const { notifyStaff } = await import('../notifications/service');
    await notifyStaff('booking_conflict', { count: String(rows.length) }, ['bookings.manage']).catch((e) => console.error(e));
  }
  return rows.length;
}

async function afterChange(bookingIds: string[], template: string, freed?: { serviceId: string; start: Date; end: Date }) {
  try {
    const { notifyBookings } = await import('../notifications/service');
    await notifyBookings(bookingIds, template);
  } catch (err) {
    console.error('[notifications]', err);
  }
  if (freed) {
    try {
      const { processWaitlistForSlot } = await import('../waitlist/service');
      await processWaitlistForSlot(freed.serviceId, freed.start, freed.end);
    } catch (err) {
      console.error('[waitlist]', err);
    }
  }
}

export { afterChange as runAfterChangeHooks };
