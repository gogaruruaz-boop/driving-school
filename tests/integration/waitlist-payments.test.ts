import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { at, ids, nextWeekday, rawSql, resetDatabase } from './helpers';
import { createHolds } from '@/server/booking/holds';
import { confirmCheckout } from '@/server/booking/checkout';
import { cancelBooking } from '@/server/booking/lifecycle';
import { acceptOffer, joinWaitlist } from '@/server/waitlist/service';
import { applyPaymentStatus, recordManualPayment, recordRefund } from '@/server/payments/service';
import { sha256 } from '@/server/auth/crypto';

let I: Awaited<ReturnType<typeof ids>>;
const db = rawSql();
const THU = nextWeekday(4, 4);

async function book(start: number, vehicle: string, phone: string, payment: 'on_site' | 'online' = 'on_site') {
  const hold = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, vehicleId: vehicle, starts: [start], locale: 'ka' });
  if (!hold.outcomes[0].ok) throw new Error('hold failed');
  const res = await confirmCheckout({ groupId: hold.groupId, groupToken: hold.groupToken, contact: { fullName: 'Student ' + phone.slice(-3), phone }, paymentMethod: payment, locale: 'ka', user: null });
  return { res, bookingId: hold.outcomes[0].bookingId };
}

beforeAll(async () => {
  await resetDatabase();
  I = await ids();
});

beforeEach(async () => {
  await db`delete from waiting_list_entries`;
  await db`delete from notifications`;
  await db`delete from refunds`;
  await db`delete from payment_allocations`;
  await db`delete from payments`;
  await db`delete from bookings`;
});

afterAll(async () => {
  await db.end();
});

describe('waiting list', () => {
  it('offers a freed slot to exactly one waiting customer, in order', async () => {
    const start = at(THU, '14:00');
    const a = await book(start, I.vehicle['002'], '+995555100001');
    await book(start, I.vehicle['003'], '+995555100002');
    // Fill every other automatic slot within the 14:00–15:00 window so only the freed one can be offered.
    const base = { serviceId: I.service.stage2, transmission: 'automatic' as const, durationMinutes: 60, preferredDate: THU, timeFrom: '14:00', timeTo: '15:00', locale: 'ka' as const };
    const w1 = await joinWaitlist({ ...base, contact: { fullName: 'Waiting One', phone: '+995555100011' } });
    const w2 = await joinWaitlist({ ...base, contact: { fullName: 'Waiting Two', phone: '+995555100012' } });
    let rows = await db`select status from waiting_list_entries order by created_at`;
    expect(rows.map((r) => r.status)).toEqual(['active', 'active']);

    await cancelBooking(a.bookingId, { kind: 'token', manageToken: a.res.manageToken });
    rows = await db`select id, status, offered_booking_id from waiting_list_entries order by created_at`;
    expect(rows.map((r) => r.status)).toEqual(['offered', 'active']);
    expect(rows[0].id).toBe(w1.id);

    // The offered slot is protected by a hold: nobody else can book it.
    const intruder = await createHolds({ serviceId: I.service.stage2, transmission: 'automatic', durationMinutes: 60, starts: [start], locale: 'ka' });
    expect(intruder.outcomes[0].ok).toBe(false);

    // Accept the offer using the token from the notification.
    const n = await db<{ body: string }[]>`select body from notifications where template_key = 'waitlist_offer' and channel = 'sms' limit 1`;
    const token = decodeURIComponent(/[?&]t=([^\s&]+)/.exec(n[0].body)![1]);
    expect(sha256(token)).toBeTruthy();
    const accepted = await acceptOffer(w1.id, token);
    const b = (await db`select status from bookings where id = ${accepted.bookingId}`)[0];
    expect(b.status).toBe('confirmed');
    const w2row = (await db`select status from waiting_list_entries where id = ${w2.id}`)[0];
    expect(w2row.status).toBe('active');
  });
});

describe('payments', () => {
  it('keeps online bookings on hold until the provider confirms, idempotently', async () => {
    const start = at(THU, '11:00');
    const { res, bookingId } = await book(start, I.vehicle['002'], '+995555200001', 'online');
    expect(res.status).toBe('awaiting_payment');
    expect(res.paymentId).toBeTruthy();
    let b = (await db`select status, payment_status from bookings where id = ${bookingId}`)[0];
    expect(b.status).toBe('hold');

    await applyPaymentStatus(res.paymentId!, 'succeeded', { test: true });
    await applyPaymentStatus(res.paymentId!, 'succeeded', { test: true }); // duplicate webhook
    b = (await db`select status, payment_status, paid_tetri, total_tetri from bookings where id = ${bookingId}`)[0];
    expect(b.status).toBe('confirmed');
    expect(b.payment_status).toBe('paid');
    expect(b.paid_tetri).toBe(b.total_tetri);
    const p = (await db`select status, is_test from payments where id = ${res.paymentId!}`)[0];
    expect(p.status).toBe('succeeded');
    expect(p.is_test).toBe(true);
    const events = await db`select count(*)::int as n from booking_events where booking_id = ${bookingId} and type = 'awaiting_payment'`;
    expect(events[0].n).toBe(1);
  });

  it('does not confirm bookings when the payment fails', async () => {
    const { res, bookingId } = await book(at(THU, '12:00'), I.vehicle['003'], '+995555200002', 'online');
    await applyPaymentStatus(res.paymentId!, 'failed', null);
    const b = (await db`select status, payment_status from bookings where id = ${bookingId}`)[0];
    expect(b.status).toBe('hold');
    expect(b.payment_status).toBe('unpaid');
  });

  it('records manual payments and partial refunds', async () => {
    const { bookingId } = await book(at(THU, '15:00'), I.vehicle['002'], '+995555200003');
    const staff = (await db<{ id: string }[]>`select id from profiles where role_key = 'accountant' limit 1`)[0];
    const total = (await db`select total_tetri from bookings where id = ${bookingId}`)[0].total_tetri as number;
    const pay = await recordManualPayment({ bookingId, method: 'cash', amountTetri: 2000 }, staff);
    let b = (await db`select payment_status, paid_tetri from bookings where id = ${bookingId}`)[0];
    expect(b.payment_status).toBe('partially_paid');
    await recordManualPayment({ bookingId, method: 'card_on_site', amountTetri: total - 2000 }, staff);
    b = (await db`select payment_status, paid_tetri from bookings where id = ${bookingId}`)[0];
    expect(b.payment_status).toBe('paid');
    await recordRefund(pay.id, 1000, 'goodwill', staff);
    b = (await db`select payment_status, paid_tetri, refunded_tetri from bookings where id = ${bookingId}`)[0];
    expect(b.payment_status).toBe('partially_refunded');
    expect(b.refunded_tetri).toBe(1000);
    await expect(recordRefund(pay.id, 5000, 'too much', staff)).rejects.toMatchObject({ code: 'invalid_amount' });
  });
});

describe('row level security', () => {
  it('lets a student read only their own bookings through the API roles', async () => {
    await book(at(THU, '16:00'), I.vehicle['002'], '+995555300001');
    const student = (await db<{ id: string; profile_id: string }[]>`select id, profile_id from students where profile_id is not null limit 1`)[0];
    await db`update bookings set student_id = ${student.id} where id = (select id from bookings limit 1)`;
    await book(at(THU, '17:00'), I.vehicle['003'], '+995555300002');
    const [own, all, anon] = await db.begin(async (tx) => {
      await tx`set local role authenticated`;
      await tx`select set_config('request.jwt.claim.sub', ${student.profile_id}, true)`;
      const own = await tx`select id, student_id from bookings`;
      await tx`reset role`;
      const all = await tx`select id from bookings`;
      await tx`set local role anon`;
      const anon = await tx`select id from bookings`;
      return [own, all, anon];
    });
    expect(all.length).toBe(2);
    expect(own.length).toBe(1);
    expect(own[0].student_id).toBe(student.id);
    expect(anon.length).toBe(0);
  });

  it('exposes public catalog data but no credentials to anonymous API users', async () => {
    const vehicles = await db.begin(async (tx) => {
      await tx`set local role anon`;
      return tx`select code from vehicles`;
    });
    const creds = await db
      .begin(async (tx) => {
        await tx`set local role anon`;
        return tx`select * from local_credentials`;
      })
      .catch((e: { code: string }) => e.code);
    expect(vehicles.length).toBe(3);
    expect(creds).toBe('42501');
  });
});
