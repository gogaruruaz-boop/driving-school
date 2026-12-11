import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { requireUser } from '@/server/auth/guards';
import { studentProgress } from '@/server/portal';
import { formatDate } from '@/lib/time';
import { t18n } from '@/lib/i18n-text';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';
import { getSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export default async function ProgressPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.progress');
  const [p, settings] = await Promise.all([studentProgress(user.studentId!), getSettings()]);
  const assessed = p.skills.filter((s) => s.level !== null);
  return (
    <div className="grid gap-8">
      <div>
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('intro')}</p>
      </div>
      <section className="rounded-lg border border-border bg-background p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">{t('readiness')}</h2>
          {p.readiness?.readiness ? <Badge variant="brand">{t(`readinessLevels.${p.readiness.readiness}`)}</Badge> : <Badge variant="outline">{t('notAssessed')}</Badge>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t('readinessNote')}</p>
      </section>
      <section className="rounded-lg border border-border bg-background p-5">
        <h2 className="mb-4 font-semibold">{t('skills')}</h2>
        {assessed.length === 0 && <p className="mb-4 text-sm text-muted-foreground">{t('noSkills')}</p>}
        <ul className="grid gap-4 sm:grid-cols-2">
          {p.skills.map((s) => (
            <li key={s.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{t18n(s.name, locale)}</span>
                <span className="text-muted-foreground">{s.level ? t(`levels.${s.level}`) : '—'}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-1" role="img" aria-label={`${t18n(s.name, locale)}: ${s.level ?? 0}/5`}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <span key={i} className={cn('h-1.5 rounded-full', s.level && i <= s.level ? 'bg-brand' : 'bg-surface-2')} />
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">{t('scale')}</p>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">{t('feedback')}</h2>
        {p.feedback.length ? (
          p.feedback.map((f) => (
            <article key={f.id} className="rounded-lg border border-border bg-background p-4 text-sm">
              <p className="text-xs text-muted-foreground">
                {[formatDate(f.created_at, locale), t18n(f.service, locale), settings.site.showInstructors ? t18n(f.instructor ?? {}, locale) : null].filter(Boolean).join(' · ')}
              </p>
              {f.summary && <p className="mt-2">{f.summary}</p>}
              {f.strengths && (
                <p className="mt-2">
                  <span className="font-medium">{t('strengths')}:</span> {f.strengths}
                </p>
              )}
              {f.improvements && (
                <p className="mt-1">
                  <span className="font-medium">{t('improvements')}:</span> {f.improvements}
                </p>
              )}
              {f.next_topics && (
                <p className="mt-1">
                  <span className="font-medium">{t('nextTopics')}:</span> {f.next_topics}
                </p>
              )}
            </article>
          ))
        ) : (
          <EmptyState title={t('noFeedback')} />
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">{t('mockExams')}</h2>
        <Alert variant="info">{t('mockDisclaimer')}</Alert>
        {p.mock.length ? (
          p.mock.map((m) => (
            <article key={m.id} className="rounded-lg border border-border bg-background p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{formatDate(m.created_at, locale)}</p>
                <Badge variant={m.outcome === 'ready' ? 'success' : m.outcome === 'needs_practice' ? 'warning' : 'danger'}>{t(`outcomes.${m.outcome}`)}</Badge>
              </div>
              <p className="mt-1 text-muted-foreground">{t('mistakeCounts', { minor: m.minor_count, major: m.major_count, critical: m.critical_count })}</p>
              {m.mistakes.length > 0 && (
                <ul className="mt-2 grid gap-1">
                  {m.mistakes.map((x, i) => (
                    <li key={i}>
                      {t18n(x.name, locale)} × {x.count} <span className="text-xs text-muted-foreground">({t(`severity.${x.severity}`)})</span>
                      {x.note ? ` — ${x.note}` : ''}
                    </li>
                  ))}
                </ul>
              )}
              {m.comment && <p className="mt-2">{m.comment}</p>}
              {(m.recommended_lessons > 0 || m.recommended_topics) && (
                <p className="mt-2 text-muted-foreground">
                  {t('recommended', { count: m.recommended_lessons })} {m.recommended_topics ? `· ${m.recommended_topics}` : ''}
                </p>
              )}
            </article>
          ))
        ) : (
          <EmptyState title={t('noMock')} />
        )}
      </section>
    </div>
  );
}
