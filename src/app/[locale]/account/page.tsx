import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Copy } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LessonCard } from '@/components/portal/lesson-card';
import { FavoriteButton } from '@/components/portal/portal-ui';
import { requireUser } from '@/server/auth/guards';
import { studentLessons, studentSummary } from '@/server/portal';
import { getPublicInstructors, getPublicVehicles } from '@/server/catalog';
import { getSettings } from '@/server/settings';
import { checkinQrSvg } from '@/server/booking/manage';
import { t18n } from '@/lib/i18n-text';
import { formatDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function AccountOverview({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.overview');
  const studentId = user.studentId!;
  const [lessons, summary, settings, vehicles, instructors] = await Promise.all([studentLessons(studentId), studentSummary(studentId), getSettings(), getPublicVehicles(), getPublicInstructors()]);
  const next = lessons.upcoming[0];
  const last = lessons.past.find((l) => l.status === 'completed');
  const showInstructors = settings.site.showInstructors;
  const fav = (type: string, id: string) => summary.favorites.some((f) => f.target_type === type && f.target_id === id);
  const qr = next ? await checkinQrSvg(next.reference, locale) : null;
  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">{t('greeting', { name: summary.student.full_name.split(' ')[0] })}</h1>
      <section className="grid gap-4 md:grid-cols-[1fr_auto]">
        <div className="grid gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">{t('nextLesson')}</h2>
          {next ? (
            <LessonCard lesson={next} locale={locale} rules={settings.booking} manageToken={lessons.manageToken(next)} />
          ) : (
            <EmptyState
              title={t('noUpcoming')}
              action={
                <Button asChild variant="brand">
                  <Link href="/booking">{t('book')}</Link>
                </Button>
              }
            />
          )}
        </div>
        {qr && (
          <figure className="grid justify-items-center gap-1 self-end rounded-lg border border-border bg-background p-3">
            <div className="w-32 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
            <figcaption className="text-center text-xs text-muted-foreground">{t('qr')}</figcaption>
          </figure>
        )}
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-sm text-muted-foreground">{t('upcoming')}</p>
          <p className="mt-1 text-2xl font-semibold tabular">{lessons.upcoming.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-sm text-muted-foreground">{t('packageBalance')}</p>
          {summary.packages.filter((p) => p.status === 'active').length ? (
            summary.packages
              .filter((p) => p.status === 'active')
              .map((p) => (
                <p key={p.id} className="mt-1 text-sm">
                  <span className="text-xl font-semibold tabular">{p.lessons_total - p.lessons_used}</span> · {t18n(p.name, locale)}
                  {p.expires_at && <span className="block text-xs text-muted-foreground">{t('until', { date: formatDate(p.expires_at, locale) })}</span>}
                </p>
              ))
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {t('noPackage')}{' '}
              <Link href="/account/payments#packages" className="underline">
                {t('buyPackage')}
              </Link>
            </p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-sm text-muted-foreground">{t('points')}</p>
          <p className="mt-1 text-2xl font-semibold tabular">{summary.points}</p>
          <Link href="/account/rewards" className="text-xs underline">
            {t('rewards')}
          </Link>
        </div>
      </section>
      {last && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-4">
          <div>
            <p className="font-medium">{t('repeatTitle')}</p>
            <p className="text-sm text-muted-foreground">
              {[t18n(last.service_name, locale), last.vehicle_label, showInstructors ? t18n(last.instructor_name, locale) : null].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={`/booking?service=${last.service_id}&transmission=${last.transmission}&duration=${last.duration_minutes}&vehicle=${last.vehicle_id}${showInstructors ? `&instructor=${last.instructor_id}` : ''}`}>{t('repeat')}</Link>
          </Button>
        </section>
      )}
      <section className={showInstructors ? 'grid gap-4 md:grid-cols-2' : 'grid gap-4'}>
        <div className="rounded-lg border border-border bg-background p-4">
          <h2 className="mb-2 font-semibold">{t('favoriteVehicles')}</h2>
          <ul className="grid gap-1 text-sm">
            {vehicles.map((v) => (
              <li key={v.id} className="flex items-center justify-between">
                <Link href={`/booking?vehicle=${v.id}&transmission=${v.transmission}`} className="hover:underline">
                  {v.brand} {v.model} #{v.code}
                </Link>
                <FavoriteButton type="vehicle" id={v.id} active={fav('vehicle', v.id)} label={t('favorite')} />
              </li>
            ))}
          </ul>
        </div>
        {showInstructors && (
          <div className="rounded-lg border border-border bg-background p-4">
            <h2 className="mb-2 font-semibold">{t('favoriteInstructors')}</h2>
            <ul className="grid gap-1 text-sm">
              {instructors.map((i) => (
                <li key={i.id} className="flex items-center justify-between">
                  <Link href={`/booking?instructor=${i.id}`} className="hover:underline">
                    {t18n(i.name, locale)}
                  </Link>
                  <FavoriteButton type="instructor" id={i.id} active={fav('instructor', i.id)} label={t('favorite')} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Copy className="size-4" /> {t('referralCode')}: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-foreground">{summary.student.referral_code}</code>
      </p>
    </div>
  );
}
