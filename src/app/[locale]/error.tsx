'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors');
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <h1 className="text-2xl font-semibold">{t('pageErrorTitle')}</h1>
        <p className="mt-3 text-muted-foreground">{t('pageErrorText')}</p>
        <Button className="mt-6" onClick={() => reset()}>
          {t('retry')}
        </Button>
      </div>
    </div>
  );
}
