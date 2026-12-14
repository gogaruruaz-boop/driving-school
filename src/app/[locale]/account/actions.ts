'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { DomainError } from '@/server/errors';
import { sql } from '@/server/db';
import { cancelBooking, rescheduleBooking } from '@/server/booking/lifecycle';
import { startOnlinePackagePurchase } from '@/server/packages';
import { startOnlinePayment } from '@/server/payments/service';
import { exportCustomerData } from '@/server/crm';
import { notifyStaff } from '@/server/notifications/service';
import { audit } from '@/server/audit';
import { isLocale } from '@/lib/locales';

async function student() {
  const user = await requirePermission('student.portal');
  if (!user.studentId) throw new DomainError('not_found');
  return { user, studentId: user.studentId };
}
const done = () => revalidatePath('/[locale]/account', 'layout');

export async function cancelMyBookingAction(bookingId: string, reason: string) {
  return runAction(async () => {
    const { user, studentId } = await student();
    const res = await cancelBooking(z.uuid().parse(bookingId), { kind: 'student', user, studentId }, z.string().max(500).parse(reason) || null);
    done();
    return res;
  });
}

export async function rescheduleMyBookingAction(bookingId: string, start: string) {
  return runAction(async () => {
    const { user, studentId } = await student();
    await rescheduleBooking({ bookingId: z.uuid().parse(bookingId), newStart: Date.parse(z.iso.datetime().parse(start)), actor: { kind: 'student', user, studentId } });
    done();
    return {};
  });
}

export async function toggleFavoriteAction(targetType: 'vehicle' | 'instructor', targetId: string) {
  return runAction(async () => {
    const { studentId } = await student();
    const type = z.enum(['vehicle', 'instructor']).parse(targetType);
    const id = z.uuid().parse(targetId);
    const del = await sql`delete from favorites where student_id = ${studentId} and target_type = ${type} and target_id = ${id} returning 1`;
    if (!del.length) await sql`insert into favorites (student_id, target_type, target_id) values (${studentId}, ${type}, ${id})`;
    done();
    return { favorite: !del.length };
  });
}

export async function markNotificationsReadAction() {
  return runAction(async () => {
    const { studentId } = await student();
    await sql`update notifications set read_at = now() where student_id = ${studentId} and channel = 'in_app' and read_at is null`;
    done();
    return {};
  });
}

export async function updateMyPreferencesAction(raw: unknown) {
  return runAction(async () => {
    const { user, studentId } = await student();
    const d = z
      .object({ fullName: z.string().trim().min(2).max(120), locale: z.enum(['ka', 'en', 'ru']), preferredTransmission: z.enum(['', 'manual', 'automatic']), consentSms: z.boolean(), consentEmail: z.boolean(), consentWhatsapp: z.boolean(), consentTelegram: z.boolean(), consentMarketing: z.boolean() })
      .parse(raw);
    await sql`
      update students set full_name = ${d.fullName}, preferred_locale = ${d.locale}, preferred_transmission = ${d.preferredTransmission || null},
        consent_sms = ${d.consentSms}, consent_email = ${d.consentEmail}, consent_whatsapp = ${d.consentWhatsapp}, consent_telegram = ${d.consentTelegram}, consent_marketing = ${d.consentMarketing}
      where id = ${studentId}
    `;
    await sql`update profiles set full_name = ${d.fullName}, locale = ${d.locale} where id = ${user.id}`;
    done();
    return {};
  });
}

export async function exportMyDataAction() {
  return runAction(async () => {
    const { user, studentId } = await student();
    await sql`insert into data_requests (student_id, kind, status, completed_at) values (${studentId}, 'export', 'completed', now())`;
    await audit(user, 'privacy.export', 'student', studentId);
    return JSON.stringify(await exportCustomerData(studentId), null, 2);
  });
}

export async function requestDeletionAction(note: string) {
  return runAction(async () => {
    const { user, studentId } = await student();
    const open = await sql`select 1 from data_requests where student_id = ${studentId} and kind = 'deletion' and status = 'requested'`;
    if (!open.length) await sql`insert into data_requests (student_id, kind, note) values (${studentId}, 'deletion', ${z.string().max(500).parse(note) || null})`;
    await notifyStaff('booking_conflict', { count: '1' }, ['customers.delete'], `deletion-request:${studentId}`).catch(() => {});
    await audit(user, 'privacy.deletion_request', 'student', studentId);
    done();
    return {};
  });
}

export async function buyPackageAction(packageId: string) {
  return runAction(async () => {
    const { studentId } = await student();
    const l = await getLocale();
    const res = await startOnlinePackagePurchase(studentId, z.uuid().parse(packageId));
    const url = await startOnlinePayment(res.paymentId, isLocale(l) ? l : 'ka', null);
    return { redirectUrl: url };
  });
}
