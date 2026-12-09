import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHero, Section } from '@/components/site/section';
import { getPackages, getPublicServices } from '@/server/catalog';
import { formatMoney } from '@/lib/money';
import { t18n } from '@/lib/i18n-text';
import { durationLabel } from '@/lib/units';
import { whatsappLink } from '@/lib/contact-links';
import { getSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/packages', 'packages');
}

export default async function PackagesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('packages');
  const tc = await getTranslations('common');
  const [packages, services, settings] = await Promise.all([getPackages(), getPublicServices(), getSettings()]);
  // Packages are sold online only when online payments are on; otherwise visitors ask on WhatsApp.
  const onlineSales = settings.payments.online && settings.payments.packages;
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        {packages.length === 0 ? (
          <EmptyState title={t('emptyTitle')} description={t('emptyText')} />
        ) : (
          <div className="grid gap-5">
            {packages.map((p) => {
              const single = p.single_price_tetri ? p.single_price_tetri * p.lessons_count : null;
              const saving = single && single > p.price_tetri ? single - p.price_tetri : 0;
              return (
                <article id={p.slug} key={p.id} className="grid scroll-mt-28 gap-6 rounded-lg border border-border p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-muted-foreground">{t18n(services.find((s) => s.id === p.service_id)?.name, locale)}</p>
                      {p.is_demo && <Badge variant="warning">{tc('demo')}</Badge>}
                    </div>
                    <h2 className="mt-1 text-xl font-semibold">{t18n(p.name, locale)}</h2>
                    <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{t18n(p.description, locale)}</p>
                    <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                      <div><dt className="text-muted-foreground">{t('lessonsLabel')}</dt><dd className="font-medium tabular">{p.unit === 'route' ? tc('unit.routes', { count: p.lessons_count }) : `${p.lessons_count} × ${durationLabel(p.unit, p.duration_minutes, tc as never)}`}</dd></div>
                      <div><dt className="text-muted-foreground">{t(p.unit === 'route' ? 'perRouteLabel' : 'perLessonLabel')}</dt><dd className="font-medium tabular">{formatMoney(Math.round(p.price_tetri / p.lessons_count), locale)}</dd></div>
                      {saving > 0 && <div><dt className="text-muted-foreground">{t('savingLabel')}</dt><dd className="font-medium text-success tabular">{formatMoney(saving, locale)}</dd></div>}
                    </dl>
                  </div>
                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <p className="text-3xl font-semibold tabular">{formatMoney(p.price_tetri, locale)}</p>
                    {onlineSales ? (
                      <>
                        <Button asChild variant="brand">
                          <Link href={`/account/payments?buy=${p.id}`}>{t('buy')}</Link>
                        </Button>
                        <p className="max-w-56 text-xs text-muted-foreground sm:text-right">{t('buyNote')}</p>
                      </>
                    ) : (
                      settings.contact.whatsapp && (
                        <Button asChild variant="brand">
                          <a href={whatsappLink(settings.contact.whatsapp, t('askMessage', { name: t18n(p.name, locale) })) ?? '#'} target="_blank" rel="noopener noreferrer">
                            {t('ask')}
                          </a>
                        </Button>
                      )
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}
