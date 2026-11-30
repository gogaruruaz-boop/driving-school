import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { BuyPackageButton } from '@/components/portal/portal-ui';
import { requireUser } from '@/server/auth/guards';
import { studentPayments, studentSummary } from '@/server/portal';
import { getPackages } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { activeOnlineProvider } from '@/server/payments/providers';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function PaymentsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ buy?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const { buy } = await searchParams;
  const t = await getTranslations('account.payments');
  const [payments, summary, packages, settings] = await Promise.all([studentPayments(user.studentId!), studentSummary(user.studentId!), getPackages(), getSettings()]);
  const online = settings.payments.online && !!activeOnlineProvider(settings.payments.preferredProvider);
  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        {payments.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border bg-background">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium">{t(`purpose.${p.purpose}`)}</span> {p.booking_ref && <span className="font-mono text-xs text-muted-foreground">· {p.booking_ref}</span>}
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(p.paid_at ?? p.created_at, locale)} · {t(`methods.${p.method}`)} {p.is_test && '· TEST'}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  {p.status === 'pending' && <Badge variant="warning">{t('pending')}</Badge>}
                  <span className="tabular">{formatMoney(p.amount_tetri - p.refunded_tetri, locale)}</span>
                  {p.status === 'succeeded' && (
                    <Link href={`/account/receipts/${p.id}`} className="text-xs underline">
                      {t('receipt')}
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title={t('empty')} description={t('emptyText')} />
        )}
      </section>
      <section id="packages" className="grid scroll-mt-20 gap-3">
        <h2 className="text-xl font-semibold">{t('packages')}</h2>
        {summary.packages.length > 0 && (
          <ul className="grid gap-2">
            {summary.packages.map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 text-sm">
                <span>{t18n(p.name, locale)}</span>
                <span className="tabular">
                  {p.status === 'pending_payment' ? t('awaitingPayment') : t('balance', { left: p.lessons_total - p.lessons_used, total: p.lessons_total })}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {packages.map((p) => (
            <div key={p.id} className={`rounded-lg border bg-background p-4 ${buy === p.id ? 'border-foreground' : 'border-border'}`}>
              <p className="font-medium">{t18n(p.name, locale)}</p>
              <p className="text-sm text-muted-foreground">{t18n(p.description, locale)}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-lg font-semibold tabular">{formatMoney(p.price_tetri, locale)}</span>
                <BuyPackageButton packageId={p.id} label={t('buy')} disabled={!online} />
              </div>
            </div>
          ))}
        </div>
        {!online && <p className="text-sm text-muted-foreground">{t('buyOffline')}</p>}
      </section>
    </div>
  );
}
