'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { DomainError } from '@/server/errors';
import { updateLessonStatus } from '@/server/booking/lifecycle';
import { saveLessonFeedback, saveMockExamResult } from '@/server/training';
import { cancelTimeOffRequest, reportVehicleIssue, requestTimeOff } from '@/server/instructor';
import { t18n, type I18nText } from '@/lib/i18n-text';

const uuid = z.uuid();
const text = (max: number) => z.string().trim().max(max).transform((v) => v || null);

async function instructor() {
  const user = await requirePermission('instructor.portal');
  if (!user.instructorId) throw new DomainError('forbidden');
  return { user, instructorId: user.instructorId };
}

const refresh = () => revalidatePath('/[locale]/instructor', 'layout');

export async function lessonStatusAction(bookingId: string, action: 'check_in' | 'start' | 'complete' | 'no_show') {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    const a = z.enum(['check_in', 'start', 'complete', 'no_show']).parse(action);
    await updateLessonStatus(uuid.parse(bookingId), a, { kind: 'staff', user }, { instructorId });
    await audit(user, `booking.${a}`, 'booking', bookingId);
    refresh();
    return {};
  });
}

const feedbackSchema = z.object({
  bookingId: uuid,
  summary: text(2000),
  strengths: text(2000),
  improvements: text(2000),
  nextTopics: text(1000),
  readiness: z.enum(['not_ready', 'developing', 'nearly_ready', 'ready']).nullable(),
  visibleToStudent: z.boolean(),
  skills: z.array(z.object({ key: z.string().max(60), level: z.number().int().min(1).max(5), note: text(300) })).max(60),
});

export async function saveFeedbackAction(raw: z.input<typeof feedbackSchema>) {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    const d = feedbackSchema.parse(raw);
    const res = await saveLessonFeedback(d, { instructorId });
    await audit(user, 'feedback.save', 'booking', d.bookingId);
    refresh();
    return res;
  });
}

const examSchema = z.object({
  bookingId: uuid,
  durationMinutes: z.number().int().min(5).max(300).nullable(),
  outcome: z.enum(['ready', 'needs_practice', 'not_ready']),
  comment: text(2000),
  recommendedLessons: z.number().int().min(0).max(50),
  recommendedTopics: text(1000),
  mistakes: z.array(z.object({ key: z.string().max(60), count: z.number().int().min(1).max(50), note: text(300) })).max(100),
});

export async function saveMockExamAction(raw: z.input<typeof examSchema>) {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    const d = examSchema.parse(raw);
    const res = await saveMockExamResult(d, { instructorId });
    await audit(user, 'mock_exam.save', 'booking', d.bookingId, { after: { outcome: d.outcome } });
    refresh();
    return res;
  });
}

const issueSchema = z.object({
  vehicleId: uuid,
  bookingId: z.union([z.literal(''), uuid]).transform((v) => v || null),
  severity: z.enum(['info', 'minor', 'major', 'critical']),
  category: z.enum(['body', 'tyres', 'brakes', 'engine', 'lights', 'interior', 'cleanliness', 'fuel', 'other']),
  description: z.string().trim().min(3).max(2000),
  mileageKm: z.union([z.literal(''), z.coerce.number().int().min(0).max(2_000_000)]).transform((v) => (v === '' ? null : v)),
});

export async function reportIssueAction(raw: z.input<typeof issueSchema>) {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    const d = issueSchema.parse(raw);
    const id = await reportVehicleIssue(instructorId, user.id, d);
    await audit(user, 'vehicle.report_issue', 'vehicle', d.vehicleId, { after: { id, severity: d.severity } });
    refresh();
    return { id };
  });
}

const timeOffSchema = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  kind: z.enum(['vacation', 'sick_leave', 'unavailable', 'other']),
  reason: text(500),
});

export async function requestTimeOffAction(raw: z.input<typeof timeOffSchema>) {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    const d = timeOffSchema.parse(raw);
    if (d.to < d.from) throw new DomainError('validation');
    const name = await sql<{ display_name: I18nText }[]>`select display_name from instructors where id = ${instructorId}`;
    const id = await requestTimeOff(instructorId, user.id, { ...d, instructorName: t18n(name[0].display_name, 'ka') });
    await audit(user, 'exception.request', 'availability_exception', id, { after: d });
    refresh();
    return { id };
  });
}

export async function cancelTimeOffAction(id: string) {
  return runAction(async () => {
    const { user, instructorId } = await instructor();
    await cancelTimeOffRequest(instructorId, uuid.parse(id));
    await audit(user, 'exception.cancel_request', 'availability_exception', id);
    refresh();
    return {};
  });
}
