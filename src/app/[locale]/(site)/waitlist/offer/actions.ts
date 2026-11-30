'use server';

import { z } from 'zod';
import { runAction } from '@/server/actions';
import { DomainError } from '@/server/errors';
import { rateLimitByIp } from '@/server/rate-limit';
import { acceptOffer, declineOffer } from '@/server/waitlist/service';

const input = z.object({ id: z.uuid(), token: z.string().min(10).max(200) });

export async function acceptOfferAction(id: string, token: string) {
  return runAction(async () => {
    if (!(await rateLimitByIp('waitlist-offer', 30, 3600))) throw new DomainError('rate_limited');
    const d = input.parse({ id, token });
    const res = await acceptOffer(d.id, d.token);
    return { manageToken: res.manageToken };
  });
}

export async function declineOfferAction(id: string, token: string) {
  return runAction(async () => {
    if (!(await rateLimitByIp('waitlist-offer', 30, 3600))) throw new DomainError('rate_limited');
    const d = input.parse({ id, token });
    await declineOffer(d.id, d.token);
    return {};
  });
}
