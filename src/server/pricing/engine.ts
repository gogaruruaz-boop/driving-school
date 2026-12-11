/**
 * Pricing engine (pure). Produces a transparent list of price lines.
 *
 * Combination rule (documented for staff in the admin UI):
 *  - every eligible discount (automatic promotion or promo code) is either combinable or exclusive;
 *  - option A = the single largest exclusive discount; option B = the sum of all combinable discounts;
 *  - the customer receives the larger of A and B (never both), capped at the lesson price;
 *  - loyalty point redemption is applied afterwards, limited by `maxRedeemPercent`.
 */
import { isoWeekday, timeToMinutes, toLocalDate, toLocalTime } from '@/lib/time';
import type { I18nText } from '@/lib/i18n-text';

export type DiscountType = 'percent' | 'fixed';

export interface PromotionRule {
  id: string;
  kind: 'returning_customer' | 'off_peak' | 'last_minute' | 'seasonal';
  name: I18nText;
  discountType: DiscountType;
  discountValue: number; // percent (1..100) or tetri
  combinable: boolean;
  priority: number;
  validFrom: number | null;
  validUntil: number | null;
  conditions: {
    serviceIds?: string[];
    transmissions?: string[];
    minCompletedLessons?: number;
    weekdays?: number[];
    timeFrom?: string;
    timeTo?: string;
    maxHoursBefore?: number;
  };
}

export interface PromoCodeRule {
  id: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountTetri: number | null;
  minOrderTetri: number;
  combinable: boolean;
  serviceIds: string[] | null;
  transmissions: string[] | null;
}

export interface LessonPricingInput {
  basePriceTetri: number;
  serviceId: string;
  transmission: string;
  start: number;
}

export interface PricingContext {
  now: number;
  completedLessons: number;
  promotions: PromotionRule[];
  promo: PromoCodeRule | null;
  loyalty?: { pointsToRedeem: number; pointValueTetri: number; maxRedeemPercent: number; available: number } | null;
}

export type PriceLine =
  | { kind: 'base'; amount: number }
  | { kind: 'promotion'; id: string; name: I18nText; amount: number }
  | { kind: 'promo_code'; id: string; code: string; amount: number }
  | { kind: 'loyalty'; points: number; amount: number };

export interface LessonPrice {
  lines: PriceLine[];
  subtotal: number;
  discount: number;
  total: number;
  promoApplied: boolean;
  pointsRedeemed: number;
}

function discountAmount(type: DiscountType, value: number, base: number) {
  return type === 'percent' ? Math.round((base * value) / 100) : Math.min(value, base);
}

export function promotionApplies(p: PromotionRule, lesson: LessonPricingInput, ctx: PricingContext): boolean {
  if (p.validFrom && ctx.now < p.validFrom) return false;
  if (p.validUntil && ctx.now > p.validUntil) return false;
  const c = p.conditions ?? {};
  if (c.serviceIds?.length && !c.serviceIds.includes(lesson.serviceId)) return false;
  if (c.transmissions?.length && !c.transmissions.includes(lesson.transmission)) return false;
  switch (p.kind) {
    case 'returning_customer':
      return ctx.completedLessons >= Math.max(1, c.minCompletedLessons ?? 1);
    case 'off_peak': {
      const wd = isoWeekday(toLocalDate(lesson.start));
      if (c.weekdays?.length && !c.weekdays.includes(wd)) return false;
      const t = timeToMinutes(toLocalTime(lesson.start));
      if (c.timeFrom && t < timeToMinutes(c.timeFrom)) return false;
      if (c.timeTo && t >= timeToMinutes(c.timeTo)) return false;
      return true;
    }
    case 'last_minute': {
      const hours = (lesson.start - ctx.now) / 3_600_000;
      return hours >= 0 && hours <= (c.maxHoursBefore ?? 24);
    }
    case 'seasonal':
      return true;
  }
}

export function promoApplies(code: PromoCodeRule, lesson: LessonPricingInput): boolean {
  if (code.serviceIds?.length && !code.serviceIds.includes(lesson.serviceId)) return false;
  if (code.transmissions?.length && !code.transmissions.includes(lesson.transmission)) return false;
  return lesson.basePriceTetri >= code.minOrderTetri;
}

export function priceLesson(lesson: LessonPricingInput, ctx: PricingContext): LessonPrice {
  const base = lesson.basePriceTetri;
  type Candidate = { line: PriceLine & { amount: number }; combinable: boolean };
  const candidates: Candidate[] = [];

  for (const p of ctx.promotions) {
    if (!promotionApplies(p, lesson, ctx)) continue;
    const amount = discountAmount(p.discountType, p.discountValue, base);
    if (amount > 0) candidates.push({ line: { kind: 'promotion', id: p.id, name: p.name, amount }, combinable: p.combinable });
  }
  if (ctx.promo && promoApplies(ctx.promo, lesson)) {
    let amount = discountAmount(ctx.promo.discountType, ctx.promo.discountValue, base);
    if (ctx.promo.maxDiscountTetri) amount = Math.min(amount, ctx.promo.maxDiscountTetri);
    if (amount > 0) candidates.push({ line: { kind: 'promo_code', id: ctx.promo.id, code: ctx.promo.code, amount }, combinable: ctx.promo.combinable });
  }

  const exclusive = candidates.filter((c) => !c.combinable).sort((a, b) => b.line.amount - a.line.amount)[0];
  const combinable = candidates.filter((c) => c.combinable);
  const sumCombinable = combinable.reduce((s, c) => s + c.line.amount, 0);
  const chosen: Candidate[] = (exclusive?.line.amount ?? 0) >= sumCombinable && exclusive ? [exclusive] : combinable;

  let discount = 0;
  const lines: PriceLine[] = [{ kind: 'base', amount: base }];
  for (const c of chosen) {
    const amount = Math.min(c.line.amount, base - discount);
    if (amount <= 0) continue;
    discount += amount;
    lines.push({ ...c.line, amount: -amount } as PriceLine);
  }

  let pointsRedeemed = 0;
  if (ctx.loyalty && ctx.loyalty.pointsToRedeem > 0) {
    const remaining = base - discount;
    const maxByPercent = Math.floor((remaining * ctx.loyalty.maxRedeemPercent) / 100);
    const maxPoints = Math.min(ctx.loyalty.pointsToRedeem, ctx.loyalty.available, Math.floor(maxByPercent / ctx.loyalty.pointValueTetri));
    if (maxPoints > 0) {
      const amount = maxPoints * ctx.loyalty.pointValueTetri;
      pointsRedeemed = maxPoints;
      discount += amount;
      lines.push({ kind: 'loyalty', points: maxPoints, amount: -amount });
    }
  }

  return {
    lines,
    subtotal: base,
    discount,
    total: base - discount,
    promoApplied: lines.some((l) => l.kind === 'promo_code'),
    pointsRedeemed,
  };
}
