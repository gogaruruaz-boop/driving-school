import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MfaForm } from '@/components/auth/auth-forms';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/login/mfa', 'mfa', {}, { noindex: true });
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('auth');
  void sp;
  return (
    <>
      <h1 className="text-2xl font-semibold">{t('mfa.title')}</h1>
      <p className="mt-2 mb-8 text-sm text-muted-foreground">{t('mfa.text')}</p>
      <MfaForm next={sp.next} />
    </>
  );
}
