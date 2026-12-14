import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Alert } from '@/components/ui/alert';
import { ReviewForm } from '@/components/site/review-form';
import { eligibleBookingForReview } from '@/server/reviews';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/review', 'review', {}, { noindex: true });
}

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ locale: Locale; token: string }>; searchParams: Promise<{ b?: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const { b } = await searchParams;
  const t = await getTranslations('reviews');
  if (!b || !/^[0-9a-f-]{36}$/i.test(b)) notFound();
  const decoded = decodeURIComponent(token);
  const booking = await eligibleBookingForReview(decoded, b);
  if (!booking) notFound();
  const first = booking.student_name.split(' ');
  return (
    <div className="container-page max-w-xl py-14">
      <h1 className="mb-6 text-2xl font-semibold">{t('formTitle')}</h1>
      {booking.status !== 'completed' ? (
        <Alert variant="info">{t('notEligible')}</Alert>
      ) : booking.has_review ? (
        <Alert variant="info">{t('alreadyReviewed')}</Alert>
      ) : (
        <ReviewForm bookingId={b} token={decoded} defaultName={`${first[0]}${first[1] ? ` ${first[1][0]}.` : ''}`} />
      )}
    </div>
  );
}
