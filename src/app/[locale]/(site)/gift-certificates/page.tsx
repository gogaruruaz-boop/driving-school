import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero, Section } from '@/components/site/section';
import { GiftBalanceCheck, GiftPurchaseForm } from '@/components/portal/gift-balance';
import { getSettings } from '@/server/settings';
import { activeOnlineProvider } from '@/server/payments/providers';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/gift-certificates', 'giftCertificates');
}

export default async function GiftPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('gift');
  const settings = await getSettings();
  if (!settings.payments.giftCertificates) notFound();
  const enabled = settings.payments.giftCertificates && settings.payments.online && !!activeOnlineProvider(settings.payments.preferredProvider);
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 text-xl font-semibold">{t('buyTitle')}</h2>
            <GiftPurchaseForm enabled={enabled} amounts={[5000, 10000, 20000, 30000, 50000]} />
          </div>
          <div>
            <h2 className="mb-2 text-xl font-semibold">{t('checkTitle')}</h2>
            <p className="text-sm text-muted-foreground">{t('checkText')}</p>
            <GiftBalanceCheck />
            <ul className="mt-8 grid gap-2 text-sm text-muted-foreground">
              <li>· {t('rule1')}</li>
              <li>· {t('rule2')}</li>
              <li>· {t('rule3')}</li>
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
