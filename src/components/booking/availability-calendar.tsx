'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, CalendarX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { addDays, daysInMonth, formatDate, formatMonth, formatTime, formatWeekday, isoWeekday, toLocalTime } from '@/lib/time';
import { inDayPart, type DayPart } from '@/lib/day-parts';
import type { Locale } from '@/lib/locales';

export interface AvailabilityQuery {
  service: string;
  transmission: 'manual' | 'automatic';
  duration: number;
  vehicle?: string | null;
  instructor?: string | null;
  exclude?: string | null;
}

export interface SlotView {
  start: string;
  end: string;
  vehicles: number;
}

function qs(q: AvailabilityQuery, extra: Record<string, string>) {
  const p = new URLSearchParams({ service: q.service, transmission: q.transmission, duration: String(q.duration), ...extra });
  if (q.vehicle) p.set('vehicle', q.vehicle);
  if (q.instructor) p.set('instructor', q.instructor);
  if (q.exclude) p.set('exclude', q.exclude);
  return p.toString();
}

export function AvailabilityCalendar({
  query,
  initialDate,
  initialPart = 'any',
  selected = [],
  onSelect,
  onNoSlots,
  className,
}: {
  query: AvailabilityQuery;
  initialDate?: string | null;
  initialPart?: DayPart;
  selected?: string[];
  onSelect: (slot: SlotView) => void;
  onNoSlots?: (date: string) => void;
  className?: string;
}) {
  const t = useTranslations('booking.calendar');
  const locale = useLocale() as Locale;
  const [month, setMonth] = useState<string>((initialDate ?? new Date().toISOString().slice(0, 10)).slice(0, 7));
  // Results are stored with the request they answer; a pending request simply has no matching result yet.
  const [daysRes, setDaysRes] = useState<{ k: string; days: Record<string, number> } | null>(null);
  const [bounds, setBounds] = useState<{ today: string; maxDate: string } | null>(null);
  const [date, setDate] = useState<string | null>(initialDate ?? null);
  const [slotsRes, setSlotsRes] = useState<{ k: string; slots: SlotView[] } | null>(null);
  const [part, setPart] = useState<DayPart>(initialPart);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const key = qs(query, {});
  const daysKey = `${key}|${month}`;
  const slotsKey = date ? `${key}|${date}` : null;
  const days = daysRes?.k === daysKey ? daysRes.days : null;
  const slots = !slotsKey ? [] : slotsRes?.k === slotsKey ? slotsRes.slots : null;
  const error = errorKey !== null && (errorKey === daysKey || errorKey === slotsKey);
  // Jump forward (at most 3 months) when the visible month has no free times and no date was requested.
  const autoAdvance = useRef(initialDate ? 0 : 3);
  useEffect(() => {
    autoAdvance.current = initialDate ? 0 : 3;
  }, [key, initialDate]);

  useEffect(() => {
    const ctrl = new AbortController();
    const k = daysKey;
    fetch(`/api/availability?${qs(query, { month })}`, { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data: { days: Record<string, number>; today: string; maxDate: string }) => {
        const hasAny = Object.values(data.days).some((n) => n > 0);
        if (!hasAny && autoAdvance.current > 0 && `${month}-01` < data.maxDate.slice(0, 7) + '-01') {
          autoAdvance.current -= 1;
          const [y, m] = month.split('-').map(Number);
          const d = new Date(Date.UTC(y, m, 1));
          setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
          return;
        }
        if (hasAny) autoAdvance.current = 0;
        setDaysRes({ k, days: data.days });
        setBounds({ today: data.today, maxDate: data.maxDate });
        setDate((d) => {
          if (d && d.startsWith(month) && (data.days[d] ?? 0) > 0) return d;
          if (d && d.startsWith(month) && d === initialDate) return d;
          const first = Object.keys(data.days).sort().find((k) => data.days[k] > 0);
          return first ?? (d && d.startsWith(month) ? d : null);
        });
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setErrorKey(k);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, month]);

  useEffect(() => {
    if (!date) return;
    const ctrl = new AbortController();
    const k = `${key}|${date}`;
    fetch(`/api/availability?${qs(query, { date })}`, { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data: { slots: SlotView[] }) => {
        setSlotsRes({ k, slots: data.slots });
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setErrorKey(k);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, date]);

  const first = `${month}-01`;
  const total = daysInMonth(first);
  const lead = isoWeekday(first) - 1;
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => formatWeekday(addDays('2030-01-07', i), locale)), [locale]);
  const canPrev = bounds ? month > bounds.today.slice(0, 7) : false;
  const canNext = bounds ? addDays(first, total) <= bounds.maxDate : true;
  const filtered = (slots ?? []).filter((s) => inDayPart(toLocalTime(Date.parse(s.start)), part));

  function shift(delta: number) {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }

  return (
    <div className={cn('grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]', className)}>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[15px] font-semibold capitalize" aria-live="polite">
            {formatMonth(first, locale)}
          </p>
          <div className="flex gap-1">
            <Button variant="outline" size="icon-sm" onClick={() => shift(-1)} disabled={!canPrev} aria-label={t('prevMonth')}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon-sm" onClick={() => shift(1)} disabled={!canNext} aria-label={t('nextMonth')}>
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground" aria-hidden>
          {weekdays.map((w) => (
            <span key={w} className="py-1 capitalize">
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1" role="grid" aria-label={t('daysLabel')}>
          {Array.from({ length: lead }).map((_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const d = addDays(first, i);
            const count = days?.[d];
            const inRange = days ? d in days : false;
            const available = (count ?? 0) > 0;
            const isSelected = d === date;
            return (
              <button
                key={d}
                type="button"
                role="gridcell"
                disabled={!days || !inRange}
                onClick={() => setDate(d)}
                aria-selected={isSelected}
                aria-label={`${formatDate(d, locale, 'long')}${inRange ? ` — ${available ? t('freeTimes', { count: count! }) : t('noFreeTimes')}` : ''}`}
                className={cn(
                  'relative flex aspect-square flex-col items-center justify-center rounded-md text-sm tabular transition-colors',
                  !days && 'animate-pulse bg-surface',
                  days && !inRange && 'text-border-strong',
                  inRange && !available && 'text-muted-foreground hover:bg-surface',
                  inRange && available && 'font-medium text-foreground hover:bg-surface',
                  isSelected && 'bg-brand text-brand-foreground hover:bg-brand-hover',
                )}
              >
                {Number(d.slice(8))}
                {inRange && available && <span aria-hidden className={cn('absolute bottom-1.5 size-1 rounded-full', isSelected ? 'bg-white' : 'bg-success')} />}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-success" aria-hidden /> {t('legendAvailable')}
          </span>
        </p>
      </div>

      <div className="min-h-64">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[15px] font-semibold">{date ? formatDate(date, locale, 'long') : t('pickDay')}</p>
        </div>
        <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label={t('partOfDay')}>
          {(['any', 'morning', 'afternoon', 'evening'] as DayPart[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPart(p)}
              aria-pressed={part === p}
                className={cn('h-8 rounded-full border px-3 text-[13px] transition-colors', part === p ? 'border-brand bg-brand text-brand-foreground' : 'border-border hover:border-border-strong')}
            >
              {t(`part.${p}`)}
            </button>
          ))}
        </div>
        {error ? (
          <p className="text-sm text-danger">{t('loadError')}</p>
        ) : slots === null ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-11" />
            ))}
          </div>
        ) : filtered.length ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="listbox" aria-label={t('timesLabel')}>
            {filtered.map((s) => {
              const isSel = selected.includes(s.start);
              return (
                <button
                  key={s.start}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  onClick={() => onSelect(s)}
                  className={cn(
                    'h-11 rounded-md border text-sm font-medium tabular transition-[border-color,background-color,box-shadow]',
                    isSel ? 'border-brand bg-brand text-brand-foreground' : 'border-border hover:border-brand/50 hover:shadow-sm',
                  )}
                >
                  {formatTime(s.start, locale)}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border-strong p-5">
            <CalendarX className="size-5 text-subtle-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">{date ? t('noSlotsDay') : t('pickDay')}</p>
            {date && onNoSlots && (
              <Button variant="outline" size="sm" onClick={() => onNoSlots(date)}>
                {t('joinWaitlist')}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
