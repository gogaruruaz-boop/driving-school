'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { DomainError } from '@/server/errors';
import { rateLimitByIp } from '@/server/rate-limit';
import { giftBalance, startGiftPurchase } from '@/server/gifts';
import { startOnlinePayment } from '@/server/payments/service';
import { phoneSchema } from '@/lib/validation/booking';
import { gelToTetri } from '@/lib/money';
import { isLocale } from '@/lib/locales';

export async function checkGiftAction(code: string) {
  return runAction(async () => {
    if (!(await rateLimitByIp('gift-check', 20, 3600))) throw new DomainError('rate_limited');
    const g = await giftBalance(z.string().trim().min(4).max(40).parse(code));
    if (!g) throw new DomainError('gift_invalid');
    return { balance: g.balance_tetri, status: g.status, expiresAt: g.expires_at?.toISOString() ?? null };
  });
}

export async function buyGiftAction(raw: unknown) {
  return runAction(async () => {
    if (!(await rateLimitByIp('gift-buy', 5, 3600))) throw new DomainError('rate_limited');
    const d = z.object({ amount: z.string(), purchaserName: z.string().trim().min(2).max(120), purchaserPhone: phoneSchema, purchaserEmail: z.union([z.literal(''), z.email()]), recipientName: z.string().trim().max(120), message: z.string().trim().max(500) }).parse(raw);
    const l = await getLocale();
    const res = await startGiftPurchase({ amountTetri: gelToTetri(d.amount), purchaserName: d.purchaserName, purchaserPhone: d.purchaserPhone, purchaserEmail: d.purchaserEmail || null, recipientName: d.recipientName || null, message: d.message || null });
    return { redirectUrl: await startOnlinePayment(res.paymentId, isLocale(l) ? l : 'ka', null) };
  });
}
