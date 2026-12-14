'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { runAction } from '@/server/actions';
import { DomainError } from '@/server/errors';
import { rateLimitByIp } from '@/server/rate-limit';
import { cancelBooking, rescheduleBooking } from '@/server/booking/lifecycle';
import { resendManageLink } from '@/server/booking/manage';

const tokenSchema = z.string().min(20).max(120);

export async function cancelByTokenAction(raw: { token: string; bookingId: string; reason?: string }) {
  return runAction(async () => {
    if (!(await rateLimitByIp('manage', 30, 600))) throw new DomainError('rate_limited');
    const input = z.object({ token: tokenSchema, bookingId: z.uuid(), reason: z.string().max(500).optional() }).parse(raw);
    const res = await cancelBooking(input.bookingId, { kind: 'token', manageToken: input.token }, input.reason ?? null);
    revalidatePath('/[locale]/manage/[token]', 'page');
    return { late: res.late };
  });
}

export async function rescheduleByTokenAction(raw: { token: string; bookingId: string; start: string }) {
  return runAction(async () => {
    if (!(await rateLimitByIp('manage', 30, 600))) throw new DomainError('rate_limited');
    const input = z.object({ token: tokenSchema, bookingId: z.uuid(), start: z.iso.datetime() }).parse(raw);
    await rescheduleBooking({ bookingId: input.bookingId, newStart: Date.parse(input.start), actor: { kind: 'token', manageToken: input.token } });
    revalidatePath('/[locale]/manage/[token]', 'page');
    return {};
  });
}

export async function resendLinkAction(raw: { reference: string; phone: string }) {
  return runAction(async () => {
    if (!(await rateLimitByIp('resend-link', 5, 3600))) throw new DomainError('rate_limited');
    const input = z.object({ reference: z.string().trim().min(4).max(20), phone: z.string().trim().min(6).max(30) }).parse(raw);
    await resendManageLink(input.reference, input.phone);
    return {};
  });
}
