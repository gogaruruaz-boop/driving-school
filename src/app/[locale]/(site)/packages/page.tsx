import { permanentRedirect } from 'next/navigation';
import type { Locale } from '@/lib/locales';

export default async function PackagesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  permanentRedirect(`/${locale}/pricing`);
}
