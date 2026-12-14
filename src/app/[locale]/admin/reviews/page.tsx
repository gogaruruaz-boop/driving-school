import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/admin/ui';
import { ModerateButtons } from '@/components/admin/moderate-buttons';
import { Stars } from '@/components/site/blocks';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatDateTime } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function ReviewsAdminPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'reviews.moderate');
  const { status = 'pending' } = await searchParams;
  const t = await getTranslations('admin.reviewsPage');
  const rows = await sql<{ id: string; status: string; display_name: string; comment: string | null; rating_instructor: number; rating_cleanliness: number; rating_overall: number; created_at: Date; reference: string; booking_id: string; instructor: I18nText | null; reports: number }[]>`
    select r.id, r.status, r.display_name, r.comment, r.rating_instructor, r.rating_cleanliness, r.rating_overall, r.created_at, b.reference, b.id as booking_id,
      i.display_name as instructor, (select count(*)::int from review_reports rr where rr.review_id = r.id and rr.resolved_at is null) as reports
    from reviews r join bookings b on b.id = r.booking_id left join instructors i on i.id = r.instructor_id
    where ${status === 'reported' ? sql`exists (select 1 from review_reports rr where rr.review_id = r.id and rr.resolved_at is null)` : sql`r.status = ${status}`}
    order by r.created_at desc limit 100
  `;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {['pending', 'published', 'reported', 'rejected', 'hidden'].map((s) => (
          <Link key={s} href={`/admin/reviews?status=${s}`} className={cn('rounded-full border px-3 py-1 text-xs', s === status ? 'border-foreground bg-foreground text-white' : 'border-border')}>
            {t(`tabs.${s}`)}
          </Link>
        ))}
      </div>
      {rows.length ? (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-lg border border-border bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <Stars value={r.rating_overall} />
                  <span className="font-medium">{r.display_name}</span>
                  <Link href={`/admin/bookings/${r.booking_id}`} className="font-mono text-xs hover:underline">
                    {r.reference}
                  </Link>
                  {r.reports > 0 && <Badge variant="danger">{t('reports', { count: r.reports })}</Badge>}
                </div>
                <ModerateButtons id={r.id} status={r.status} />
              </div>
              {r.comment && <p className="mt-2 text-[15px]">{r.comment}</p>}
              <p className="mt-2 text-xs text-muted-foreground">
                {t('ratings', { instructor: r.rating_instructor, cleanliness: r.rating_cleanliness, overall: r.rating_overall })} · {t18n(r.instructor ?? {}, locale)} · {formatDateTime(r.created_at, locale)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t('empty')} />
      )}
    </>
  );
}
