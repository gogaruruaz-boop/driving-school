'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { acceptOfferAction, declineOfferAction } from '@/app/[locale]/(site)/waitlist/offer/actions';

export function OfferActions({ id, token }: { id: string; token: string }) {
  const t = useTranslations('waitlist');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);
  if (declined) return <Alert variant="info">{t('offerDeclined')}</Alert>;
  return (
    <div className="grid gap-3">
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="brand"
          size="lg"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await acceptOfferAction(id, token);
              if (!r.ok) return setError(te.has(r.error) ? te(r.error) : te('unexpected'));
              router.push(`/manage/${r.data.manageToken}`);
            })
          }
        >
          {t('offerAccept')}
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await declineOfferAction(id, token);
              if (!r.ok) return setError(te.has(r.error) ? te(r.error) : te('unexpected'));
              setDeclined(true);
            })
          }
        >
          {t('offerDecline')}
        </Button>
      </div>
    </div>
  );
}
