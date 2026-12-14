import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Panel, KeyValue } from '@/components/admin/ui';
import { StatusBadge } from '@/components/booking/status-badge';
import { FeedbackForm, IssueReportForm, LessonStatusButtons, MockExamForm } from '@/components/instructor/instructor-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorLesson, studentHistoryForInstructor } from '@/server/instructor';
import { evaluationCatalog, lessonEvaluation } from '@/server/training';
import { t18n } from '@/lib/i18n-text';
import { formatDate, formatDateTime, formatTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorLessonPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const lesson = await instructorLesson(user.instructorId!, id);
  if (!lesson) notFound();
  const t = await getTranslations('instructorPortal');
  const tt = await getTranslations('transmission');
  const [evaluation, catalog, history] = await Promise.all([
    lessonEvaluation(lesson.id),
    evaluationCatalog(),
    lesson.student_id ? studentHistoryForInstructor(user.instructorId!, lesson.student_id) : Promise.resolve(null),
  ]);
  const canEvaluate = ['in_progress', 'completed'].includes(lesson.status) && !!lesson.student_id;
  const previous = history?.feedback.filter((f) => f.booking_id !== lesson.id).slice(0, 3) ?? [];
  return (
    <div className="grid gap-6">
      <Link href="/instructor" className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {t('lesson.back')}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{t18n(lesson.service, locale)}</h1>
          <p className="text-sm text-muted-foreground">
            {formatDate(lesson.starts_at, locale, 'long')} · {formatTime(lesson.starts_at, locale)}–{formatTime(lesson.ends_at, locale)} · {lesson.reference}
          </p>
        </div>
        <StatusBadge status={lesson.status} />
      </div>
      <LessonStatusButtons id={lesson.id} status={lesson.status} checkedIn={!!lesson.checked_in_at} startsAt={lesson.starts_at.toISOString()} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('lesson.details')}>
          <KeyValue
            items={[
              [t('lesson.student'), lesson.student_id ? <Link href={`/instructor/students/${lesson.student_id}`} className="underline-offset-4 hover:underline">{lesson.student_name}</Link> : '—'],
              [t('lesson.phone'), lesson.student_phone ? <a href={`tel:${lesson.student_phone}`}>{formatPhone(lesson.student_phone)}</a> : '—'],
              [t('lesson.vehicle'), `${lesson.vehicle_code} · ${lesson.vehicle}${lesson.plate ? ` · ${lesson.plate}` : ''} · ${tt(lesson.transmission)}`],
              [t('lesson.location'), t18n(lesson.location, locale)],
              [t('lesson.checkedInAt'), lesson.checked_in_at ? formatDateTime(lesson.checked_in_at, locale) : '—'],
              [t('lesson.notes'), lesson.customer_notes || '—'],
            ]}
          />
        </Panel>
        <Panel title={t('lesson.previousNotes')}>
          {previous.length ? (
            <ul className="grid gap-3 text-sm">
              {previous.map((f) => (
                <li key={f.booking_id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                  <p className="text-xs text-muted-foreground">
                    {formatDate(f.created_at, locale)}
                    {f.instructor ? ` · ${t18n(f.instructor, locale)}` : ''}
                    {f.readiness ? ` · ${t(`readiness.${f.readiness}`)}` : ''}
                  </p>
                  {f.summary && <p className="mt-1">{f.summary}</p>}
                  {f.improvements && <p className="mt-1 text-muted-foreground">{t('feedback.improvements')}: {f.improvements}</p>}
                  {f.next_topics && <p className="mt-1 text-muted-foreground">{t('feedback.nextTopics')}: {f.next_topics}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t('lesson.noPreviousNotes')}</p>
          )}
        </Panel>
      </div>
      <Panel title={lesson.is_mock_exam ? t('exam.title') : t('feedback.title')}>
        {!canEvaluate ? (
          <p className="text-sm text-muted-foreground">{t('lesson.evaluateAfter')}</p>
        ) : lesson.is_mock_exam ? (
          <MockExamForm
            bookingId={lesson.id}
            criteria={catalog.criteria}
            initial={{
              durationMinutes: evaluation.exam?.duration_minutes ? String(evaluation.exam.duration_minutes) : '',
              outcome: evaluation.exam?.outcome ?? 'needs_practice',
              comment: evaluation.exam?.comment ?? '',
              recommendedLessons: String(evaluation.exam?.recommended_lessons ?? 0),
              recommendedTopics: evaluation.exam?.recommended_topics ?? '',
              counts: Object.fromEntries(evaluation.mistakes.map((m) => [m.criterion_key, m.count])),
            }}
          />
        ) : (
          <FeedbackForm
            bookingId={lesson.id}
            skills={catalog.skills}
            initial={{
              summary: evaluation.feedback?.summary ?? '',
              strengths: evaluation.feedback?.strengths ?? '',
              improvements: evaluation.feedback?.improvements ?? '',
              nextTopics: evaluation.feedback?.next_topics ?? '',
              readiness: evaluation.feedback?.readiness ?? '',
              visibleToStudent: evaluation.feedback?.visible_to_student ?? true,
              levels: Object.fromEntries(evaluation.skills.map((s) => [s.skill_key, s.level])),
            }}
          />
        )}
      </Panel>
      <Panel title={t('issue.titleForLesson')}>
        <IssueReportForm vehicles={[{ id: lesson.vehicle_id, label: `${lesson.vehicle_code} · ${lesson.vehicle}` }]} bookingId={lesson.id} />
      </Panel>
    </div>
  );
}

