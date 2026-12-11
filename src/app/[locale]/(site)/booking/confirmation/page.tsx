import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ManageView } from '@/components/booking/manage-view';
import { bookingsForManageToken } from '@/server/booking/manage';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/booking/confirmation', 'confirmation', {}, { noindex: true });
}

export default async function ConfirmationPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ t?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { t } = await searchParams;
  if (!t) notFound();
  const bookings = await bookingsForManageToken(t);
  if (!bookings.length) notFound();
  return <ManageView token={t} bookings={bookings} locale={locale} justBooked />;
}
