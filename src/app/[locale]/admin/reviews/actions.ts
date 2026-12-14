'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { moderateReview } from '@/server/reviews';

export async function moderateReviewAction(id: string, status: 'published' | 'rejected' | 'hidden', note?: string) {
  return runAction(async () => {
    const user = await requirePermission('reviews.moderate');
    await moderateReview(z.uuid().parse(id), z.enum(['published', 'rejected', 'hidden']).parse(status), note?.slice(0, 500) || null, user.id);
    await audit(user, `review.${status}`, 'review', id);
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}
