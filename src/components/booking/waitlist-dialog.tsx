'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LoaderCircle } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Select } from '@/components/ui/input';
import { joinWaitlistAction } from '@/app/[locale]/(site)/booking/actions';
import { formatDate } from '@/lib/time';
import { track } from '@/lib/analytics-client';
import type { Locale } from '@/lib/locales';

const TIMES = Array.from({ length: 27 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export function WaitlistDialog({
  open,
  onOpenChange,
  date,
  query,
  defaults,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  date: string;
  query: { service: string; transmission: 'manual' | 'automatic'; duration: number; vehicle?: string | null; instructor?: string | null };
  defaults: { fullName: string; phone: string; email: string };
}) {
  const t = useTranslations('waitlist');
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const [form, setForm] = useState({ ...defaults, timeFrom: '09:00', timeTo: '18:00' });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      setError(null);
      const res = await joinWaitlistAction({
        serviceId: query.service,
        transmission: query.transmission,
        durationMinutes: query.duration,
        vehicleId: query.vehicle ?? null,
        instructorId: query.instructor ?? null,
        preferredDate: date,
        timeFrom: form.timeFrom,
        timeTo: form.timeTo,
        contact: { fullName: form.fullName, phone: form.phone, email: form.email },
      });
      if (!res.ok) {
        setError(te.has(res.error) ? te(res.error) : te('unexpected'));
        return;
      }
      track('waitlist_joined');
      setDone(true);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={t('title')} description={t('description', { date: formatDate(date, locale, 'long') })} closeLabel={tc('close')}>
        {done ? (
          <div className="grid gap-4">
            <Alert variant="success" title={t('successTitle')}>
              {t('successText')}
            </Alert>
            <Button onClick={() => onOpenChange(false)}>{tc('close')}</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            {error && <Alert variant="danger">{error}</Alert>}
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('from')} htmlFor="wl-from">
                <Select id="wl-from" value={form.timeFrom} onChange={(e) => setForm({ ...form, timeFrom: e.target.value })}>
                  {TIMES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t('to')} htmlFor="wl-to">
                <Select id="wl-to" value={form.timeTo} onChange={(e) => setForm({ ...form, timeTo: e.target.value })}>
                  {TIMES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label={t('name')} htmlFor="wl-name" required>
              <Input id="wl-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoComplete="name" required />
            </Field>
            <Field label={t('phone')} htmlFor="wl-phone" required>
              <Input id="wl-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" required />
            </Field>
            <p className="text-[13px] text-muted-foreground">{t('note')}</p>
            <Button type="submit" variant="brand" disabled={pending}>
              {pending && <LoaderCircle className="animate-spin" />}
              {t('submit')}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
