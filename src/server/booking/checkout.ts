import 'server-only';
import { sql, isExclusionViolation, type Queryable, type Tx } from '../db';
import { getSettingsUncached } from '../settings';
import { DomainError } from '../errors';
import { sha256 } from '../auth/crypto';
import { manageTokenFor } from './tokens';
import { findOrCreateStudent } from '../students';
import { completedLessonsCount, loadActivePromotions, validatePromoCode } from '../pricing/load';
import { priceLesson, type PriceLine, type PromoCodeRule } from '../pricing/engine';
import { expireStaleHolds, lockBookings } from './holds';
import { toLocalDate } from '@/lib/time';
import type { I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';

export type PaymentChoice = 'on_site' | 'online' | 'package' | 'gift_certificate';

export interface CheckoutItem {
  id: string;
  reference: string;
  status: string;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  transmission: 'manual' | 'automatic';
  priceTetri: number;
  serviceId: string;
  serviceName: I18nText;
  vehicleId: string;
  vehicleLabel: string;
  vehicleCode: string;
  instructorId: string;
  instructorName: I18nText;
  locationName: I18nText;
  holdExpiresAt: Date | null;
}

export async function getCheckoutItems(db: Queryable, groupId: string, groupToken: string): Promise<CheckoutItem[]> {
  const rows = await db<{
    id: string;
    reference: string;
    status: string;
    starts_at: Date;
    ends_at: Date;
    duration_minutes: number;
    transmission: 'manual' | 'automatic';
    price_tetri: number;
    service_id: string;
    service_name: I18nText;
    vehicle_id: string;
    brand: string;
    model: string;
    year: number | null;
    code: string;
    instructor_id: string;
    instructor_name: I18nText;
    location_name: I18nText;
    hold_expires_at: Date | null;
  }[]>`
    select b.id, b.reference, b.status, b.starts_at, b.ends_at, b.duration_minutes, b.transmission, b.price_tetri,
      b.service_id, s.name as service_name, b.vehicle_id, v.brand, v.model, v.year, v.code,
      b.instructor_id, i.display_name as instructor_name, l.name as location_name, b.hold_expires_at
    from bookings b
    join services s on s.id = b.service_id
    join vehicles v on v.id = b.vehicle_id
    join instructors i on i.id = b.instructor_id
    join training_locations l on l.id = b.location_id
    where b.group_id = ${groupId} and b.hold_token_hash = ${sha256(groupToken)} and b.status in ('hold', 'expired')
    order by b.starts_at
  `;
  return rows.map((r) => ({
    id: r.id,
    reference: r.reference,
    status: r.status,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    durationMinutes: r.duration_minutes,
    transmission: r.transmission,
    priceTetri: r.price_tetri,
    serviceId: r.service_id,
    serviceName: r.service_name,
    vehicleId: r.vehicle_id,
    vehicleLabel: `${r.brand} ${r.model}${r.year ? ` ${r.year}` : ''}`,
    vehicleCode: r.code,
    instructorId: r.instructor_id,
    instructorName: r.instructor_name,
    locationName: r.location_name,
    holdExpiresAt: r.hold_expires_at,
  }));
}

export interface QuoteInput {
  promoCode?: string | null;
  loyaltyPoints?: number | null;
  studentId?: string | null;
}

export interface Quote {
  items: { id: string; lines: PriceLine[]; total: number }[];
  subtotal: number;
  discount: number;
  total: number;
  promo: { code: string; ok: boolean; error?: string } | null;
  pointsRedeemed: number;
  depositTetri: number;
}

async function availablePoints(db: Queryable, studentId: string | null) {
  if (!studentId) return 0;
  const r = await db<{ points: number }[]>`select coalesce(sum(points), 0)::int as points from loyalty_transactions where student_id = ${studentId}`;
  return r[0].points;
}

export async function computeQuote(db: Queryable, items: Pick<CheckoutItem, 'id' | 'priceTetri' | 'serviceId' | 'transmission' | 'startsAt'>[], input: QuoteInput, settings: BusinessSettings): Promise<Quote & { promoRule: PromoCodeRule | null }> {
  const studentId = input.studentId ?? null;
  const [promotions, completed] = await Promise.all([loadActivePromotions(db), completedLessonsCount(db, studentId)]);
  let promoRule: PromoCodeRule | null = null;
  let promo: Quote['promo'] = null;
  if (input.promoCode?.trim()) {
    const v = await validatePromoCode(db, input.promoCode, studentId);
    promo = v.ok ? { code: v.rule.code, ok: true } : { code: input.promoCode.trim(), ok: false, error: v.error };
    if (v.ok) promoRule = v.rule;
  }
  let pointsLeft = 0;
  if (settings.loyalty.enabled && input.loyaltyPoints && input.loyaltyPoints >= settings.loyalty.minRedeemPoints) {
    pointsLeft = Math.min(input.loyaltyPoints, await availablePoints(db, studentId));
  }
  const now = Date.now();
  const out: Quote['items'] = [];
  let subtotal = 0;
  let discount = 0;
  let pointsRedeemed = 0;
  items.forEach((item, idx) => {
    // Fixed-amount promo codes apply once per checkout (first lesson); percentage codes apply to every lesson.
    const promoForItem = promoRule && (promoRule.discountType === 'percent' || idx === 0) ? promoRule : null;
    const p = priceLesson(
      { basePriceTetri: item.priceTetri, serviceId: item.serviceId, transmission: item.transmission, start: item.startsAt.getTime() },
      {
        now,
        completedLessons: completed,
        promotions,
        promo: promoForItem,
        loyalty:
          pointsLeft > 0
            ? { pointsToRedeem: pointsLeft, available: pointsLeft, pointValueTetri: settings.loyalty.pointValueTetri, maxRedeemPercent: settings.loyalty.maxRedeemPercent }
            : null,
      },
    );
    pointsLeft -= p.pointsRedeemed;
    pointsRedeemed += p.pointsRedeemed;
    subtotal += p.subtotal;
    discount += p.discount;
    out.push({ id: item.id, lines: p.lines, total: p.total });
  });
  if (promo?.ok && !out.some((i) => i.lines.some((l) => l.kind === 'promo_code'))) {
    promo = { ...promo, ok: false, error: 'promo_not_eligible' };
    promoRule = null;
  }
  const total = subtotal - discount;
  const depositTetri = settings.payments.depositEnabled ? Math.round((total * settings.payments.depositPercent) / 100) : 0;
  return { items: out, subtotal, discount, total, promo, pointsRedeemed, depositTetri, promoRule };
}

export interface ConfirmInput {
  groupId: string;
  groupToken: string;
  contact: { fullName: string; phone: string; email?: string | null };
  paymentMethod: PaymentChoice;
  payDepositOnly?: boolean;
  promoCode?: string | null;
  giftCode?: string | null;
  loyaltyPoints?: number | null;
  referralCode?: string | null;
  notes?: string | null;
  locale: Locale;
  consentMarketing?: boolean;
  user: { id: string; studentId: string | null } | null;
}

export interface ConfirmResult {
  groupId: string;
  references: string[];
  bookingIds: string[];
  manageToken: string;
  status: 'confirmed' | 'pending' | 'awaiting_payment';
  paymentId: string | null;
  totalTetri: number;
}

/** Revives our own expired holds when nobody else took the slot meanwhile. */
async function reviveHolds(tx: Tx, ids: string[], expiresAt: Date) {
  const lost: string[] = [];
  for (const id of ids) {
    try {
      await tx.savepoint(async (sp) => {
        await sp`update bookings set status = 'hold', hold_expires_at = ${expiresAt} where id = ${id}`;
      });
    } catch (err) {
      if (isExclusionViolation(err)) lost.push(id);
      else throw err;
    }
  }
  return lost;
}

export { checkinToken, verifyCheckinToken, manageTokenFor } from './tokens';

export async function confirmCheckout(input: ConfirmInput): Promise<ConfirmResult> {
  const settings = await getSettingsUncached();
  const rules = settings.booking;

  return sql.begin(async (tx) => {
    await lockBookings(tx);
    await expireStaleHolds(tx);

    const items = await getCheckoutItems(tx, input.groupId, input.groupToken);
    if (!items.length) throw new DomainError('checkout_not_found');
    const manageToken = manageTokenFor(input.groupId, 1);

    const holdMinutes = input.paymentMethod === 'online' ? rules.onlinePaymentHoldMinutes : rules.holdMinutes;
    const expired = items.filter((i) => i.status === 'expired').map((i) => i.id);
    if (expired.length) {
      const lost = await reviveHolds(tx, expired, new Date(Date.now() + holdMinutes * 60_000));
      if (lost.length) {
        throw new DomainError('slot_taken', { references: items.filter((i) => lost.includes(i.id)).map((i) => i.reference) });
      }
    }
    // Lessons must still respect the minimum lead time at the moment of confirmation.
    if (items.some((i) => i.startsAt.getTime() < Date.now() + Math.min(rules.minLeadMinutes, 60) * 60_000)) {
      throw new DomainError('slot_too_soon');
    }

    const student = await findOrCreateStudent(tx, {
      fullName: input.contact.fullName,
      phone: input.contact.phone,
      email: input.contact.email,
      locale: input.locale,
      profileId: input.user?.id ?? null,
      source: 'web',
      consentMarketing: input.consentMarketing,
    });
    if (input.user?.studentId && input.user.studentId !== student.id) {
      // Logged-in student booking with a different phone: keep the booking on their own record.
      student.id = input.user.studentId;
    }

    // Per-day limit across existing and new lessons.
    const perDay = new Map<string, number>();
    for (const i of items) perDay.set(toLocalDate(i.startsAt), (perDay.get(toLocalDate(i.startsAt)) ?? 0) + 1);
    for (const [date, count] of perDay) {
      const existing = await tx<{ n: number }[]>`
        select count(*)::int as n from bookings
        where student_id = ${student.id} and status in ('pending', 'confirmed', 'in_progress')
          and (starts_at at time zone 'Asia/Tbilisi')::date = ${date}::date
          and group_id is distinct from ${input.groupId}
      `;
      if (existing[0].n + count > rules.maxLessonsPerStudentPerDay) {
        throw new DomainError('daily_limit', { date, max: rules.maxLessonsPerStudentPerDay });
      }
    }

    const quote = await computeQuote(tx, items, { promoCode: input.promoCode, loyaltyPoints: input.loyaltyPoints, studentId: student.id }, settings);
    if (input.promoCode && !quote.promo?.ok) throw new DomainError(quote.promo?.error ?? 'promo_invalid');

    // Payment method eligibility.
    let status: 'confirmed' | 'pending' | 'hold' = rules.autoConfirm ? 'confirmed' : 'pending';
    let paymentStatus: 'unpaid' | 'paid' | 'partially_paid' = 'unpaid';
    const covered = new Map<string, number>();
    let packagePurchaseId: string | null = null;
    let packageUnitTetri = 0;

    switch (input.paymentMethod) {
      case 'on_site':
        if (!settings.payments.onSite) throw new DomainError('payment_method_unavailable');
        break;
      case 'online': {
        if (!settings.payments.online) throw new DomainError('payment_method_unavailable');
        status = 'hold'; // stays reserved until the provider confirms the payment
        break;
      }
      case 'package': {
        if (!settings.payments.packages || !input.user?.studentId) throw new DomainError('package_unavailable');
        const svc = items[0];
        const pkg = await tx<{ id: string; remaining: number; price_tetri: number; lessons_total: number }[]>`
          select pp.id, (pp.lessons_total - pp.lessons_used) as remaining, pp.price_tetri, pp.lessons_total
          from package_purchases pp join lesson_packages lp on lp.id = pp.package_id
          where pp.student_id = ${student.id} and pp.status = 'active'
            and (pp.expires_at is null or pp.expires_at > now())
            and (lp.service_id is null or lp.service_id = ${svc.serviceId})
            and (lp.transmission is null or lp.transmission = ${svc.transmission})
            and lp.duration_minutes = ${svc.durationMinutes}
            and pp.lessons_total - pp.lessons_used >= ${items.length}
          order by pp.expires_at nulls last limit 1
          for update of pp
        `;
        if (!pkg.length || items.some((i) => i.serviceId !== svc.serviceId || i.durationMinutes !== svc.durationMinutes)) {
          throw new DomainError('package_unavailable');
        }
        packagePurchaseId = pkg[0].id;
        paymentStatus = 'paid';
        packageUnitTetri = Math.round(pkg[0].price_tetri / pkg[0].lessons_total);
        for (const i of quote.items) covered.set(i.id, packageUnitTetri);
        break;
      }
      case 'gift_certificate': {
        if (!settings.payments.giftCertificates || !input.giftCode) throw new DomainError('gift_invalid');
        const cert = await tx<{ id: string; balance_tetri: number }[]>`
          select id, balance_tetri from gift_certificates
          where code = ${input.giftCode.trim().toUpperCase()} and status = 'active' and (expires_at is null or expires_at > now())
          for update
        `;
        if (!cert.length || cert[0].balance_tetri <= 0) throw new DomainError('gift_invalid');
        let balance = cert[0].balance_tetri;
        for (const i of quote.items) {
          const use = Math.min(balance, i.total);
          if (use > 0) {
            covered.set(i.id, use);
            balance -= use;
            await tx`insert into gift_certificate_redemptions (certificate_id, booking_id, amount_tetri) values (${cert[0].id}, ${i.id}, ${use})`;
          }
        }
        await tx`
          update gift_certificates set balance_tetri = ${balance}, status = ${balance === 0 ? 'redeemed' : 'active'} where id = ${cert[0].id}
        `;
        break;
      }
    }

    const references: string[] = [];
    for (const item of items) {
      const quoted = quote.items.find((x) => x.id === item.id)!;
      // Lessons paid with a package carry the package's per-lesson value (for accurate revenue attribution).
      const q = packagePurchaseId ? { ...quoted, total: packageUnitTetri, lines: [{ kind: 'base' as const, amount: packageUnitTetri }] } : quoted;
      const paid = covered.get(item.id) ?? 0;
      const ps = input.paymentMethod === 'package' ? 'paid' : paid >= q.total && q.total > 0 ? 'paid' : paid > 0 ? 'partially_paid' : q.total === 0 ? 'paid' : paymentStatus;
      await tx`
        update bookings set
          student_id = ${student.id},
          status = ${status},
          payment_status = ${ps},
          payment_method = ${input.paymentMethod},
          discount_tetri = ${Math.max(0, item.priceTetri - q.total)},
          total_tetri = ${q.total},
          paid_tetri = ${paid},
          deposit_tetri = ${input.paymentMethod === 'online' && input.payDepositOnly ? Math.round((q.total * settings.payments.depositPercent) / 100) : 0},
          pricing = ${tx.json({ lines: q.lines } as never)},
          promo_code_id = ${quote.items.find((x) => x.id === item.id)!.lines.some((l) => l.kind === 'promo_code') ? quote.promoRule?.id ?? null : null},
          package_purchase_id = ${packagePurchaseId},
          manage_token_hash = ${sha256(manageToken)},
          customer_notes = ${input.notes?.slice(0, 1000) || null},
          locale = ${input.locale},
          hold_expires_at = ${status === 'hold' ? new Date(Date.now() + rules.onlinePaymentHoldMinutes * 60_000) : null},
          confirmed_at = ${status === 'confirmed' ? new Date() : null}
        where id = ${item.id}
      `;
      if (packagePurchaseId) {
        await tx`insert into package_redemptions (purchase_id, booking_id) values (${packagePurchaseId}, ${item.id})`;
      }
      if (quote.promoRule && q.lines.some((l) => l.kind === 'promo_code')) {
        const amount = -(q.lines.find((l) => l.kind === 'promo_code')!.amount);
        await tx`insert into promo_code_redemptions (promo_code_id, booking_id, student_id, amount_tetri) values (${quote.promoRule.id}, ${item.id}, ${student.id}, ${amount})`;
      }
      const loyaltyLine = q.lines.find((l) => l.kind === 'loyalty');
      if (loyaltyLine && loyaltyLine.kind === 'loyalty') {
        await tx`insert into loyalty_transactions (student_id, points, kind, booking_id) values (${student.id}, ${-loyaltyLine.points}, 'redeem', ${item.id})`;
      }
      await tx`
        insert into booking_events (booking_id, type, actor_id, actor_role, data)
        values (${item.id}, ${status === 'hold' ? 'awaiting_payment' : status}, ${input.user?.id ?? null}, ${input.user ? 'student' : 'guest'},
          ${tx.json({ paymentMethod: input.paymentMethod, total: q.total })})
      `;
      references.push(item.reference);
    }

    if (packagePurchaseId) {
      await tx`
        update package_purchases set lessons_used = lessons_used + ${items.length},
          status = case when lessons_used + ${items.length} >= lessons_total then 'exhausted' else status end
        where id = ${packagePurchaseId}
      `;
    }
    if (quote.promoRule) await tx`update promo_codes set uses_count = uses_count + 1 where id = ${quote.promoRule.id}`;
    if (quote.pointsRedeemed) await tx`update students set loyalty_points = loyalty_points - ${quote.pointsRedeemed} where id = ${student.id}`;

    if (student.created && input.referralCode && settingsAllowReferral(settings)) {
      const referrer = await tx<{ id: string }[]>`select id from students where referral_code = ${input.referralCode.trim().toUpperCase()} and id <> ${student.id}`;
      if (referrer.length) {
        await tx`update students set referred_by_student_id = ${referrer[0].id} where id = ${student.id}`;
        await tx`insert into referrals (referrer_student_id, referred_student_id) values (${referrer[0].id}, ${student.id}) on conflict do nothing`;
      }
    }

    let paymentId: string | null = null;
    if (input.paymentMethod === 'online') {
      const amount = input.payDepositOnly ? quote.depositTetri : quote.total;
      if (amount <= 0) throw new DomainError('payment_method_unavailable');
      const { createPendingPayment } = await import('../payments/service');
      paymentId = await createPendingPayment(tx, {
        studentId: student.id,
        bookingIds: items.map((i) => i.id),
        groupId: input.groupId,
        amountTetri: amount,
        purpose: input.payDepositOnly ? 'deposit' : 'booking',
        settings,
      });
    }

    return {
      groupId: input.groupId,
      references,
      bookingIds: items.map((i) => i.id),
      manageToken,
      status: status === 'hold' ? 'awaiting_payment' : status,
      paymentId,
      totalTetri: quote.total,
    };
  });
}

function settingsAllowReferral(settings: BusinessSettings) {
  return settings.referral.enabled;
}
