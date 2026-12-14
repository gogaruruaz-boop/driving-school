'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/input';
import { resendLinkAction } from '@/app/[locale]/(site)/manage/actions';

export function FindBookingForm() {
  const t = useTranslations('manage');
  const te = useTranslations('errors');
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await resendLinkAction({ reference, phone });
          if (!res.ok) {
            setState('error');
            setError(te.has(res.error) ? te(res.error) : te('unexpected'));
            return;
          }
          setState('sent');
        });
      }}
    >
      {state === 'sent' && <Alert variant="success">{t('linkSent')}</Alert>}
      {state === 'error' && <Alert variant="danger">{error}</Alert>}
      <Field label={t('reference')} htmlFor="ref" hint={t('referenceHint')} required>
        <Input id="ref" value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} placeholder="DS-XXXXXX" required maxLength={20} />
      </Field>
      <Field label={t('phone')} htmlFor="phone" required>
        <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
      </Field>
      <Button type="submit" variant="brand" disabled={pending}>
        {pending && <LoaderCircle className="animate-spin" />}
        {t('sendLink')}
      </Button>
    </form>
  );
}
