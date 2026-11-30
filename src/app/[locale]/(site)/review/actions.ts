'use server';

import { z } from 'zod';
import { runAction } from '@/server/actions';
import { DomainError } from '@/server/errors';
import { rateLimitByIp } from '@/server/rate-limit';
import { optionalUser } from '@/server/auth/guards';
import { reportReview, submitReview } from '@/server/reviews';
import { requestMeta } from '@/server/auth/session';
import { sha256 } from '@/server/auth/crypto';

const rating = z.number().int().min(1).max(5);

export async function submitReviewAction(raw: unknown) {
  return runAction(async () => {
    if (!(await rateLimitByIp('review', 10, 3600))) throw new DomainError('rate_limited');
    const d = z.object({ bookingId: z.uuid(), token: z.string().max(120).optional(), instructor: rating, cleanliness: rating, overall: rating, comment: z.string().trim().max(2000).optional(), displayName: z.string().trim().min(1).max(60) }).parse(raw);
    const user = await optionalUser();
    await submitReview({ ...d, comment: d.comment || null, studentId: d.token ? undefined : (user?.studentId ?? undefined) });
    return {};
  });
}

export async function reportReviewAction(reviewId: string, reason: string) {
  return runAction(async () => {
    if (!(await rateLimitByIp('review-report', 10, 3600))) throw new DomainError('rate_limited');
    const { ip } = await requestMeta();
    await reportReview(z.uuid().parse(reviewId), z.string().trim().min(3).max(500).parse(reason), sha256(ip ?? 'unknown'));
    return {};
  });
}
