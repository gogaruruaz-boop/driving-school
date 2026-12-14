import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ManageView } from '@/components/booking/manage-view';
import { AutoRefresh } from '@/components/booking/auto-refresh';
import { bookingsForManageToken } from '@/server/booking/manage';
import { reconcilePayment } from '@/server/payments/service';
import { sql } from '@/server/db';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/booking/payment-return', 'payment', {}, { noindex: true });
}

export default async function PaymentReturnPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ payment?: string; t?: string; failed?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('payment');
  const sp = await searchParams;
  const paymentId = sp.payment && /^[0-9a-f-]{36}$/i.test(sp.payment) ? sp.payment : null;
  // Never trust the redirect: always verify with the provider / our records.
  if (paymentId) await reconcilePayment(paymentId);
  const rows = paymentId
    ? await sql<{ status: string; is_test: boolean; purpose: string; gift_code: string | null; recent: boolean }[]>`
        select p.status, p.is_test, p.purpose, g.code as gift_code, coalesce(p.paid_at > now() - interval '1 day', false) as recent
        from payments p left join gift_certificates g on g.id = p.gift_certificate_id where p.id = ${paymentId}
      `
    : [];
  const status = rows[0]?.status ?? 'unknown';
  const bookings = sp.t ? await bookingsForManageToken(sp.t) : [];

  if (status === 'succeeded' && bookings.length) return <ManageView token={sp.t!} bookings={bookings} locale={locale} justBooked />;
  if (status === 'succeeded') {
    const p = rows[0];
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <CircleCheck className="mx-auto size-8 text-success" />
        <h1 className="mt-5 text-2xl font-semibold">{t('successTitle')}</h1>
        {p.is_test && <p className="mt-2 text-sm font-medium text-warning">{t('testNotice')}</p>}
        {p.purpose === 'package' && <p className="mt-3 text-muted-foreground">{t('packageActivated')}</p>}
        {p.purpose === 'gift_certificate' && p.gift_code && p.recent && (
          <>
            <p className="mt-3 text-muted-foreground">{t('giftIssued')}</p>
            <p className="mt-4 inline-block rounded-md border border-border px-4 py-2 font-mono text-lg tracking-wider">{p.gift_code}</p>
            <p className="mt-3 text-xs text-muted-foreground">{t('giftKeep')}</p>
          </>
        )}
        <div className="mt-6 flex justify-center gap-2">
          {p.purpose === 'package' ? (
            <Button asChild variant="brand">
              <Link href="/account/payments">{t('toAccount')}</Link>
            </Button>
          ) : (
            <Button asChild variant="brand">
              <Link href="/booking">{t('bookNow')}</Link>
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-xl py-16 text-center">
      {status === 'pending' && !sp.failed ? (
        <>
          <LoaderCircle className="mx-auto size-8 animate-spin text-muted-foreground" />
          <h1 className="mt-5 text-2xl font-semibold">{t('pendingTitle')}</h1>
          <p className="mt-3 text-muted-foreground">{t('pendingText')}</p>
          <AutoRefresh seconds={4} />
        </>
      ) : (
        <>
          <CircleAlert className="mx-auto size-8 text-danger" />
          <h1 className="mt-5 text-2xl font-semibold">{t('failedTitle')}</h1>
          <p className="mt-3 text-muted-foreground">{t('failedText')}</p>
          <div className="mt-6 flex justify-center gap-2">
            <Button asChild variant="brand">
              <Link href="/booking">{t('tryAgain')}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/contacts">{t('contact')}</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
