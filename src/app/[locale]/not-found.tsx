import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  const t = useTranslations('errors');
  return (
    <div className="container-page grid min-h-[70vh] place-items-center py-20 text-center">
      <div>
        <p className="font-mono text-sm text-muted-foreground">404</p>
        <h1 className="mt-3 text-3xl font-semibold">{t('notFoundTitle')}</h1>
        <p className="mt-3 text-muted-foreground">{t('notFoundText')}</p>
        <div className="mt-8 flex justify-center gap-2">
          <Button asChild>
            <Link href="/">{t('home')}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/booking">{t('book')}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
