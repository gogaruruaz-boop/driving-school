import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/locales';

export async function DemoBanner({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'demo' });
  return (
    <div className="border-b border-warning/20 bg-warning-soft text-warning">
      <p className="container-page py-2 text-center text-[13px] leading-snug">{t('banner')}</p>
    </div>
  );
}
