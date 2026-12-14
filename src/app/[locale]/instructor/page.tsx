import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StatCard } from '@/components/admin/ui';
import { EmptyState } from '@/components/ui/empty-state';
import { LessonRow } from '@/components/instructor/lesson-row';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorLessons, instructorStats } from '@/server/instructor';
import { addDays, formatDate, toLocalDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorToday({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  const t = await getTranslations('instructorPortal.today');
  const today = toLocalDate(new Date());
  const [lessons, tomorrow, stats] = await Promise.all([
    instructorLessons(user.instructorId!, today, today),
    instructorLessons(user.instructorId!, addDays(today, 1), addDays(today, 1)),
    instructorStats(user.instructorId!),
  ]);
  const active = lessons.filter((l) => l.status !== 'cancelled');
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{formatDate(new Date(), locale, 'long')}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t('lessonsToday')} value={stats.today} />
        <StatCard label={t('upcoming')} value={stats.upcoming} />
        <StatCard label={t('monthCompleted')} value={stats.month_completed} hint={t('hours', { hours: stats.month_hours.toFixed(1) })} />
        <StatCard label={t('pendingFeedback')} value={stats.pending_feedback} tone={stats.pending_feedback ? 'warning' : 'default'} />
      </div>
      <section>
        <h2 className="mb-3 font-semibold">{t('todayLessons')}</h2>
        {active.length ? (
          <ul className="grid gap-3">
            {active.map((l) => (
              <LessonRow key={l.id} lesson={l} locale={locale} />
            ))}
          </ul>
        ) : (
          <EmptyState title={t('noLessons')} />
        )}
      </section>
      {tomorrow.filter((l) => l.status !== 'cancelled').length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t('tomorrow')}</h2>
          <ul className="grid gap-3">
            {tomorrow
              .filter((l) => l.status !== 'cancelled')
              .map((l) => (
                <LessonRow key={l.id} lesson={l} locale={locale} actions={false} />
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}
