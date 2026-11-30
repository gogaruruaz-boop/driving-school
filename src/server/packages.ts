import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import { getSettingsUncached } from './settings';
import { activeOnlineProvider } from './payments/providers';
import { recordManualPayment, uniquePaymentReference } from './payments/service';

export async function createPackagePurchase(studentId: string, packageId: string, createdBy: string | null) {
  const pkg = await sql<{ id: string; lessons_count: number; price_tetri: number; is_active: boolean }[]>`
    select id, lessons_count, price_tetri, is_active from lesson_packages where id = ${packageId}
  `;
  if (!pkg.length || !pkg[0].is_active) throw new DomainError('not_found');
  const rows = await sql<{ id: string }[]>`
    insert into package_purchases (package_id, student_id, lessons_total, price_tetri, status, created_by)
    values (${packageId}, ${studentId}, ${pkg[0].lessons_count}, ${pkg[0].price_tetri}, 'pending_payment', ${createdBy})
    returning id
  `;
  return { id: rows[0].id, priceTetri: pkg[0].price_tetri };
}

/** Staff sale at the desk: purchase + manual payment (activates immediately). */
export async function sellPackage(studentId: string, packageId: string, method: 'cash' | 'card_on_site' | 'bank_transfer', staff: { id: string }) {
  const p = await createPackagePurchase(studentId, packageId, staff.id);
  if (p.priceTetri > 0) await recordManualPayment({ packagePurchaseId: p.id, method, amountTetri: p.priceTetri }, staff);
  else await sql`update package_purchases set status = 'active', purchased_at = now(), expires_at = now() + interval '180 days' where id = ${p.id}`;
  return p.id;
}

/** Student online purchase: creates a pending online payment; activation happens when the provider confirms. */
export async function startOnlinePackagePurchase(studentId: string, packageId: string) {
  const settings = await getSettingsUncached();
  const provider = activeOnlineProvider(settings.payments.preferredProvider);
  if (!provider || !settings.payments.online) throw new DomainError('payment_method_unavailable');
  const p = await createPackagePurchase(studentId, packageId, null);
  const reference = await uniquePaymentReference(sql);
  const rows = await sql<{ id: string }[]>`
    insert into payments (reference, student_id, package_purchase_id, purpose, method, provider, status, amount_tetri, idempotency_key, is_test)
    values (${reference}, ${studentId}, ${p.id}, 'package', 'online', ${provider.key}, 'pending', ${p.priceTetri}, ${`package:${p.id}`}, ${provider.isTest})
    returning id
  `;
  return { paymentId: rows[0].id, purchaseId: p.id };
}

/** Cron: expire packages and send expiry reminders 14 days before. */
export async function packageMaintenance() {
  await sql`update package_purchases set status = 'expired' where status = 'active' and expires_at < now()`;
  const soon = await sql<{ id: string; student_id: string; name: Record<string, string>; expires_at: Date; left: number }[]>`
    select pp.id, pp.student_id, lp.name, pp.expires_at, (pp.lessons_total - pp.lessons_used) as left
    from package_purchases pp join lesson_packages lp on lp.id = pp.package_id
    where pp.status = 'active' and pp.expires_at between now() + interval '13 days' and now() + interval '14 days'
      and pp.lessons_used < pp.lessons_total
  `;
  const { notifyStudent } = await import('./notifications/service');
  const { formatDate } = await import('@/lib/time');
  const { t18n } = await import('@/lib/i18n-text');
  const { env } = await import('./env');
  for (const p of soon) {
    await notifyStudent(p.student_id, 'package_expiring', { package: t18n(p.name, 'ka'), date: formatDate(p.expires_at, 'ka'), lessons_left: String(p.left), booking_url: `${env.siteUrl}/ka/booking` }, { dedupe: `package_expiring:${p.id}` });
  }
  return soon.length;
}
