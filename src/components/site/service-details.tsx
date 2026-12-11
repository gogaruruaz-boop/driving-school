import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/locales';
import { t18n } from '@/lib/i18n-text';
import { getLocations } from '@/server/catalog';
import { Section } from './section';

export async function ServiceDetails({ serviceKey, locale }: { serviceKey: string; locale: Locale }) {
  if (serviceKey !== 'stage1' && serviceKey !== 'stage2') return null;
  const [t, locations] = await Promise.all([getTranslations('servicePage.details'), getLocations()]);
  const kind = serviceKey === 'stage1' ? 'closed_course' : 'city';
  const location = locations.find((l) => l.kind === kind);
  return (
    <Section tone="surface">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-x-16">
        <div><h2 className="text-2xl font-semibold">{t('firstTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t(serviceKey)}</p></div>
        <div><h2 className="text-2xl font-semibold">{t('carTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('carText')}</p></div>
        {location && <div><h2 className="text-2xl font-semibold">{t('meetingTitle')}</h2><p className="mt-4 text-base leading-relaxed">{t18n(location.address, locale)}</p>{location.map_url && <a href={location.map_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{t18n(location.name, locale)}</a>}</div>}
        <div><h2 className="text-2xl font-semibold">{t('combinedTitle')}</h2><p className="mt-4 text-base leading-relaxed text-muted-foreground">{t('combinedText')}</p><Link href="/#choose" className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('choose')}</Link></div>
        <div className="lg:col-span-2"><h2 className="text-2xl font-semibold">{t('changeTitle')}</h2><p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">{t('changeText')}</p>{serviceKey === 'stage2' && <Link href="/poti-routes" className="mt-3 inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('guide')}</Link>}</div>
      </div>
    </Section>
  );
}
