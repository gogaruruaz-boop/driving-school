'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { cancelBooking, createStaffBooking, reassignBooking, reassignmentOptions, rescheduleBooking, updateLessonStatus } from '@/server/booking/lifecycle';
import { recordManualPayment, recordRefund } from '@/server/payments/service';
import { notifyBookings } from '@/server/notifications/service';
import { phoneSchema } from '@/lib/validation/booking';
import { gelToTetri } from '@/lib/money';
import { isLocale } from '@/lib/locales';

const id = z.uuid();
const refresh = () => {
  revalidatePath('/[locale]/admin', 'layout');
};

export async function bookingStatusAction(bookingId: string, action: 'check_in' | 'start' | 'complete' | 'no_show' | 'confirm') {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    await updateLessonStatus(id.parse(bookingId), z.enum(['check_in', 'start', 'complete', 'no_show', 'confirm']).parse(action), { kind: 'staff', user });
    await audit(user, `booking.${action}`, 'booking', bookingId);
    refresh();
    return {};
  });
}

export async function staffCancelAction(bookingId: string, reason: string) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    await cancelBooking(id.parse(bookingId), { kind: 'staff', user }, z.string().max(500).parse(reason) || null);
    await audit(user, 'booking.cancel', 'booking', bookingId, { after: { reason } });
    refresh();
    return {};
  });
}

export async function staffRescheduleAction(input: { bookingId: string; start: string; vehicleId?: string | null; instructorId?: string | null }) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    const d = z.object({ bookingId: id, start: z.iso.datetime(), vehicleId: id.nullable().optional(), instructorId: id.nullable().optional() }).parse(input);
    const res = await rescheduleBooking({ bookingId: d.bookingId, newStart: Date.parse(d.start), actor: { kind: 'staff', user }, vehicleId: d.vehicleId, instructorId: d.instructorId });
    await audit(user, 'booking.reschedule', 'booking', d.bookingId, { after: d });
    refresh();
    return res;
  });
}

export async function reassignOptionsAction(bookingId: string) {
  return runAction(async () => {
    await requirePermission('bookings.manage');
    return reassignmentOptions(id.parse(bookingId));
  });
}

export async function staffReassignAction(input: { bookingId: string; vehicleId: string; instructorId: string }) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    const d = z.object({ bookingId: id, vehicleId: id, instructorId: id }).parse(input);
    const res = await reassignBooking(d.bookingId, { kind: 'staff', user }, { vehicleId: d.vehicleId, instructorId: d.instructorId });
    await audit(user, 'booking.reassign', 'booking', d.bookingId, { after: d });
    refresh();
    return res;
  });
}

export async function recordPaymentAction(input: { bookingId: string; method: string; amount: string; note?: string }) {
  return runAction(async () => {
    const user = await requirePermission('payments.record');
    const d = z.object({ bookingId: id, method: z.enum(['cash', 'card_on_site', 'bank_transfer']), amount: z.string(), note: z.string().max(300).optional() }).parse(input);
    const amount = gelToTetri(d.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new z.ZodError([{ code: 'custom', path: ['amount'], message: 'invalid', input: d.amount }]);
    const res = await recordManualPayment({ bookingId: d.bookingId, method: d.method, amountTetri: amount, note: d.note }, user);
    await audit(user, 'payment.record', 'payment', res.id, { after: { bookingId: d.bookingId, amount, method: d.method } });
    const b = await sql<{ student_id: string | null }[]>`select student_id from bookings where id = ${d.bookingId}`;
    if (b[0]?.student_id) {
      const { notifyStudent } = await import('@/server/notifications/service');
      const { formatMoney } = await import('@/lib/money');
      await notifyStudent(b[0].student_id, 'payment_confirmed', { amount: formatMoney(amount, 'ka'), payment_reference: res.reference }, { dedupe: `payment_confirmed:${res.id}` }).catch(() => {});
    }
    refresh();
    return res;
  });
}

export async function refundAction(input: { paymentId: string; amount: string; reason: string }) {
  return runAction(async () => {
    const user = await requirePermission('payments.refund');
    const d = z.object({ paymentId: id, amount: z.string(), reason: z.string().max(300) }).parse(input);
    const res = await recordRefund(d.paymentId, gelToTetri(d.amount), d.reason || null, user);
    await audit(user, 'payment.refund', 'payment', d.paymentId, { after: { amount: d.amount, reason: d.reason } });
    refresh();
    return res;
  });
}

export async function updateInternalNotesAction(bookingId: string, notes: string) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    await sql`update bookings set internal_notes = ${z.string().max(2000).parse(notes) || null} where id = ${id.parse(bookingId)}`;
    await audit(user, 'booking.notes', 'booking', bookingId);
    refresh();
    return {};
  });
}

export async function resendConfirmationAction(bookingId: string) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    id.parse(bookingId);
    const { manageTokenFor } = await import('@/server/booking/tokens');
    const { sha256 } = await import('@/server/auth/crypto');
    const rows = await sql<{ group_id: string; manage_token_version: number }[]>`select group_id, manage_token_version from bookings where id = ${bookingId}`;
    if (rows[0]?.group_id) {
      const token = manageTokenFor(rows[0].group_id, rows[0].manage_token_version);
      await sql`update bookings set manage_token_hash = ${sha256(token)} where group_id = ${rows[0].group_id}`;
    }
    await notifyBookings([bookingId], 'booking_confirmed', {});
    await audit(user, 'booking.resend', 'booking', bookingId);
    return {};
  });
}

const staffBookingSchema = z.object({
  serviceId: id,
  transmission: z.enum(['manual', 'automatic']),
  durationMinutes: z.coerce.number().int().min(15).max(480),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  vehicleId: id.optional().or(z.literal('')),
  instructorId: id.optional().or(z.literal('')),
  studentId: id.optional().or(z.literal('')),
  fullName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(200).optional(),
  source: z.enum(['admin', 'walk_in', 'phone']),
  price: z.string().optional(),
  notes: z.string().max(1000).optional(),
  internalNotes: z.string().max(2000).optional(),
  notify: z.boolean().optional(),
});

export async function createStaffBookingAction(raw: z.input<typeof staffBookingSchema>) {
  return runAction(async () => {
    const user = await requirePermission('bookings.manage');
    const d = staffBookingSchema.parse(raw);
    const l = await getLocale();
    const { localToUtc } = await import('@/lib/time');
    let student: { id: string } | { fullName: string; phone: string; email: string | null };
    if (d.studentId) student = { id: d.studentId };
    else {
      const phone = phoneSchema.parse(d.phone ?? '');
      if (!d.fullName || d.fullName.length < 2) throw new z.ZodError([{ code: 'custom', path: ['fullName'], message: 'name', input: d.fullName }]);
      student = { fullName: d.fullName, phone, email: d.email || null };
    }
    const res = await createStaffBooking(
      {
        serviceId: d.serviceId,
        transmission: d.transmission,
        durationMinutes: d.durationMinutes,
        start: localToUtc(d.date, d.time),
        vehicleId: d.vehicleId || null,
        instructorId: d.instructorId || null,
        student,
        source: d.source,
        priceTetri: d.price ? gelToTetri(d.price) : null,
        notes: d.notes,
        internalNotes: d.internalNotes,
        locale: isLocale(l) ? l : 'ka',
        notify: d.notify ?? true,
      },
      user,
    );
    await audit(user, 'booking.create_staff', 'booking', res.id, { after: { source: d.source } });
    refresh();
    return res;
  });
}

export async function searchStudentsAction(q: string) {
  return runAction(async () => {
    await requirePermission(['customers.view', 'bookings.manage']);
    const term = z.string().trim().min(2).max(60).parse(q);
    const digits = term.replace(/\D/g, '');
    return sql<{ id: string; full_name: string; phone: string }[]>`
      select id, full_name, phone from students
      where anonymized_at is null and (full_name ilike ${'%' + term + '%'} ${digits.length >= 3 ? sql`or phone like ${'%' + digits + '%'}` : sql``})
      order by full_name limit 8
    `;
  });
}
