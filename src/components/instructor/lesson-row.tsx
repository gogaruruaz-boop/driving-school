import { getTranslations } from 'next-intl/server';
import { ChevronRight, MapPin, Phone } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { StatusBadge } from '@/components/booking/status-badge';
import { Badge } from '@/components/ui/badge';
import { LessonStatusButtons } from './instructor-ui';
import { t18n } from '@/lib/i18n-text';
import { formatTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import type { InstructorLesson } from '@/server/instructor';
import type { Locale } from '@/lib/locales';

/** One lesson in the instructor's list. Students are shown by name only to their own instructor. */
export async function LessonRow({ lesson: l, locale, actions = true }: { lesson: InstructorLesson; locale: Locale; actions?: boolean }) {
  const t = await getTranslations('instructorPortal.lesson');
  const tt = await getTranslations('transmission');
  const needsEvaluation = l.status === 'completed' && !(l.is_mock_exam ? l.has_exam : l.has_feedback);
  return (
    <li className="rounded-lg border border-border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold tabular-nums">
            {formatTime(l.starts_at, locale)}–{formatTime(l.ends_at, locale)}
            <span className="ml-2 font-normal text-muted-foreground">{t18n(l.service, locale)}</span>
          </p>
          <p className="mt-1 text-sm">{l.student_name ?? t('noStudent')}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>
              {l.vehicle_code} · {l.vehicle} · {tt(l.transmission)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" />
              {t18n(l.location, locale)}
            </span>
            {l.student_phone && (
              <a href={`tel:${l.student_phone}`} className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
                <Phone className="size-3" />
                {formatPhone(l.student_phone)}
              </a>
            )}
          </p>
          {l.customer_notes && <p className="mt-2 rounded-sm bg-surface px-2 py-1 text-xs">{l.customer_notes}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge status={l.status} />
          {l.checked_in_at && l.status !== 'completed' && <Badge variant="info">{t('checkedInBadge')}</Badge>}
          {needsEvaluation && <Badge variant="warning">{l.is_mock_exam ? t('examPending') : t('feedbackPending')}</Badge>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {actions ? <LessonStatusButtons id={l.id} status={l.status} checkedIn={!!l.checked_in_at} startsAt={l.starts_at.toISOString()} /> : <span />}
        <Link href={`/instructor/lessons/${l.id}`} className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
          {t('open')}
          <ChevronRight className="size-4" />
        </Link>
      </div>
    </li>
  );
}
