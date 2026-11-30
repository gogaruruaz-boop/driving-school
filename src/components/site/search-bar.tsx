'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Car-rental-style booking search bar. */
export function BookingSearchBar({ services, minDate, maxDate, className }: { services: { id: string; label: string }[]; minDate: string; maxDate: string; className?: string }) {
  const t = useTranslations('search');
  const tt = useTranslations('transmission');
  const router = useRouter();
  const [transmission, setTransmission] = useState<'manual' | 'automatic'>('automatic');
  const [service, setService] = useState(services[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [part, setPart] = useState('any');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams({ transmission, service });
    if (date) qs.set('date', date);
    if (part !== 'any') qs.set('part', part);
    router.push(`/booking?${qs.toString()}`);
  }

  const fieldBox = 'flex flex-col justify-center gap-1 px-4 py-3 lg:px-5';
  const label = 'text-xs font-medium text-muted-foreground';
  const control = 'w-full bg-transparent text-[15px] font-medium outline-none';

  return (
    <form onSubmit={submit} className={cn('grid overflow-hidden rounded-lg border border-border bg-background shadow-lg lg:grid-cols-[1.2fr_1.3fr_1fr_1fr_auto]', className)} aria-label={t('label')}>
      <fieldset className={cn(fieldBox, 'border-b border-border lg:border-r lg:border-b-0')}>
        <legend className={cn(label, 'float-left mb-1')}>{t('transmission')}</legend>
        <div className="clear-both grid grid-cols-2 gap-1 rounded-md bg-surface p-1" role="radiogroup">
          {(['manual', 'automatic'] as const).map((v) => (
            <label key={v} className={cn('cursor-pointer rounded-sm px-2 py-1.5 text-center text-sm font-medium transition-colors', transmission === v ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              <input type="radio" name="transmission" value={v} checked={transmission === v} onChange={() => setTransmission(v)} className="sr-only" />
              {tt(v)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={cn(fieldBox, 'border-b border-border lg:border-r lg:border-b-0')}>
        <span className={label}>{t('lesson')}</span>
        <select value={service} onChange={(e) => setService(e.target.value)} className={cn(control, 'cursor-pointer')}>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className={cn(fieldBox, 'border-b border-border lg:border-r lg:border-b-0')}>
        <span className={label}>{t('date')}</span>
        <input type="date" value={date} min={minDate} max={maxDate} onChange={(e) => setDate(e.target.value)} className={cn(control, 'cursor-pointer')} aria-describedby="search-date-hint" />
        <span id="search-date-hint" className="sr-only">{t('dateHint')}</span>
      </label>
      <label className={cn(fieldBox, 'border-b border-border lg:border-r lg:border-b-0')}>
        <span className={label}>{t('time')}</span>
        <select value={part} onChange={(e) => setPart(e.target.value)} className={cn(control, 'cursor-pointer')}>
          <option value="any">{t('anyTime')}</option>
          <option value="morning">{t('morning')}</option>
          <option value="afternoon">{t('afternoon')}</option>
          <option value="evening">{t('evening')}</option>
        </select>
      </label>
      <div className="p-3 lg:p-3">
        <Button type="submit" variant="brand" size="lg" className="h-full min-h-12 w-full lg:w-auto lg:px-7">
          <Search />
          {t('submit')}
        </Button>
      </div>
    </form>
  );
}
