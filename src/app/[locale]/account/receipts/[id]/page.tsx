import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { requireUser } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { sql } from '@/server/db';
import { formatMoney } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import { PrintButton } from '@/components/portal/print-button';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

/** Digital receipt (payment confirmation). Not a fiscal receipt. */
export default async function ReceiptPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('account.receipt');
  const settings = await getSettings();
  const rows = await sql<{ reference: string; paid_at: Date | null; amount_tetri: number; refunded_tetri: number; method: string; purpose: string; is_test: boolean; full_name: string; booking_ref: string | null }[]>`
    select p.reference, p.paid_at, p.amount_tetri, p.refunded_tetri, p.method, p.purpose, p.is_test, s.full_name, b.reference as booking_ref
    from payments p join students s on s.id = p.student_id left join bookings b on b.id = p.booking_id
    where p.id = ${id} and p.student_id = ${user.studentId} and p.status = 'succeeded'
  `;
  const r = rows[0];
  if (!r) notFound();
  return (
    <article className="mx-auto max-w-md rounded-lg border border-border bg-background p-6 print:border-0">
      <p className="text-sm text-muted-foreground">{t18n(settings.brand.name, locale)}</p>
      {settings.company.legalName && <p className="text-xs text-muted-foreground">{settings.company.legalName} {settings.company.registrationNumber}</p>}
      <h1 className="mt-4 text-xl font-semibold">{t('title')}</h1>
      <dl className="mt-4 grid gap-2 text-sm">
        {[
          [t('number'), r.reference],
          [t('date'), r.paid_at ? formatDateTime(r.paid_at, locale) : '—'],
          [t('customer'), r.full_name],
          [t('for'), r.booking_ref ? `${t('booking')} ${r.booking_ref}` : t(`purpose.${r.purpose}`)],
          [t('method'), t(`methods.${r.method}`)],
          [t('amount'), formatMoney(r.amount_tetri, locale)],
          ...(r.refunded_tetri ? [[t('refunded'), formatMoney(r.refunded_tetri, locale)]] : []),
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-border pb-2">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {r.is_test && <p className="mt-4 text-sm font-medium text-warning">{t('test')}</p>}
      <p className="mt-6 text-xs text-muted-foreground">{t('note')}</p>
      <PrintButton label={t('print')} />
    </article>
  );
}
