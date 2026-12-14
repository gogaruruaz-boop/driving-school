import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Alert } from '@/components/ui/alert';
import { Link } from '@/i18n/navigation';
import { OfferActions } from '@/components/booking/offer-actions';
import { getOffer } from '@/server/waitlist/service';
import { t18n } from '@/lib/i18n-text';
import { formatDate, formatTime } from '@/lib/time';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/waitlist/offer', 'waitlistOffer', {}, { noindex: true });
}

export default async function OfferPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { t: token } = await searchParams;
  if (!token || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const offer = await getOffer(id, token);
  if (!offer) notFound();
  const t = await getTranslations('waitlist');
  const live = offer.status === 'offered' && offer.offer_expires_at && offer.offer_expires_at.getTime() > Date.now() && offer.booking_status === 'hold';
  return (
    <div className="container-page max-w-xl py-14">
      <h1 className="text-2xl font-semibold">{t('offerTitle')}</h1>
      {offer.starts_at && (
        <div className="mt-6 rounded-lg border border-border p-5">
          <p className="text-sm text-muted-foreground">{t18n(offer.service_name, locale)}</p>
          <p className="mt-1 text-lg font-semibold">
            {formatDate(offer.starts_at, locale, 'long')} · {formatTime(offer.starts_at, locale)}–{formatTime(offer.ends_at!, locale)}
          </p>
          {live && <p className="mt-2 text-sm text-muted-foreground">{t('offerValidUntil', { time: formatTime(offer.offer_expires_at!, locale) })}</p>}
        </div>
      )}
      <div className="mt-6">
        {live ? (
          <OfferActions id={offer.id} token={token} />
        ) : offer.status === 'booked' ? (
          <Alert variant="success">{t('offerAlreadyAccepted')}</Alert>
        ) : (
          <Alert variant="info">
            {t('offerExpired')}{' '}
            <Link href="/booking" className="font-medium underline">
              {t('offerBookOther')}
            </Link>
          </Alert>
        )}
      </div>
    </div>
  );
}
