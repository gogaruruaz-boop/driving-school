import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CircleAlert, LoaderCircle } from 'lucide-react';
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
  const rows = paymentId ? await sql<{ status: string; is_test: boolean }[]>`select status, is_test from payments where id = ${paymentId}` : [];
  const status = rows[0]?.status ?? 'unknown';
  const bookings = sp.t ? await bookingsForManageToken(sp.t) : [];

  if (status === 'succeeded' && bookings.length) return <ManageView token={sp.t!} bookings={bookings} locale={locale} justBooked />;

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
