import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { addDays, formatTime, formatWeekday, formatDate, toLocalDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export function AvailabilityIndicator({ start, locale, className, compact }: { start: string | null; locale: Locale; className?: string; compact?: boolean }) {
  const t = useTranslations('availability');
  if (!start) {
    return (
      <p className={cn('flex items-center gap-1.5 text-sm text-muted-foreground', compact && 'rounded-md bg-surface px-3 py-2', className)}>
        <span aria-hidden className="size-2 rounded-full bg-status-unavailable" />
        {t('none')}
      </p>
    );
  }
  const date = toLocalDate(Date.parse(start));
  const today = toLocalDate(Date.now());
  const soon = date <= addDays(today, 2);
  const label = date === today ? t('today') : date === addDays(today, 1) ? t('tomorrow') : `${formatWeekday(date, locale)}, ${formatDate(date, locale, 'short')}`;
  if (compact) {
    return (
      <p className={cn('flex items-center gap-2 rounded-md bg-surface px-3 py-2 text-sm', className)}>
        <span aria-hidden className={cn('size-2 shrink-0 rounded-full', soon ? 'bg-success' : 'bg-status-pending')} />
        <span className="text-muted-foreground">{t('next')}:</span>
        <span className="ml-auto font-medium whitespace-nowrap tabular">
          {label} · {formatTime(start, locale)}
        </span>
      </p>
    );
  }
  return (
    <div className={cn('text-sm', className)}>
      <p className="flex items-center gap-1.5 text-muted-foreground">
        <span aria-hidden className={cn('size-2 rounded-full', soon ? 'bg-success' : 'bg-status-pending')} />
        {t('next')}
      </p>
      <p className="font-medium tabular">
        {label} · {formatTime(start, locale)}
      </p>
    </div>
  );
}
