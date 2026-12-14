import { getTranslations, setRequestLocale } from 'next-intl/server';
import { QrScanner } from '@/components/instructor/scanner';
import type { Locale } from '@/lib/locales';

export default async function ScanPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('instructorPortal.scan');
  return (
    <div className="mx-auto grid max-w-md gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </div>
      <QrScanner />
    </div>
  );
}
