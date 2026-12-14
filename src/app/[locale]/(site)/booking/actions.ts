'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { DomainError } from '@/server/errors';
import { rateLimitByIp } from '@/server/rate-limit';
import { optionalUser } from '@/server/auth/guards';
import { createHolds, releaseHolds } from '@/server/booking/holds';
import { computeQuote, confirmCheckout, getCheckoutItems } from '@/server/booking/checkout';
import { getSettingsUncached } from '@/server/settings';
import { sql } from '@/server/db';
import { notifyBookings, notifyNewBooking } from '@/server/notifications/service';
import { startOnlinePayment } from '@/server/payments/service';
import { joinWaitlist } from '@/server/waitlist/service';
import { checkoutRefSchema, confirmSchema, holdSchema, waitlistSchema } from '@/lib/validation/booking';
import { t18n } from '@/lib/i18n-text';
import { isLocale, type Locale } from '@/lib/locales';

async function currentLocale(): Promise<Locale> {
  const l = await getLocale();
  return isLocale(l) ? l : 'ka';
}

async function itemsView(groupId: string, groupToken: string, locale: Locale) {
  const items = await getCheckoutItems(sql, groupId, groupToken);
  return items
    .filter((i) => i.status === 'hold')
    .map((i) => ({
      id: i.id,
      reference: i.reference,
      start: i.startsAt.toISOString(),
      end: i.endsAt.toISOString(),
      durationMinutes: i.durationMinutes,
      priceTetri: i.priceTetri,
      service: t18n(i.serviceName, locale),
      vehicle: `${i.vehicleLabel} · #${i.vehicleCode}`,
      instructor: t18n(i.instructorName, locale),
      location: t18n(i.locationName, locale),
      holdExpiresAt: i.holdExpiresAt?.toISOString() ?? null,
    }));
}

export async function holdSlotsAction(raw: z.input<typeof holdSchema>) {
  return runAction(async () => {
    if (!(await rateLimitByIp('hold', 40, 600))) throw new DomainError('rate_limited');
    const input = holdSchema.parse(raw);
    const locale = await currentLocale();
    const user = await optionalUser();
    let starts = input.starts.map((s) => Date.parse(s));
    if (input.recurringWeeks && input.recurringWeeks > 1 && starts.length === 1) {
      starts = Array.from({ length: input.recurringWeeks }, (_, k) => starts[0] + k * 7 * 86_400_000);
    }
    const res = await createHolds({
      serviceId: input.serviceId,
      transmission: input.transmission,
      durationMinutes: input.durationMinutes,
      vehicleId: input.vehicleId ?? null,
      // The school assigns instructors unless it lets students choose them.
      instructorId: (await getSettingsUncached()).site.showInstructors ? (input.instructorId ?? null) : null,
      starts,
      studentId: user?.studentId ?? null,
      locale,
      source: 'web',
      utm: input.utm ?? null,
      groupId: input.groupId ?? null,
      groupToken: input.groupToken ?? null,
      seriesRule: input.recurringWeeks && input.recurringWeeks > 1 ? { weeks: input.recurringWeeks } : null,
    });
    return { ...res, items: await itemsView(res.groupId, res.groupToken, locale) };
  });
}

export async function releaseHoldAction(raw: { groupId: string; groupToken: string; bookingIds?: string[] }) {
  return runAction(async () => {
    const input = checkoutRefSchema.extend({ bookingIds: z.array(z.uuid()).max(20).optional() }).parse(raw);
    await releaseHolds(input.groupId, input.groupToken, input.bookingIds);
    return { items: await itemsView(input.groupId, input.groupToken, await currentLocale()) };
  });
}

export async function quoteAction(raw: { groupId: string; groupToken: string; promoCode?: string | null; loyaltyPoints?: number | null }) {
  return runAction(async () => {
    const input = checkoutRefSchema.extend({ promoCode: z.string().trim().max(40).nullable().optional(), loyaltyPoints: z.number().int().min(0).nullable().optional() }).parse(raw);
    const user = await optionalUser();
    const settings = await getSettingsUncached();
    const items = (await getCheckoutItems(sql, input.groupId, input.groupToken)).filter((i) => i.status === 'hold' || i.status === 'expired');
    if (!items.length) throw new DomainError('checkout_not_found');
    const q = await computeQuote(sql, items, { promoCode: input.promoCode, loyaltyPoints: input.loyaltyPoints, studentId: user?.studentId ?? null }, settings);
    return { items: q.items, subtotal: q.subtotal, discount: q.discount, total: q.total, promo: q.promo, pointsRedeemed: q.pointsRedeemed, depositTetri: q.depositTetri };
  });
}

export async function confirmBookingAction(raw: unknown) {
  return runAction(async () => {
    if (!(await rateLimitByIp('confirm', 15, 600))) throw new DomainError('rate_limited');
    const input = confirmSchema.parse(raw);
    const locale = await currentLocale();
    const user = await optionalUser();
    const res = await confirmCheckout({
      groupId: input.groupId,
      groupToken: input.groupToken,
      contact: input.contact,
      paymentMethod: input.paymentMethod,
      payDepositOnly: input.payDepositOnly,
      promoCode: input.promoCode,
      giftCode: input.giftCode,
      loyaltyPoints: input.loyaltyPoints,
      referralCode: input.referralCode,
      notes: input.notes,
      locale,
      consentMarketing: input.consentMarketing,
      user: user ? { id: user.id, studentId: user.studentId } : null,
    });
    if (res.status === 'awaiting_payment' && res.paymentId) {
      const redirectUrl = await startOnlinePayment(res.paymentId, locale, res.manageToken);
      return { ...res, redirectUrl };
    }
    await notifyBookings(res.bookingIds, res.status === 'confirmed' ? 'booking_confirmed' : 'booking_pending').catch((e) => console.error(e));
    await notifyNewBooking(res.bookingIds).catch((e) => console.error(e));
    return { ...res, redirectUrl: null as string | null };
  });
}

export async function joinWaitlistAction(raw: unknown) {
  return runAction(async () => {
    if (!(await rateLimitByIp('waitlist', 10, 3600))) throw new DomainError('rate_limited');
    const input = waitlistSchema.parse(raw);
    const user = await optionalUser();
    const res = await joinWaitlist({ ...input, locale: await currentLocale(), profileId: user?.id ?? null });
    return { id: res.id };
  });
}
