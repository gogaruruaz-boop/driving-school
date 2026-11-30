import { getTranslations } from 'next-intl/server';
import { cn } from '@/lib/utils';
import { filterField } from './ui';

/** Date-range filter (GET form, works without JavaScript). */
export async function RangeFilter({ preset, from, to, extra }: { preset: string; from: string; to: string; extra?: Record<string, string> }) {
  const t = await getTranslations('admin.range');
  const presets = ['today', '7d', '30d', 'month', '90d'];
  return (
    <form method="get" className="flex flex-wrap items-end gap-2">
      {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex flex-wrap gap-1 rounded-md bg-background p-1 ring-1 ring-border">
        {presets.map((p) => (
          <button key={p} type="submit" name="range" value={p} className={cn('h-7 rounded-sm px-2.5 text-xs font-medium', preset === p ? 'bg-graphite text-white' : 'text-muted-foreground hover:text-foreground')}>
            {t(p)}
          </button>
        ))}
      </div>
      <label className="grid gap-0.5 text-[11px] text-muted-foreground">
        {t('from')}
        <input type="date" name="from" defaultValue={from} className={filterField} />
      </label>
      <label className="grid gap-0.5 text-[11px] text-muted-foreground">
        {t('to')}
        <input type="date" name="to" defaultValue={to} className={filterField} />
      </label>
      <button type="submit" name="range" value="custom" className="h-9 rounded-md border border-border bg-background px-3 text-sm hover:bg-surface">
        {t('apply')}
      </button>
    </form>
  );
}
