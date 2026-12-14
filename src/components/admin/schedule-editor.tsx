'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Plus, X } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { saveScheduleAction } from '@/app/[locale]/admin/schedules/actions';
import { addDays, formatWeekday } from '@/lib/time';
import type { Locale } from '@/lib/locales';

type W = { weekday: number; start: string; end: string };

export function ScheduleEditor({ resourceType, resourceId, initial, inheritsNote }: { resourceType: 'business' | 'location' | 'instructor' | 'vehicle'; resourceId: string | null; initial: W[]; inheritsNote?: string }) {
  const t = useTranslations('admin.schedulesPage');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [windows, setWindows] = useState<W[]>(initial.map((w) => ({ ...w, start: w.start.slice(0, 5), end: w.end.slice(0, 5) })));
  const [pending, start] = useTransition();
  const update = (i: number, patch: Partial<W>) => setWindows((ws) => ws.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  return (
    <div className="grid gap-3">
      {inheritsNote && !windows.length && <p className="text-sm text-muted-foreground">{inheritsNote}</p>}
      <ul className="grid gap-2">
        {[1, 2, 3, 4, 5, 6, 7].map((wd) => {
          const list = windows.map((w, i) => ({ w, i })).filter(({ w }) => w.weekday === wd);
          return (
            <li key={wd} className="grid items-start gap-1 text-sm sm:grid-cols-[110px_minmax(0,1fr)] sm:gap-3">
              <span className="pt-1.5 font-medium capitalize">{formatWeekday(addDays('2030-01-07', wd - 1), locale, 'long')}</span>
              <div className="flex flex-wrap items-center gap-2">
                {list.length === 0 && <span className="pt-1.5 text-muted-foreground">{t('closed')}</span>}
                {list.map(({ w, i }) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-1">
                    <input type="time" step={900} value={w.start} onChange={(e) => update(i, { start: e.target.value })} className="h-7 rounded-sm bg-transparent px-1 text-sm tabular" aria-label={t('from')} />
                    <span className="text-muted-foreground">–</span>
                    <input type="time" step={900} value={w.end} onChange={(e) => update(i, { end: e.target.value })} className="h-7 rounded-sm bg-transparent px-1 text-sm tabular" aria-label={t('to')} />
                    <button type="button" onClick={() => setWindows((ws) => ws.filter((_, j) => j !== i))} className="rounded-sm p-0.5 text-muted-foreground hover:bg-surface" aria-label={tc('remove')}>
                      <X className="size-3.5" />
                    </button>
                  </span>
                ))}
                <Button type="button" size="icon-sm" variant="ghost" onClick={() => setWindows((ws) => [...ws, { weekday: wd, start: '09:00', end: '18:00' }])} aria-label={t('addWindow')}>
                  <Plus />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await saveScheduleAction(resourceType, resourceId, windows);
              if (!res.ok) return void toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
              toast.success(tc('saved'));
              router.refresh();
            })
          }
        >
          {tc('save')}
        </Button>
        <p className="self-center text-xs text-muted-foreground">{t('saveNote')}</p>
      </div>
    </div>
  );
}
