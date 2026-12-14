import 'server-only';
import { sql, type Queryable, type Tx } from '../db';
import { env } from '../env';
import { DomainError } from '../errors';
import { getSettingsUncached } from '../settings';
import { randomCode } from '../students';
import { lockBookings } from '../booking/holds';
import { notifyBookings, notifyNewBooking, notifyStaff, notifyStudent } from '../notifications/service';
import { activeOnlineProvider, providerByKey, type ProviderStatus } from './providers';
import { formatMoney } from '@/lib/money';
import type { BusinessSettings } from '@/lib/settings-schema';
import type { Locale } from '@/lib/locales';

export async function uniquePaymentReference(db: Queryable): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const ref = `PAY-${randomCode(8)}`;
    if (!(await db`select 1 from payments where reference = ${ref}`).length) return ref;
  }
  throw new Error('Could not allocate payment reference');
}

/** Creates a pending online payment for a checkout (inside the checkout transaction). */
export async function createPendingPayment(
  tx: Tx,
  p: { studentId: string; bookingIds: string[]; groupId: string; amountTetri: number; purpose: 'booking' | 'deposit'; settings: BusinessSettings },
): Promise<string> {
  const provider = activeOnlineProvider(p.settings.payments.preferredProvider);
  if (!provider) throw new DomainError('payment_method_unavailable');
  const reference = await uniquePaymentReference(tx);
  const rows = await tx<{ id: string }[]>`
    insert into payments (reference, student_id, booking_id, purpose, method, provider, status, amount_tetri, idempotency_key, is_test, metadata)
    values (${reference}, ${p.studentId}, ${p.bookingIds[0]}, ${p.purpose}, 'online', ${provider.key}, 'pending', ${p.amountTetri},
      ${`checkout:${p.groupId}:${p.purpose}:${Date.now()}`}, ${provider.isTest}, ${tx.json({ groupId: p.groupId, bookingIds: p.bookingIds })})
    returning id
  `;
  // Allocate the payment across the checkout's lessons in proportion to their totals.
  const totals = await tx<{ id: string; total_tetri: number }[]>`select id, total_tetri from bookings where id = any(${p.bookingIds}::uuid[]) order by starts_at`;
  const sum = totals.reduce((s, t) => s + t.total_tetri, 0);
  let remaining = p.amountTetri;
  totals.forEach((t, idx) => {
    const share = idx === totals.length - 1 ? remaining : Math.round((p.amountTetri * t.total_tetri) / Math.max(sum, 1));
    remaining -= share;
    (t as { share?: number }).share = share;
  });
  for (const t of totals as { id: string; share?: number }[]) {
    if (t.share && t.share > 0) await tx`insert into payment_allocations (payment_id, booking_id, amount_tetri) values (${rows[0].id}, ${t.id}, ${t.share})`;
  }
  return rows[0].id;
}

/** Calls the provider to create the hosted payment page. Never runs inside a DB transaction. */
export async function startOnlinePayment(paymentId: string, locale: Locale, manageToken: string | null): Promise<string> {
  const rows = await sql<{ id: string; reference: string; amount_tetri: number; provider: string; status: string; redirect_url: string | null }[]>`
    select id, reference, amount_tetri, provider, status, redirect_url from payments where id = ${paymentId}
  `;
  const p = rows[0];
  if (!p || p.status !== 'pending') throw new DomainError('payment_not_found');
  if (p.redirect_url) return p.redirect_url;
  const provider = providerByKey(p.provider);
  if (!provider) throw new DomainError('payment_method_unavailable');
  const back = `${env.siteUrl}/${locale}/booking/payment-return?payment=${p.id}${manageToken ? `&t=${encodeURIComponent(manageToken)}` : ''}`;
  try {
    const order = await provider.createOrder({
      paymentId: p.id,
      reference: p.reference,
      amountTetri: p.amount_tetri,
      description: `Driving lesson ${p.reference}`,
      locale,
      successUrl: back,
      failUrl: `${back}&failed=1`,
      callbackUrl: `${env.siteUrl}/api/payments/webhooks/${provider.key}`,
      idempotencyKey: p.id,
    });
    await sql`update payments set provider_order_id = ${order.providerOrderId}, redirect_url = ${order.redirectUrl} where id = ${p.id}`;
    return order.redirectUrl;
  } catch (err) {
    console.error('[payments] create order failed', err);
    await sql`update payments set status = 'failed', failure_reason = ${String((err as Error).message).slice(0, 300)} where id = ${p.id}`;
    throw new DomainError('payment_provider_error');
  }
}

/** Recomputes a booking's paid amount and payment status from payments, refunds, gift and package usage. */
export async function recomputeBookingPayment(db: Queryable, bookingId: string) {
  await db`
    with money as (
      select coalesce(sum(case when p.status = 'succeeded'
        then a.amount_tetri - round(a.amount_tetri::numeric * p.refunded_tetri / p.amount_tetri) else 0 end), 0)::int as net,
        coalesce(sum(case when p.status = 'succeeded' then round(a.amount_tetri::numeric * p.refunded_tetri / p.amount_tetri) else 0 end), 0)::int as refunded
      from payment_allocations a join payments p on p.id = a.payment_id
      where a.booking_id = ${bookingId}
    ),
    gifts as (
      select coalesce(sum(amount_tetri), 0)::int as amount from gift_certificate_redemptions where booking_id = ${bookingId} and reversed_at is null
    )
    update bookings b set
      paid_tetri = case when b.payment_method = 'package' and b.package_purchase_id is not null then b.total_tetri else money.net + gifts.amount end,
      refunded_tetri = money.refunded,
      payment_status = case
        when b.payment_method = 'package' and b.package_purchase_id is not null then 'paid'
        when money.refunded > 0 and money.net + gifts.amount <= 0 then 'refunded'
        when money.refunded > 0 then 'partially_refunded'
        when money.net + gifts.amount >= b.total_tetri then 'paid'
        when money.net + gifts.amount > 0 then 'partially_paid'
        else 'unpaid' end
    from money, gifts
    where b.id = ${bookingId}
  `;
}

/**
 * Applies an authoritative provider status to a payment. Idempotent: repeated webhooks or
 * reconciliation runs do not double-apply. A succeeded payment confirms its held bookings;
 * if a hold had expired and the slot was taken meanwhile, staff are alerted to refund.
 */
export async function applyPaymentStatus(paymentId: string, status: ProviderStatus, raw: unknown = null) {
  const settings = await getSettingsUncached();
  const res = await sql.begin(async (tx) => {
    await lockBookings(tx);
    const rows = await tx<{ id: string; status: string; purpose: string; amount_tetri: number; student_id: string | null; package_purchase_id: string | null; gift_certificate_id: string | null; metadata: { bookingIds?: string[] } }[]>`
      select id, status, purpose, amount_tetri, student_id, package_purchase_id, gift_certificate_id, metadata from payments where id = ${paymentId} for update
    `;
    const p = rows[0];
    if (!p) throw new DomainError('payment_not_found');
    if (p.status !== 'pending') return { changed: false, confirmed: [] as string[], conflict: false, payment: p };

    if (status === 'pending') return { changed: false, confirmed: [], conflict: false, payment: p };
    if (status !== 'succeeded') {
      await tx`update payments set status = ${status === 'cancelled' ? 'cancelled' : 'failed'}, metadata = metadata || ${tx.json({ providerStatus: raw as never })} where id = ${p.id}`;
      return { changed: true, confirmed: [], conflict: false, payment: p };
    }

    await tx`update payments set status = 'succeeded', paid_at = now(), metadata = metadata || ${tx.json({ providerStatus: raw as never })} where id = ${p.id}`;
    const confirmed: string[] = [];
    let conflict = false;
    if (p.purpose === 'booking' || p.purpose === 'deposit') {
      const ids = p.metadata.bookingIds ?? [];
      for (const id of ids) {
        try {
          await tx.savepoint(async (sp) => {
            const r = await sp`
              update bookings set status = ${settings.booking.autoConfirm ? 'confirmed' : 'pending'}, hold_expires_at = null,
                confirmed_at = ${settings.booking.autoConfirm ? new Date() : null}
              where id = ${id} and status in ('hold', 'expired') returning id
            `;
            if (r.length) confirmed.push(id);
          });
        } catch {
          conflict = true;
          await tx`update bookings set needs_attention = true, attention_reason = 'paid_after_hold_expired' where id = ${id}`;
        }
        await recomputeBookingPayment(tx, id);
      }
    } else if (p.purpose === 'package' && p.package_purchase_id) {
      await tx`
        update package_purchases pp set status = 'active', purchased_at = now(),
          expires_at = now() + make_interval(days => lp.validity_days)
        from lesson_packages lp where pp.id = ${p.package_purchase_id} and lp.id = pp.package_id and pp.status = 'pending_payment'
      `;
    } else if (p.purpose === 'gift_certificate' && p.gift_certificate_id) {
      await tx`update gift_certificates set status = 'active' where id = ${p.gift_certificate_id} and status = 'pending_payment'`;
    }
    return { changed: true, confirmed, conflict, payment: p };
  });

  if (res.changed && status === 'succeeded') {
    if (res.payment.student_id) {
      await notifyStudent(res.payment.student_id, 'payment_confirmed', { amount: formatMoney(res.payment.amount_tetri, 'ka'), payment_reference: '' }, { dedupe: `payment_confirmed:${paymentId}` }).catch(() => {});
    }
    if (res.confirmed.length) await notifyBookings(res.confirmed, settings.booking.autoConfirm ? 'booking_confirmed' : 'booking_pending').catch(() => {});
    if (res.confirmed.length) await notifyNewBooking(res.confirmed).catch(() => {});
    if (res.conflict) await notifyStaff('booking_conflict', { count: '1' }, ['payments.refund', 'bookings.manage'], `paid-conflict:${paymentId}`).catch(() => {});
  }
  return res;
}

/** Re-checks a pending online payment with its provider (used by return pages, webhooks and cron). */
export async function reconcilePayment(paymentId: string) {
  const rows = await sql<{ provider: string; provider_order_id: string | null; status: string; created_at: Date }[]>`
    select provider, provider_order_id, status, created_at from payments where id = ${paymentId}
  `;
  const p = rows[0];
  if (!p || p.status !== 'pending' || !p.provider_order_id) return p?.status ?? null;
  const provider = providerByKey(p.provider);
  if (!provider || provider.isTest) return p.status;
  try {
    const { status, raw } = await provider.getStatus(p.provider_order_id);
    if (status !== 'pending') await applyPaymentStatus(paymentId, status, raw);
    return status;
  } catch (err) {
    console.error('[payments] reconcile failed', err);
    return 'pending';
  }
}

export async function reconcilePendingPayments() {
  const pending = await sql<{ id: string; created_at: Date }[]>`
    select id, created_at from payments
    where status = 'pending' and method = 'online' and created_at < now() - interval '2 minutes'
    order by created_at limit 50
  `;
  for (const p of pending) {
    const status = await reconcilePayment(p.id);
    if (status === 'pending' && Date.now() - p.created_at.getTime() > 3 * 3_600_000) {
      await sql`update payments set status = 'expired' where id = ${p.id} and status = 'pending'`;
    }
  }
  return pending.length;
}

export interface ManualPaymentInput {
  bookingId?: string | null;
  packagePurchaseId?: string | null;
  giftCertificateId?: string | null;
  method: 'cash' | 'card_on_site' | 'bank_transfer';
  amountTetri: number;
  note?: string | null;
  paidAt?: Date | null;
}

/** Staff-recorded payment (cash, card terminal, bank transfer). Succeeds immediately. */
export async function recordManualPayment(input: ManualPaymentInput, staff: { id: string }) {
  if (input.amountTetri <= 0) throw new DomainError('invalid_amount');
  return sql.begin(async (tx) => {
    let studentId: string | null = null;
    let purpose: 'booking' | 'package' | 'gift_certificate' | 'other' = 'other';
    if (input.bookingId) {
      const b = await tx<{ student_id: string | null; status: string }[]>`select student_id, status from bookings where id = ${input.bookingId} for update`;
      if (!b.length) throw new DomainError('booking_not_found');
      studentId = b[0].student_id;
      purpose = 'booking';
    } else if (input.packagePurchaseId) {
      const pp = await tx<{ student_id: string }[]>`select student_id from package_purchases where id = ${input.packagePurchaseId}`;
      if (!pp.length) throw new DomainError('not_found');
      studentId = pp[0].student_id;
      purpose = 'package';
    } else if (input.giftCertificateId) {
      purpose = 'gift_certificate';
    }
    const reference = await uniquePaymentReference(tx);
    const rows = await tx<{ id: string }[]>`
      insert into payments (reference, student_id, booking_id, package_purchase_id, gift_certificate_id, purpose, method, provider, status,
        amount_tetri, recorded_by, paid_at, metadata)
      values (${reference}, ${studentId}, ${input.bookingId ?? null}, ${input.packagePurchaseId ?? null}, ${input.giftCertificateId ?? null},
        ${purpose}, ${input.method}, 'manual', 'succeeded', ${input.amountTetri}, ${staff.id}, ${input.paidAt ?? new Date()},
        ${tx.json({ note: input.note ?? null })})
      returning id
    `;
    if (input.bookingId) {
      await tx`insert into payment_allocations (payment_id, booking_id, amount_tetri) values (${rows[0].id}, ${input.bookingId}, ${input.amountTetri})`;
      await recomputeBookingPayment(tx, input.bookingId);
    }
    if (input.packagePurchaseId) {
      await tx`
        update package_purchases pp set status = 'active', purchased_at = coalesce(purchased_at, now()),
          expires_at = coalesce(expires_at, now() + make_interval(days => lp.validity_days))
        from lesson_packages lp where pp.id = ${input.packagePurchaseId} and lp.id = pp.package_id and pp.status = 'pending_payment'
      `;
    }
    if (input.giftCertificateId) {
      await tx`update gift_certificates set status = 'active' where id = ${input.giftCertificateId} and status = 'pending_payment'`;
    }
    return { id: rows[0].id, reference };
  });
}

/**
 * Records a refund. For online payments in live mode the provider refund API is called first;
 * manual payments are refunded outside the system and only recorded here.
 */
export async function recordRefund(paymentId: string, amountTetri: number, reason: string | null, staff: { id: string }) {
  const rows = await sql<{ id: string; status: string; amount_tetri: number; refunded_tetri: number; provider: string; provider_order_id: string | null; is_test: boolean }[]>`
    select id, status, amount_tetri, refunded_tetri, provider, provider_order_id, is_test from payments where id = ${paymentId}
  `;
  const p = rows[0];
  if (!p || p.status !== 'succeeded') throw new DomainError('payment_not_refundable');
  if (amountTetri <= 0 || amountTetri > p.amount_tetri - p.refunded_tetri) throw new DomainError('invalid_amount');

  let providerOk = true;
  let raw: unknown = null;
  if ((p.provider === 'bog' || p.provider === 'tbc') && p.provider_order_id && env.paymentsMode === 'live') {
    const provider = providerByKey(p.provider)!;
    const r = await provider.refund(p.provider_order_id, amountTetri).catch((e) => ({ ok: false, raw: String(e) }));
    providerOk = r.ok;
    raw = r.raw;
  }
  return sql.begin(async (tx) => {
    const refund = await tx<{ id: string }[]>`
      insert into refunds (payment_id, amount_tetri, reason, status, created_by, processed_at, provider_refund_id)
      values (${p.id}, ${amountTetri}, ${reason}, ${providerOk ? 'succeeded' : 'failed'}, ${staff.id}, ${providerOk ? new Date() : null},
        ${raw ? JSON.stringify(raw).slice(0, 200) : null})
      returning id
    `;
    if (!providerOk) throw new DomainError('refund_failed');
    await tx`update payments set refunded_tetri = refunded_tetri + ${amountTetri} where id = ${p.id}`;
    const allocs = await tx<{ booking_id: string }[]>`select booking_id from payment_allocations where payment_id = ${p.id}`;
    for (const a of allocs) await recomputeBookingPayment(tx, a.booking_id);
    return { id: refund[0].id };
  });
}
