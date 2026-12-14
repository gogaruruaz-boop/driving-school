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
  return pageMetadata(locale, '/manage', 'manage', {}, { noindex: true });
}

export default async function ManageTokenPage({ params }: { params: Promise<{ locale: Locale; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const decoded = decodeURIComponent(token);
  const bookings = await bookingsForManageToken(decoded);
  if (!bookings.length) notFound();
  return <ManageView token={decoded} bookings={bookings} locale={locale} />;
}
