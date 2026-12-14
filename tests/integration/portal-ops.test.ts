import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { at, ids, nextWeekday, rawSql, resetDatabase } from './helpers';
import { createHolds } from '@/server/booking/holds';
import { confirmCheckout } from '@/server/booking/checkout';
import { checkinToken } from '@/server/booking/tokens';
import { saveLessonFeedback, saveMockExamResult } from '@/server/training';
import { instructorLessons, instructorStudents, requestTimeOff, studentHistoryForInstructor, reportVehicleIssue } from '@/server/instructor';
import { resolveCheckin } from '@/server/checkin';
import { sendReminders } from '@/server/jobs';
import { notifyNewBooking } from '@/server/notifications/service';
import { handleProviderCallback } from '@/server/payments/webhooks';
import { ROLE_PERMISSIONS, type Permission } from '@/lib/permissions';
import { DomainError } from '@/server/errors';

let I: Awaited<ReturnType<typeof ids>>;
const db = rawSql();
const THU = nextWeekday(4, 4);

async function book(service: string, start: number, phone: string, transmission: 'manual' | 'automatic' = 'automatic') {
  const hold = await createHolds({ serviceId: service, transmission, durationMinutes: 60, vehicleId: null, starts: [start], locale: 'ka' });
  if (!hold.outcomes[0].ok) throw new Error('hold failed');
  await confirmCheckout({ groupId: hold.groupId, groupToken: hold.groupToken, contact: { fullName: 'Student ' + phone.slice(-3), phone }, paymentMethod: 'on_site', locale: 'ka', user: null });
  const b = await db<{ id: string; reference: string; instructor_id: string; vehicle_id: string; student_id: string }[]>`
    select id, reference, instructor_id, vehicle_id, student_id from bookings where id = ${hold.outcomes[0].bookingId!}
  `;
  return b[0];
}

/** Moves a booking into the past and marks it completed (lessons can only be evaluated after they took place). */
async function complete(bookingId: string) {
  await db`update bookings set starts_at = now() - interval '3 hours', ends_at = now() - interval '2 hours', status = 'completed', completed_at = now() where id = ${bookingId}`;
}

const otherInstructor = (id: string) => Object.values(I.instructor).find((x) => x !== id)!;
const user = (perms: Permission[], instructorId: string | null = null) => ({ permissions: new Set(perms), instructorId });

beforeAll(async () => {
  await resetDatabase();
  I = await ids();
});

beforeEach(async () => {
  await db`delete from notifications`;
  await db`delete from payment_webhook_events`;
  await db`delete from vehicle_condition_reports`;
  await db`delete from availability_exceptions where resource_type = 'instructor'`;
  await db`delete from bookings`;
});

afterAll(async () => {
  await db.end();
});

describe('lesson feedback', () => {
  it('is only possible after the lesson started, and only for the assigned instructor', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100001');
    const input = { bookingId: b.id, summary: 'Good', strengths: null, improvements: 'Mirrors', nextTopics: null, readiness: 'developing' as const, visibleToStudent: true, skills: [{ key: 'mirrors', level: 3, note: null }] };
    await expect(saveLessonFeedback(input, { instructorId: b.instructor_id })).rejects.toMatchObject({ code: 'feedback_not_available' });
    await complete(b.id);
    await expect(saveLessonFeedback(input, { instructorId: otherInstructor(b.instructor_id) })).rejects.toMatchObject({ code: 'booking_not_found' });

    const skill = (await db<{ key: string }[]>`select key from skills order by sort_order limit 2`).map((r) => r.key);
    await saveLessonFeedback({ ...input, skills: [{ key: skill[0], level: 3, note: null }] }, { instructorId: b.instructor_id });
    // Saving again replaces (not duplicates) the assessments.
    await saveLessonFeedback({ ...input, skills: [{ key: skill[1], level: 4, note: null }] }, { instructorId: b.instructor_id });
    const rows = await db`select skill_key, level from skill_assessments where student_id = ${b.student_id}`;
    expect(rows).toEqual([{ skill_key: skill[1], level: 4 }]);
    expect((await db`select count(*)::int as n from lesson_feedback where booking_id = ${b.id}`)[0].n).toBe(1);
  });

  it('rejects unknown skills', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100002');
    await complete(b.id);
    await expect(
      saveLessonFeedback({ bookingId: b.id, summary: null, strengths: null, improvements: null, nextTopics: null, readiness: null, visibleToStudent: true, skills: [{ key: 'not_a_skill', level: 2, note: null }] }, { instructorId: null }),
    ).rejects.toBeInstanceOf(DomainError);
  });
});

describe('mock exam results', () => {
  it('counts mistakes by the configured severity and only for mock exam lessons', async () => {
    const lesson = await book(I.service.stage2, at(THU, '13:00'), '+995555100003');
    await complete(lesson.id);
    const base = { durationMinutes: 40, outcome: 'needs_practice' as const, comment: null, recommendedLessons: 2, recommendedTopics: null };
    await expect(saveMockExamResult({ ...base, bookingId: lesson.id, mistakes: [] }, { instructorId: null })).rejects.toMatchObject({ code: 'not_mock_exam' });

    const exam = await book(I.service.mock_exam, at(THU, '15:00'), '+995555100004');
    await complete(exam.id);
    const criteria = await db<{ key: string; severity: 'minor' | 'major' | 'critical' }[]>`select key, severity from mock_exam_criteria where is_active order by sort_order`;
    const minor = criteria.find((c) => c.severity === 'minor')!;
    const critical = criteria.find((c) => c.severity === 'critical')!;
    const res = await saveMockExamResult({ ...base, bookingId: exam.id, mistakes: [{ key: minor.key, count: 2, note: null }, { key: critical.key, count: 1, note: null }] }, { instructorId: exam.instructor_id });
    expect(res).toMatchObject({ minor: 2, major: 0, critical: 1 });
  });
});

describe('instructor data access', () => {
  it('shows an instructor only their own lessons and students', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100005');
    const other = otherInstructor(b.instructor_id);
    expect((await instructorLessons(b.instructor_id, THU, THU)).map((l) => l.id)).toContain(b.id);
    expect((await instructorLessons(other, THU, THU)).map((l) => l.id)).not.toContain(b.id);
    expect((await instructorStudents(b.instructor_id)).map((s) => s.id)).toContain(b.student_id);
    expect((await instructorStudents(other)).map((s) => s.id)).not.toContain(b.student_id);
    await expect(studentHistoryForInstructor(b.instructor_id, b.student_id)).resolves.toHaveProperty('student.id', b.student_id);
    await expect(studentHistoryForInstructor(other, b.student_id)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('accepts vehicle issue reports only for assigned cars', async () => {
    const assigned = await db<{ instructor_id: string; vehicle_id: string }[]>`select instructor_id, vehicle_id from instructor_vehicles limit 1`;
    const { instructor_id, vehicle_id } = assigned[0];
    const unassigned = await db<{ id: string }[]>`select id from vehicles where id not in (select vehicle_id from instructor_vehicles where instructor_id = ${instructor_id}) limit 1`;
    const profile = (await db<{ id: string }[]>`select id from profiles limit 1`)[0].id;
    const input = { vehicleId: vehicle_id, bookingId: null, severity: 'minor' as const, category: 'tyres', description: 'Low pressure', mileageKm: null };
    await expect(reportVehicleIssue(instructor_id, profile, input)).resolves.toBeTypeOf('string');
    if (unassigned.length) await expect(reportVehicleIssue(instructor_id, profile, { ...input, vehicleId: unassigned[0].id })).rejects.toMatchObject({ code: 'not_found' });
  });

  it('records time off as a request that does not block availability until approved', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100006');
    const profile = (await db<{ id: string }[]>`select id from profiles limit 1`)[0].id;
    await requestTimeOff(b.instructor_id, profile, { from: THU, to: THU, kind: 'vacation', reason: null, instructorName: 'Test' });
    const ex = await db`select status from availability_exceptions where resource_id = ${b.instructor_id}`;
    expect(ex).toEqual([{ status: 'requested' }]);
    // The existing booking is untouched.
    expect((await db`select status, needs_attention from bookings where id = ${b.id}`)[0]).toMatchObject({ needs_attention: false });
  });
});

describe('QR check-in', () => {
  it('requires staff authorization and resolves only signed codes or exact references', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100007');
    const token = checkinToken(b.reference);
    expect(await resolveCheckin(token, user(['bookings.manage']))).toMatchObject({ id: b.id });
    expect(await resolveCheckin(token, user(['checkin.perform'], b.instructor_id))).toMatchObject({ id: b.id });
    // Another instructor cannot see the lesson behind the code.
    expect(await resolveCheckin(token, user(['checkin.perform'], otherInstructor(b.instructor_id)))).toBeNull();
    // Tampered signature.
    expect(await resolveCheckin(`${b.reference}.AAAAAAAAAAAAAAAAAAAAAA`, user(['bookings.manage']))).toBeNull();
    expect(await resolveCheckin(b.reference, user(['bookings.manage']))).toMatchObject({ id: b.id });
    // The payload itself carries no personal data.
    expect(token.startsWith(b.reference)).toBe(true);
    expect(token).not.toMatch(/Student|\+995/);
  });
});

describe('scheduled jobs', () => {
  it('sends each lesson reminder once, and again after a reschedule', async () => {
    const b = await book(I.service.stage2, at(THU, '13:00'), '+995555100008');
    await db`update bookings set starts_at = now() + interval '20 hours', ends_at = now() + interval '21 hours' where id = ${b.id}`;
    await sendReminders();
    const count = async () => (await db<{ n: number }[]>`select count(*)::int as n from notifications where template_key = 'booking_reminder_24h' and booking_id = ${b.id}`)[0].n;
    const first = await count();
    expect(first).toBeGreaterThan(0);
    await sendReminders();
    expect(await count()).toBe(first);
    await db`update bookings set starts_at = now() + interval '22 hours', ends_at = now() + interval '23 hours' where id = ${b.id}`;
    await sendReminders();
    expect(await count()).toBe(first * 2);
  });
});

describe('new booking alerts', () => {
  const telegram = (chatId: string, locale = 'ru') =>
    db`update business_settings set data = jsonb_set(data, '{notifications}', coalesce(data->'notifications', '{}'::jsonb) || ${db.json({ adminTelegramChatId: chatId, adminTelegramLocale: locale })}) where id = 1`;
  afterAll(async () => {
    await telegram('', 'ka');
  });

  it('tells booking staff in the app, and nobody else outside it until Telegram is connected', async () => {
    await telegram('');
    const b = await book(I.service.stage2, at(THU, '15:00'), '+995555100021');
    await notifyNewBooking([b.id]);
    const rows = await db<{ channel: string; recipient_kind: string; body: string }[]>`select channel, recipient_kind, body from notifications where template_key = 'booking_new'`;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.channel === 'in_app' && r.recipient_kind === 'staff')).toBe(true);
    expect(rows[0].body).toContain(b.reference);
  });

  it('sends one Telegram message per booking to the connected owner chat, in the chosen language', async () => {
    await telegram('424242', 'ru');
    const b = await book(I.service.stage2, at(THU, '16:00'), '+995555100022');
    await notifyNewBooking([b.id]);
    await notifyNewBooking([b.id]);
    const rows = await db<{ to_address: string; locale: string; body: string }[]>`select to_address, locale, body from notifications where template_key = 'booking_new' and channel = 'telegram'`;
    expect(rows).toHaveLength(1);
    expect(rows[0].to_address).toBe('424242');
    expect(rows[0].locale).toBe('ru');
    expect(rows[0].body).toContain(b.reference);
    expect(rows[0].body).toContain('Student 022');
    expect(rows[0].body).toContain(`/ru/admin/bookings/${b.id}`);
  });
});

describe('payment webhooks', () => {
  it('stores each provider event once and ignores unknown payments', async () => {
    const event = { eventKey: 'order-1:completed:t1', payload: { body: { order_id: 'order-1' } }, signatureValid: false, providerOrderId: 'order-1', reference: 'PAY-NOPE' };
    await expect(handleProviderCallback('bog', event)).resolves.toEqual({ found: false });
    await handleProviderCallback('bog', event);
    const rows = await db`select event_key, error from payment_webhook_events`;
    expect(rows).toEqual([{ event_key: 'order-1:completed:t1', error: 'payment_not_found' }]);
  });
});

describe('role permissions', () => {
  it('keeps finance, settings and customer data away from roles that do not need them', () => {
    expect(ROLE_PERMISSIONS.instructor).not.toContain('customers.view');
    expect(ROLE_PERMISSIONS.instructor).not.toContain('bookings.manage');
    expect(ROLE_PERMISSIONS.student).toEqual(['student.portal']);
    expect(ROLE_PERMISSIONS.receptionist).not.toContain('finance.view');
    expect(ROLE_PERMISSIONS.receptionist).not.toContain('settings.manage');
    expect(ROLE_PERMISSIONS.accountant).not.toContain('bookings.manage');
    expect(ROLE_PERMISSIONS.admin).not.toContain('student.portal');
    expect(ROLE_PERMISSIONS.owner).toContain('users.manage');
  });

  it('matches the permissions seeded into the database', async () => {
    const rows = await db<{ role_key: string; permission_key: string }[]>`select role_key, permission_key from role_permissions`;
    for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
      expect(rows.filter((r) => r.role_key === role).map((r) => r.permission_key).sort()).toEqual([...perms].sort());
    }
  });
});
