import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { LessonRow } from '@/components/instructor/lesson-row';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorLessons } from '@/server/instructor';
import { addDays, daysInMonth, formatDate, formatMonth, formatWeekday, isoWeekday, isValidLocalDate, toLocalDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

/** Any Monday; used to print localized weekday headers. */
const REF_MONDAY = '2024-01-01';

export default async function InstructorSchedule({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ view?: string; date?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const user = await requirePagePermission(locale, 'instructor.portal');
  const t = await getTranslations('instructorPortal.schedule');
  const today = toLocalDate(new Date());
  const view = sp.view === 'month' ? 'month' : 'week';
  const anchor = sp.date && isValidLocalDate(sp.date) ? sp.date : today;

  if (view === 'month') {
    const first = `${anchor.slice(0, 8)}01`;
    const n = daysInMonth(first);
    const last = addDays(first, n - 1);
    const lessons = await instructorLessons(user.instructorId!, first, last);
    const byDay = new Map<string, number>();
    for (const l of lessons) if (!['cancelled'].includes(l.status)) byDay.set(toLocalDate(l.starts_at), (byDay.get(toLocalDate(l.starts_at)) ?? 0) + 1);
    const lead = isoWeekday(first) - 1;
    const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: n }, (_, i) => addDays(first, i))];
    return (
      <div className="grid gap-5">
        <Header t={t} view={view} title={formatMonth(first, locale)} prev={addDays(first, -1)} next={addDays(last, 1)} />
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i}>{formatWeekday(addDays(REF_MONDAY, i), locale)}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) =>
            d ? (
              <Link
                key={d}
                href={`/instructor/schedule?view=week&date=${d}`}
                className={cn('flex aspect-square flex-col items-center justify-center rounded-md border text-sm hover:border-foreground/40', d === today ? 'border-foreground' : 'border-border', byDay.get(d) ? 'bg-background' : 'bg-transparent text-muted-foreground')}
              >
                <span className="tabular-nums">{Number(d.slice(8))}</span>
                {byDay.get(d) ? <span className="mt-0.5 text-[11px] font-medium text-foreground">{t('lessonsCount', { count: byDay.get(d)! })}</span> : null}
              </Link>
            ) : (
              <span key={`e${i}`} />
            ),
          )}
        </div>
      </div>
    );
  }

  const monday = addDays(anchor, 1 - isoWeekday(anchor));
  const sunday = addDays(monday, 6);
  const lessons = await instructorLessons(user.instructorId!, monday, sunday);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  return (
    <div className="grid gap-5">
      <Header t={t} view={view} title={`${formatDate(monday, locale)} – ${formatDate(sunday, locale)}`} prev={addDays(monday, -7)} next={addDays(monday, 7)} />
      {days.map((d) => {
        const items = lessons.filter((l) => toLocalDate(l.starts_at) === d);
        return (
          <section key={d} aria-labelledby={`d-${d}`}>
            <h2 id={`d-${d}`} className={cn('mb-2 text-sm font-semibold', d === today && 'text-brand')}>
              {formatWeekday(d, locale, 'long')}, {formatDate(d, locale)}
            </h2>
            {items.length ? (
              <ul className="grid gap-2">
                {items.map((l) => (
                  <LessonRow key={l.id} lesson={l} locale={locale} actions={d === today} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('free')}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Header({ t, view, title, prev, next }: { t: Awaited<ReturnType<typeof getTranslations>>; view: 'week' | 'month'; title: string; prev: string; next: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button asChild size="icon-sm" variant="outline">
          <Link href={`/instructor/schedule?view=${view}&date=${prev}`} aria-label={t('previous')}>
            <ChevronLeft />
          </Link>
        </Button>
        <h1 className="text-lg font-semibold">{title}</h1>
        <Button asChild size="icon-sm" variant="outline">
          <Link href={`/instructor/schedule?view=${view}&date=${next}`} aria-label={t('next')}>
            <ChevronRight />
          </Link>
        </Button>
      </div>
      <nav aria-label={t('view')} className="flex gap-1 rounded-md bg-surface p-1 text-sm">
        {(['week', 'month'] as const).map((v) => (
          <Link key={v} href={`/instructor/schedule?view=${v}`} aria-current={view === v ? 'page' : undefined} className={cn('rounded-sm px-3 py-1', view === v ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground')}>
            {t(v)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
