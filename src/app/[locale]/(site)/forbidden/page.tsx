import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/locales';

export const metadata = { robots: { index: false } };

export default async function ForbiddenPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('errors');
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <p className="font-mono text-sm text-muted-foreground">403</p>
        <h1 className="mt-3 text-3xl font-semibold">{t('forbiddenTitle')}</h1>
        <p className="mt-3 text-muted-foreground">{t('forbiddenText')}</p>
        <Button asChild className="mt-8">
          <Link href="/">{t('home')}</Link>
        </Button>
      </div>
    </div>
  );
}
