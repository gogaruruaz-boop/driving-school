import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { toLocalDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorsAdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructors.view');
  const t = await getTranslations('admin.instructorsPage');
  const tt = await getTranslations('transmission');
  const monthStart = `${toLocalDate(Date.now()).slice(0, 7)}-01`;
  const list = await sql<{ id: string; name: I18nText; transmissions: string[]; is_active: boolean; email: string | null; lessons_month: number; upcoming: number; pending_requests: number }[]>`
    select i.id, i.display_name as name, i.transmissions, i.is_active, p.email,
      (select count(*)::int from bookings b where b.instructor_id = i.id and b.status = 'completed' and b.starts_at >= ${monthStart}::date) as lessons_month,
      (select count(*)::int from bookings b where b.instructor_id = i.id and b.status in ('pending', 'confirmed') and b.starts_at > now()) as upcoming,
      (select count(*)::int from availability_exceptions e where e.resource_type = 'instructor' and e.resource_id = i.id and e.status = 'requested') as pending_requests
    from instructors i left join profiles p on p.id = i.profile_id order by i.sort_order
  `;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((i) => (
          <Link key={i.id} href={`/admin/instructors/${i.id}`} className="group rounded-lg border border-border bg-background p-5 hover:shadow-md">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold group-hover:underline">{t18n(i.name, locale)}</p>
              {!i.is_active && <Badge variant="outline">{t('inactive')}</Badge>}
              {i.pending_requests > 0 && <Badge variant="warning">{t('requests', { count: i.pending_requests })}</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{i.transmissions.map((x) => tt(x as 'manual')).join(', ')}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">{t('lessonsMonth')}</dt>
                <dd className="tabular">{i.lessons_month}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t('upcoming')}</dt>
                <dd className="tabular">{i.upcoming}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">{i.email ?? t('noAccount')}</p>
          </Link>
        ))}
      </div>
      {user.permissions.has('instructors.manage') && <ResourceSection resource="instructors" locale={locale} canEdit />}
    </>
  );
}
