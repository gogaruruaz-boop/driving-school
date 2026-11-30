'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input, Field, Textarea, Select } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { buyGiftAction, checkGiftAction } from '@/app/[locale]/(site)/gift-certificates/actions';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export function GiftBalanceCheck() {
  const t = useTranslations('gift');
  const te = useTranslations('errors');
  const locale = useLocale() as Locale;
  const [code, setCode] = useState('');
  const [res, setRes] = useState<{ balance: number; status: string; expiresAt: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-2 grid gap-3">
      <div className="flex gap-2">
        <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="GIFT-XXXXXXXX" className="max-w-xs font-mono" aria-label={t('code')} />
        <Button
          variant="outline"
          disabled={pending || code.length < 4}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await checkGiftAction(code);
              if (!r.ok) {
                setRes(null);
                return setError(te.has(r.error) ? te(r.error) : te('unexpected'));
              }
              setRes(r.data);
            })
          }
        >
          {t('check')}
        </Button>
      </div>
      {error && <Alert variant="danger">{error}</Alert>}
      {res && (
        <Alert variant={res.status === 'active' ? 'success' : 'warning'}>
          {t('balance', { amount: formatMoney(res.balance, locale) })} · {t(`statuses.${res.status}`)}
          {res.expiresAt ? ` · ${t('validUntil', { date: formatDate(res.expiresAt, locale) })}` : ''}
        </Alert>
      )}
    </div>
  );
}

export function GiftPurchaseForm({ enabled, amounts }: { enabled: boolean; amounts: number[] }) {
  const t = useTranslations('gift');
  const te = useTranslations('errors');
  const tv = useTranslations('validation');
  const [f, setF] = useState({ amount: String(amounts[0] / 100), purchaserName: '', purchaserPhone: '', purchaserEmail: '', recipientName: '', message: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!enabled) return <Alert variant="info">{t('offlineOnly')}</Alert>;
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const r = await buyGiftAction(f);
          if (!r.ok) return setError(r.error === 'validation' ? tv('invalid') : te.has(r.error) ? te(r.error) : te('unexpected'));
          window.location.href = r.data.redirectUrl;
        });
      }}
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <Field label={t('amount')} htmlFor="g-a">
        <Select id="g-a" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })}>
          {amounts.map((a) => (
            <option key={a} value={a / 100}>
              {a / 100} ₾
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('yourName')} htmlFor="g-n" required>
          <Input id="g-n" value={f.purchaserName} onChange={(e) => setF({ ...f, purchaserName: e.target.value })} required />
        </Field>
        <Field label={t('yourPhone')} htmlFor="g-p" required>
          <Input id="g-p" type="tel" value={f.purchaserPhone} onChange={(e) => setF({ ...f, purchaserPhone: e.target.value })} required />
        </Field>
        <Field label={t('yourEmail')} htmlFor="g-e">
          <Input id="g-e" type="email" value={f.purchaserEmail} onChange={(e) => setF({ ...f, purchaserEmail: e.target.value })} />
        </Field>
        <Field label={t('recipient')} htmlFor="g-r">
          <Input id="g-r" value={f.recipientName} onChange={(e) => setF({ ...f, recipientName: e.target.value })} />
        </Field>
      </div>
      <Field label={t('message')} htmlFor="g-m">
        <Textarea id="g-m" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} rows={3} maxLength={500} />
      </Field>
      <Button type="submit" variant="brand" disabled={pending}>
        {t('buy')}
      </Button>
    </form>
  );
}
