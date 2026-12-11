import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/booking/status-badge';
import { LessonActions } from './portal-ui';
import { getSettings } from '@/server/settings';
import { formatMoney } from '@/lib/money';
import { formatDate, formatTime, formatWeekday, toLocalDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import type { StudentLesson } from '@/server/portal';
import type { BookingRules } from '@/lib/settings-schema';
import type { Locale } from '@/lib/locales';

export async function LessonCard({ lesson, locale, rules, manageToken }: { lesson: StudentLesson; locale: Locale; rules: BookingRules; manageToken: string | null }) {
  const t = await getTranslations('account.lessons');
  const { showInstructors } = (await getSettings()).site;
  const hours = (lesson.starts_at.getTime() - Date.now()) / 3_600_000;
  const active = ['pending', 'confirmed'].includes(lesson.status);
  const canCancel = active && rules.allowStudentCancel && hours > 0 && (hours >= rules.cancellationNoticeHours || rules.allowLateCancellation);
  const canReschedule = active && rules.allowStudentReschedule && hours >= rules.rescheduleNoticeHours && lesson.reschedule_count < rules.maxReschedules;
  return (
    <article className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            {formatWeekday(toLocalDate(lesson.starts_at), locale, 'long')}, {formatDate(lesson.starts_at, locale, 'medium')} · {formatTime(lesson.starts_at, locale)}–{formatTime(lesson.ends_at, locale)}
          </p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {[t18n(lesson.service_name, locale), lesson.vehicle_label, showInstructors ? t18n(lesson.instructor_name, locale) : null].filter(Boolean).join(' · ')}
          </p>
          <p className="text-sm text-muted-foreground">{t18n(lesson.location_name, locale)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <StatusBadge status={lesson.status} paymentStatus={lesson.payment_status} />
          <span className="text-sm tabular">{formatMoney(lesson.total_tetri, locale)}</span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {active && manageToken && (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/manage/${manageToken}`}>{t('details')}</Link>
          </Button>
        )}
        {active && (
          <LessonActions
            lesson={{
              id: lesson.id,
              serviceId: lesson.service_id,
              transmission: lesson.transmission,
              durationMinutes: lesson.duration_minutes,
              vehicleId: lesson.vehicle_preference === 'specific' ? lesson.vehicle_id : null,
              instructorId: lesson.instructor_preference === 'specific' ? lesson.instructor_id : null,
              canCancel,
              canReschedule,
            }}
          />
        )}
        {lesson.status === 'completed' && !lesson.has_review && manageToken && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/review/${manageToken}?b=${lesson.id}`}>{t('review')}</Link>
          </Button>
        )}
        {['completed', 'cancelled', 'no_show'].includes(lesson.status) && (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/booking?service=${lesson.service_id}&transmission=${lesson.transmission}&duration=${lesson.duration_minutes}${lesson.vehicle_preference === 'specific' ? `&vehicle=${lesson.vehicle_id}` : ''}${lesson.instructor_preference === 'specific' ? `&instructor=${lesson.instructor_id}` : ''}`}>{t('bookAgain')}</Link>
          </Button>
        )}
      </div>
    </article>
  );
}
