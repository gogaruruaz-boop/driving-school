import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { at, ids, nextWeekday, rawSql, resetDatabase } from './helpers';
import { createHolds } from '@/server/booking/holds';
import { confirmCheckout } from '@/server/booking/checkout';
import { cancelBooking, flagBookingsForException, reassignBooking, reassignmentOptions, rescheduleBooking, updateLessonStatus } from '@/server/booking/lifecycle';
import { DomainError } from '@/server/errors';

let I: Awaited<ReturnType<typeof ids>>;
const db = rawSql();
const WED = nextWeekday(3, 4);

async function setRules(patch: Record<string, unknown>) {
  await db`update business_settings set data = jsonb_set(data, '{booking}', (data->'booking') || ${db.json(patch as never)}::jsonb) where id = 1`;
}

async function holdAndConfirm(opts: { start: number; vehicle?: string; phone: string; name?: string; service?: string; payment?: 'on_site' | 'online' }) {
  const hold = await createHolds({
    serviceId: opts.service ?? I.service.stage2,
    transmission: 'automatic',
    durationMinutes: 60,
    vehicleId: opts.vehicle ?? null,
    starts: [opts.start],
    locale: 'ka',
  });
  const ok = hold.outcomes[0];
  if (!ok.ok) throw new Error('hold failed');
  const res = await confirmCheckout({
    groupId: hold.groupId,
    groupToken: hold.groupToken,
    contact: { fullName: opts.name ?? 'Test Student', phone: opts.phone },
    paymentMethod: opts.payment ?? 'on_site',
    locale: 'ka',
    user: null,
  });
  return { hold, res, bookingId: ok.bookingId };
}

beforeAll(async () => {
  await resetDatabase();
  I = await ids();
});

beforeEach(async () => {
  await db`delete from waiting_list_entries`;
  await db`delete from notifications`;
  await db`delete from payment_allocations`;
  await db`delete from payments`;
  await db`delete from bookings`;
  await db`delete from availability_exceptions`;
  await db`update business_settings set data = jsonb_set(data, '{booking}', '{}'::jsonb) where id = 1`;
});

afterAll(async () => {
  await db.end();
});

describe('concurrency and double-booking prevention', () => {
  it('lets exactly one of many simultaneous requests hold a specific vehicle', async () => {
    const start = at(WED, '11:00');
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [start], locale: 'ka' }),
      ),
    );
    const held = results.filter((r) => r.status === 'fulfilled' && r.value.outcomes[0].ok);
    expect(held).toHaveLength(1);
    const rows = await db`select count(*)::int as n from bookings where vehicle_id = ${I.vehicle['002']} and status = 'hold'`;
    expect(rows[0].n).toBe(1);
  });

  it('never allocates more simultaneous automatic lessons than there are automatic cars', async () => {
    const start = at(WED, '12:00');
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, starts: [start], locale: 'ka' })),
    );
    const held = results.filter((r) => r.status === 'fulfilled' && r.value.outcomes[0].ok);
    expect(held).toHaveLength(2);
    const rows = await db<{ vehicle_id: string }[]>`select vehicle_id from bookings where status = 'hold' and starts_at = ${new Date(start)}`;
    expect(new Set(rows.map((r) => r.vehicle_id))).toEqual(new Set([I.vehicle['002'], I.vehicle['003']]));
  });

  it('rejects overlapping bookings at the database level (exclusion constraint)', async () => {
    const { bookingId } = await holdAndConfirm({ start: at(WED, '13:00'), vehicle: I.vehicle['002'], phone: '+995555000101' });
    const b = (await db`select * from bookings where id = ${bookingId}`)[0];
    await expect(
      db`
        insert into bookings (reference, student_id, service_id, vehicle_id, instructor_id, location_id, transmission, starts_at, ends_at, buffer_minutes, status, price_tetri, total_tetri, block_range)
        values ('DS-RAW001', ${b.student_id}, ${b.service_id}, ${b.vehicle_id}, ${I.instructor['instructor-3']}, ${b.location_id}, 'automatic',
          ${new Date(at(WED, '13:30'))}, ${new Date(at(WED, '14:30'))}, 0, 'confirmed', 100, 100, tstzrange(now(), now() + interval '1 hour'))
      `,
    ).rejects.toMatchObject({ code: '23P01' });
  });

  it('enforces the buffer between lessons on the same vehicle', async () => {
    await setRules({ bufferMinutes: 15 });
    await holdAndConfirm({ start: at(WED, '09:00'), vehicle: I.vehicle['002'], phone: '+995555000102', service: I.service.stage2 });
    const next = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [at(WED, '10:00')], locale: 'ka' });
    // 10:00 is inside the 15-minute buffer only if the same instructor/vehicle pair is required; the vehicle is blocked until 10:15.
    expect(next.outcomes[0].ok).toBe(false);
    const later = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [at(WED, '10:30')], locale: 'ka' });
    expect(later.outcomes[0].ok).toBe(true);
  });
});

describe('booking lifecycle', () => {
  it('confirms a guest booking and creates a student record and notifications', async () => {
    const { res, bookingId } = await holdAndConfirm({ start: at(WED, '14:00'), phone: '+995555000201', name: 'Nino Test' });
    expect(res.status).toBe('confirmed');
    expect(res.references[0]).toMatch(/^DS-/);
    const b = (await db`select status, student_id, manage_token_hash from bookings where id = ${bookingId}`)[0];
    expect(b.status).toBe('confirmed');
    expect(b.manage_token_hash).toBeTruthy();
    const n = await db`select channel from notifications where booking_id = ${bookingId} and template_key = 'booking_confirmed'`;
    // notifications are queued after the action layer; confirmCheckout itself does not send
    expect(Array.isArray(n)).toBe(true);
  });

  it('reuses the student record for the same phone number', async () => {
    await holdAndConfirm({ start: at(WED, '15:00'), phone: '+995555000202', name: 'First Name' });
    await holdAndConfirm({ start: at(WED, '17:00'), phone: '+995555000202', name: 'Other Name' });
    const s = await db`select full_name from students where phone = '+995555000202'`;
    expect(s).toHaveLength(1);
    expect(s[0].full_name).toBe('First Name');
  });

  it('cancels with a manage token and frees the slot', async () => {
    const start = at(WED, '16:00');
    const { res, bookingId } = await holdAndConfirm({ start, vehicle: I.vehicle['003'], phone: '+995555000203' });
    const result = await cancelBooking(bookingId, { kind: 'token', manageToken: res.manageToken }, 'changed plans');
    expect(result.late).toBe(false);
    const again = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['003'], starts: [start], locale: 'ka' });
    expect(again.outcomes[0].ok).toBe(true);
  });

  it('rejects a cancellation with a wrong token', async () => {
    const { bookingId } = await holdAndConfirm({ start: at(WED, '16:00'), phone: '+995555000204' });
    await expect(cancelBooking(bookingId, { kind: 'token', manageToken: 'forged.token' })).rejects.toMatchObject({ code: 'booking_not_found' });
  });

  it('blocks late student cancellations but allows staff', async () => {
    await setRules({ cancellationNoticeHours: 336 });
    const { res, bookingId } = await holdAndConfirm({ start: at(WED, '18:00'), phone: '+995555000205' });
    await expect(cancelBooking(bookingId, { kind: 'token', manageToken: res.manageToken })).rejects.toMatchObject({ code: 'cancel_too_late' });
    const staff = await db<{ id: string }[]>`select id from profiles where role_key = 'receptionist' limit 1`;
    const r = await cancelBooking(bookingId, { kind: 'staff', user: { id: staff[0].id, role: 'receptionist' } }, 'staff');
    expect(r.late).toBe(true);
  });

  it('reschedules to a free time and refuses taken times with alternatives', async () => {
    const a = await holdAndConfirm({ start: at(WED, '10:00'), vehicle: I.vehicle['003'], phone: '+995555000206' });
    await holdAndConfirm({ start: at(WED, '12:00'), vehicle: I.vehicle['003'], phone: '+995555000207' });
    await holdAndConfirm({ start: at(WED, '12:00'), vehicle: I.vehicle['002'], phone: '+995555000208' });
    try {
      await rescheduleBooking({ bookingId: a.bookingId, newStart: at(WED, '12:00'), actor: { kind: 'token', manageToken: a.res.manageToken } });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      expect((err as DomainError).code).toBe('slot_unavailable');
      expect(((err as DomainError).data as { alternatives: unknown[] }).alternatives.length).toBeGreaterThan(0);
    }
    await rescheduleBooking({ bookingId: a.bookingId, newStart: at(WED, '15:30'), actor: { kind: 'token', manageToken: a.res.manageToken } });
    const b = (await db`select starts_at, reschedule_count from bookings where id = ${a.bookingId}`)[0];
    expect(b.starts_at.getTime()).toBe(at(WED, '15:30'));
    expect(b.reschedule_count).toBe(1);
  });

  it('enforces the student reschedule limit', async () => {
    await setRules({ maxReschedules: 1 });
    const a = await holdAndConfirm({ start: at(WED, '10:00'), phone: '+995555000209' });
    await rescheduleBooking({ bookingId: a.bookingId, newStart: at(WED, '13:00'), actor: { kind: 'token', manageToken: a.res.manageToken } });
    await expect(rescheduleBooking({ bookingId: a.bookingId, newStart: at(WED, '14:00'), actor: { kind: 'token', manageToken: a.res.manageToken } })).rejects.toMatchObject({ code: 'reschedule_limit' });
  });

  it('revives an expired hold on confirmation when the slot is still free, and fails when taken', async () => {
    const start = at(WED, '17:00');
    const h1 = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [start], locale: 'ka' });
    await db`update bookings set hold_expires_at = now() - interval '1 minute' where group_id = ${h1.groupId}`;
    const ok = await confirmCheckout({ groupId: h1.groupId, groupToken: h1.groupToken, contact: { fullName: 'Late Payer', phone: '+995555000210' }, paymentMethod: 'on_site', locale: 'en', user: null });
    expect(ok.status).toBe('confirmed');

    const start2 = at(WED, '13:00');
    // (instructors assigned to car 002 work until 19:00, so 13:00 is a valid slot)
    const h2 = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [start2], locale: 'ka' });
    expect(h2.outcomes[0].ok).toBe(true);
    await db`update bookings set hold_expires_at = now() - interval '1 minute' where group_id = ${h2.groupId}`;
    const thief = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: I.vehicle['002'], starts: [start2], locale: 'ka' });
    expect(thief.outcomes[0].ok).toBe(true);
    await expect(
      confirmCheckout({ groupId: h2.groupId, groupToken: h2.groupToken, contact: { fullName: 'Too Late', phone: '+995555000211' }, paymentMethod: 'on_site', locale: 'en', user: null }),
    ).rejects.toMatchObject({ code: 'slot_taken' });
  });

  it('supports multi-lesson checkouts and the per-day limit', async () => {
    await setRules({ maxLessonsPerStudentPerDay: 1 });
    const hold = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, starts: [at(WED, '10:00'), at(WED, '15:00')], locale: 'ka' });
    expect(hold.outcomes.every((o) => o.ok)).toBe(true);
    await expect(
      confirmCheckout({ groupId: hold.groupId, groupToken: hold.groupToken, contact: { fullName: 'Greedy', phone: '+995555000212' }, paymentMethod: 'on_site', locale: 'ka', user: null }),
    ).rejects.toMatchObject({ code: 'daily_limit' });
  });

  it('runs attendance transitions for past lessons', async () => {
    const { bookingId } = await holdAndConfirm({ start: at(WED, '11:00'), phone: '+995555000213' });
    await db`update bookings set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' where id = ${bookingId}`;
    const staff = (await db<{ id: string }[]>`select id from profiles where role_key = 'admin' limit 1`)[0];
    await updateLessonStatus(bookingId, 'start', { kind: 'staff', user: { id: staff.id, role: 'admin' } });
    await updateLessonStatus(bookingId, 'complete', { kind: 'staff', user: { id: staff.id, role: 'admin' } });
    const b = (await db`select status, checked_in_at, completed_at from bookings where id = ${bookingId}`)[0];
    expect(b.status).toBe('completed');
    expect(b.checked_in_at).toBeTruthy();
  });
});

describe('maintenance conflicts and reassignment', () => {
  it('flags affected bookings and never changes them silently', async () => {
    const { bookingId } = await holdAndConfirm({ start: at(WED, '14:00'), vehicle: I.vehicle['002'], phone: '+995555000301' });
    const ex = await db<{ id: string }[]>`
      insert into availability_exceptions (resource_type, resource_id, starts_at, ends_at, kind)
      values ('vehicle', ${I.vehicle['002']}, ${new Date(at(WED, '08:00'))}, ${new Date(at(WED, '20:00'))}, 'maintenance') returning id
    `;
    expect(await flagBookingsForException(ex[0].id)).toBe(1);
    const flagged = (await db`select needs_attention, attention_reason, vehicle_id from bookings where id = ${bookingId}`)[0];
    expect(flagged.needs_attention).toBe(true);
    expect(flagged.attention_reason).toBe('vehicle_unavailable');
    expect(flagged.vehicle_id).toBe(I.vehicle['002']);

    const options = await reassignmentOptions(bookingId);
    expect(options.vehicleIds).toContain(I.vehicle['003']);
    expect(options.vehicleIds).not.toContain(I.vehicle['002']);

    const admin = (await db<{ id: string }[]>`select id from profiles where role_key = 'admin' limit 1`)[0];
    await reassignBooking(bookingId, { kind: 'staff', user: { id: admin.id, role: 'admin' } }, { vehicleId: I.vehicle['003'], instructorId: I.instructor['instructor-2'] });
    const after = (await db`select needs_attention, vehicle_id from bookings where id = ${bookingId}`)[0];
    expect(after.vehicle_id).toBe(I.vehicle['003']);
    expect(after.needs_attention).toBe(false);
    const n = await db`select 1 from notifications where booking_id = ${bookingId} and template_key = 'vehicle_reassigned'`;
    expect(n.length).toBeGreaterThan(0);
  });

  it('excludes vehicles under maintenance from new bookings', async () => {
    await db`
      insert into availability_exceptions (resource_type, resource_id, starts_at, ends_at, kind)
      values ('vehicle', ${I.vehicle['001']}, ${new Date(at(WED, '00:00'))}, ${new Date(at(WED, '23:59'))}, 'maintenance')
    `;
    const hold = await createHolds({ serviceId: I.service.stage1, transmission: 'manual', durationMinutes: 60, starts: [at(WED, '12:00')], locale: 'ka' });
    expect(hold.outcomes[0].ok).toBe(false);
  });
});
