import 'server-only';
import type { Queryable } from '../db';
import type { PromoCodeRule, PromotionRule } from './engine';
import type { I18nText } from '@/lib/i18n-text';

export async function loadActivePromotions(db: Queryable): Promise<PromotionRule[]> {
  const rows = await db<{
    id: string;
    kind: PromotionRule['kind'];
    name: I18nText;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    combinable: boolean;
    priority: number;
    valid_from: Date | null;
    valid_until: Date | null;
    conditions: PromotionRule['conditions'];
  }[]>`
    select id, kind, name, discount_type, discount_value, combinable, priority, valid_from, valid_until, conditions
    from promotions
    where is_active and (valid_until is null or valid_until > now())
    order by priority desc
  `;
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    discountType: r.discount_type,
    discountValue: r.discount_value,
    combinable: r.combinable,
    priority: r.priority,
    validFrom: r.valid_from?.getTime() ?? null,
    validUntil: r.valid_until?.getTime() ?? null,
    conditions: r.conditions ?? {},
  }));
}

export type PromoValidation = { ok: true; rule: PromoCodeRule } | { ok: false; error: 'promo_invalid' | 'promo_expired' | 'promo_used_up' | 'promo_not_eligible' };

/** Validates a promo code for a (possibly unknown) student. Usage is counted per checkout. */
export async function validatePromoCode(db: Queryable, code: string, studentId: string | null): Promise<PromoValidation> {
  const rows = await db<{
    id: string;
    code: string;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    max_discount_tetri: number | null;
    min_order_tetri: number;
    combinable: boolean;
    service_ids: string[] | null;
    transmissions: string[] | null;
    valid_from: Date | null;
    valid_until: Date | null;
    max_uses: number | null;
    max_uses_per_student: number | null;
    uses_count: number;
    first_booking_only: boolean;
    is_active: boolean;
  }[]>`select * from promo_codes where code = ${code.trim()}`;
  const p = rows[0];
  if (!p || !p.is_active) return { ok: false, error: 'promo_invalid' };
  const now = Date.now();
  if ((p.valid_from && p.valid_from.getTime() > now) || (p.valid_until && p.valid_until.getTime() < now)) return { ok: false, error: 'promo_expired' };
  if (p.max_uses !== null && p.uses_count >= p.max_uses) return { ok: false, error: 'promo_used_up' };
  if (studentId) {
    if (p.max_uses_per_student !== null) {
      const used = await db<{ n: number }[]>`
        select count(distinct coalesce(b.group_id, b.id))::int as n
        from promo_code_redemptions r join bookings b on b.id = r.booking_id
        where r.promo_code_id = ${p.id} and r.student_id = ${studentId} and r.reversed_at is null
      `;
      if (used[0].n >= p.max_uses_per_student) return { ok: false, error: 'promo_used_up' };
    }
    if (p.first_booking_only) {
      const prior = await db<{ n: number }[]>`
        select count(*)::int as n from bookings where student_id = ${studentId} and status in ('confirmed', 'in_progress', 'completed', 'no_show')
      `;
      if (prior[0].n > 0) return { ok: false, error: 'promo_not_eligible' };
    }
  }
  return {
    ok: true,
    rule: {
      id: p.id,
      code: p.code,
      discountType: p.discount_type,
      discountValue: p.discount_value,
      maxDiscountTetri: p.max_discount_tetri,
      minOrderTetri: p.min_order_tetri,
      combinable: p.combinable,
      serviceIds: p.service_ids,
      transmissions: p.transmissions,
    },
  };
}

export async function completedLessonsCount(db: Queryable, studentId: string | null): Promise<number> {
  if (!studentId) return 0;
  const rows = await db<{ n: number }[]>`select count(*)::int as n from bookings where student_id = ${studentId} and status = 'completed'`;
  return rows[0].n;
}
