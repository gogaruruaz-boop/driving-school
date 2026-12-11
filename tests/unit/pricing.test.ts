import { describe, expect, it } from 'vitest';
import { priceLesson, type PromotionRule, type PromoCodeRule } from '@/server/pricing/engine';
import { localToUtc } from '@/lib/time';
import { DURATIONS, FAQS, PACKAGES } from '../../scripts/seed-data';

const lesson = { basePriceTetri: 6000, serviceId: 's2', transmission: 'automatic', start: localToUtc('2030-01-08', '11:00') };
const base = { now: localToUtc('2030-01-01', '10:00'), completedLessons: 0, promotions: [] as PromotionRule[], promo: null as PromoCodeRule | null };

const promo = (o: Partial<PromotionRule>): PromotionRule => ({
  id: 'p', kind: 'seasonal', name: { en: 'Promo' }, discountType: 'percent', discountValue: 10, combinable: false, priority: 0, validFrom: null, validUntil: null, conditions: {}, ...o,
});
const code = (o: Partial<PromoCodeRule>): PromoCodeRule => ({
  id: 'c', code: 'WELCOME', discountType: 'fixed', discountValue: 500, maxDiscountTetri: null, minOrderTetri: 0, combinable: false, serviceIds: null, transmissions: null, ...o,
});

describe('pricing engine', () => {
  it('quotes the approved 40 GEL city route and 160 GEL four-route offer while keeping the ground at 45 GEL', () => {
    const city = DURATIONS.stage2[0];
    const ground = DURATIONS.stage1[0];
    const bundle = PACKAGES.find((item) => item.slug === 'city-four-routes')!;
    expect(priceLesson({ ...lesson, serviceId: 'stage2', basePriceTetri: city.price }, base).total).toBe(4000);
    expect(priceLesson({ ...lesson, serviceId: 'stage1', basePriceTetri: ground.price }, base).total).toBe(4500);
    expect(bundle.service).toBe('stage2');
    expect(bundle.lessons).toBe(4);
    expect(bundle.price).toBe(16000);
    expect(bundle.price).toBe(city.price * bundle.lessons);
    for (const description of Object.values(bundle.description)) expect(description).toContain('160 ₾');
    const priceFaq = FAQS.find(([question]) => question.ka === 'რა ღირს მართვის პრაქტიკა?');
    expect(priceFaq, 'the public cost FAQ must quote the same catalogue rates').toBeDefined();
    for (const answer of Object.values(priceFaq![1])) {
      for (const price of [ground.price, city.price, bundle.price]) expect(answer).toContain(`${price / 100} ₾`);
      expect(answer).not.toMatch(/\b(?:50|200) ₾/);
    }
  });

  it('returns the base price without discounts', () => {
    const p = priceLesson(lesson, base);
    expect(p.total).toBe(6000);
    expect(p.lines).toEqual([{ kind: 'base', amount: 6000 }]);
  });

  it('applies the best exclusive discount only', () => {
    const p = priceLesson(lesson, { ...base, promotions: [promo({ id: 'a', discountValue: 10 })], promo: code({ discountValue: 1000 }) });
    expect(p.total).toBe(5000);
    expect(p.lines.map((l) => l.kind)).toEqual(['base', 'promo_code']);
  });

  it('stacks combinable discounts when that is better for the customer', () => {
    const p = priceLesson(lesson, {
      ...base,
      promotions: [promo({ id: 'a', discountValue: 10, combinable: true }), promo({ id: 'b', discountValue: 5, combinable: true })],
      promo: code({ discountValue: 500 }),
    });
    expect(p.discount).toBe(900);
    expect(p.total).toBe(5100);
  });

  it('applies off-peak promotions only inside the configured window', () => {
    const offPeak = promo({ kind: 'off_peak', conditions: { weekdays: [2], timeFrom: '10:00', timeTo: '13:00' } });
    expect(priceLesson(lesson, { ...base, promotions: [offPeak] }).total).toBe(5400);
    expect(priceLesson({ ...lesson, start: localToUtc('2030-01-08', '15:00') }, { ...base, promotions: [offPeak] }).total).toBe(6000);
  });

  it('applies returning-customer discounts after completed lessons', () => {
    const r = promo({ kind: 'returning_customer', conditions: { minCompletedLessons: 3 } });
    expect(priceLesson(lesson, { ...base, promotions: [r], completedLessons: 2 }).total).toBe(6000);
    expect(priceLesson(lesson, { ...base, promotions: [r], completedLessons: 3 }).total).toBe(5400);
  });

  it('applies last-minute discounts only for real near-term availability', () => {
    const lm = promo({ kind: 'last_minute', conditions: { maxHoursBefore: 24 } });
    expect(priceLesson(lesson, { ...base, promotions: [lm] }).total).toBe(6000);
    expect(priceLesson(lesson, { ...base, now: localToUtc('2030-01-08', '08:00'), promotions: [lm] }).total).toBe(5400);
  });

  it('respects promo code service restrictions and caps', () => {
    expect(priceLesson(lesson, { ...base, promo: code({ serviceIds: ['other'] }) }).total).toBe(6000);
    expect(priceLesson(lesson, { ...base, promo: code({ discountType: 'percent', discountValue: 50, maxDiscountTetri: 1000 }) }).total).toBe(5000);
  });

  it('never discounts below zero', () => {
    expect(priceLesson(lesson, { ...base, promo: code({ discountValue: 999999 }) }).total).toBe(0);
  });

  it('limits loyalty redemption by percentage and balance', () => {
    const p = priceLesson(lesson, { ...base, loyalty: { pointsToRedeem: 1000, available: 1000, pointValueTetri: 10, maxRedeemPercent: 50 } });
    expect(p.pointsRedeemed).toBe(300);
    expect(p.total).toBe(3000);
  });
});
