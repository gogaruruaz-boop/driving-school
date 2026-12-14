import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Panel } from '@/components/admin/ui';
import { StatusBadge } from '@/components/booking/status-badge';
import { requirePagePermission } from '@/server/auth/guards';
import { studentHistoryForInstructor } from '@/server/instructor';
import { DomainError } from '@/server/errors';
import { t18n } from '@/lib/i18n-text';
import { formatDate, formatDateTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorStudent({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const h = await studentHistoryForInstructor(user.instructorId!, id).catch((e) => {
    if (e instanceof DomainError) notFound();
    throw e;
  });
  const t = await getTranslations('instructorPortal');
  const tt = await getTranslations('transmission');
  return (
    <div className="grid gap-6">
      <Link href="/instructor/students" className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {t('students.title')}
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{h.student.full_name}</h1>
        <p className="text-sm text-muted-foreground">
          <a href={`tel:${h.student.phone}`}>{formatPhone(h.student.phone)}</a>
          {h.student.preferred_transmission ? ` · ${tt(h.student.preferred_transmission)}` : ''}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={t('students.skills')}>
          <ul className="grid gap-2">
            {h.skills.map((s) => (
              <li key={s.key} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
                <span>{t18n(s.name, locale)}</span>
                <span className="flex items-center gap-2">
                  <span className="flex gap-0.5" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`h-2 w-4 rounded-full ${s.level && n <= s.level ? 'bg-foreground' : 'bg-surface-2'}`} />
                    ))}
                  </span>
                  <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{s.level ? `${s.level}/5` : '—'}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title={t('students.exams')}>
          {h.exams.length ? (
            <ul className="grid gap-2 text-sm">
              {h.exams.map((e, i) => (
                <li key={i}>
                  <span className="font-medium">{t(`exam.outcomes.${e.outcome}`)}</span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {formatDate(e.created_at, locale)} · {t('exam.counts', { minor: e.minor_count, major: e.major_count, critical: e.critical_count })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t('students.noExams')}</p>
          )}
        </Panel>
      </div>
      <Panel title={t('students.notes')}>
        {h.feedback.length ? (
          <ul className="grid gap-3 text-sm">
            {h.feedback.map((f) => (
              <li key={f.booking_id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                <p className="text-xs text-muted-foreground">
                  {formatDate(f.created_at, locale)}
                  {f.instructor ? ` · ${t18n(f.instructor, locale)}` : ''}
                  {f.readiness ? ` · ${t(`readiness.${f.readiness}`)}` : ''}
                </p>
                {f.summary && <p className="mt-1">{f.summary}</p>}
                {f.strengths && <p className="mt-1 text-muted-foreground">{t('feedback.strengths')}: {f.strengths}</p>}
                {f.improvements && <p className="mt-1 text-muted-foreground">{t('feedback.improvements')}: {f.improvements}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('lesson.noPreviousNotes')}</p>
        )}
      </Panel>
      <Panel title={t('students.lessons')}>
        <ul className="divide-y divide-border text-sm">
          {h.lessons.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {formatDateTime(l.starts_at, locale)} · {t18n(l.service, locale)}
                <span className="text-muted-foreground"> · {t18n(l.instructor, locale)}</span>
              </span>
              <StatusBadge status={l.status} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
