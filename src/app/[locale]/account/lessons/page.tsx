import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EmptyState } from '@/components/ui/empty-state';
import { LessonCard } from '@/components/portal/lesson-card';
import { requireUser } from '@/server/auth/guards';
import { studentLessons } from '@/server/portal';
import { getSettings } from '@/server/settings';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function LessonsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.lessons');
  const [lessons, settings] = await Promise.all([studentLessons(user.studentId!), getSettings()]);
  return (
    <div className="grid gap-8">
      <section className="grid gap-3">
        <h1 className="text-xl font-semibold">{t('upcoming')}</h1>
        {lessons.upcoming.length ? lessons.upcoming.map((l) => <LessonCard key={l.id} lesson={l} locale={locale} rules={settings.booking} manageToken={lessons.manageToken(l)} />) : <EmptyState title={t('noUpcoming')} />}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">{t('past')}</h2>
        {lessons.past.length ? lessons.past.map((l) => <LessonCard key={l.id} lesson={l} locale={locale} rules={settings.booking} manageToken={lessons.manageToken(l)} />) : <EmptyState title={t('noPast')} />}
      </section>
    </div>
  );
}
