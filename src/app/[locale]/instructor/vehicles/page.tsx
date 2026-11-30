import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Panel } from '@/components/admin/ui';
import { Badge } from '@/components/ui/badge';
import { IssueReportForm } from '@/components/instructor/instructor-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorReports, instructorVehicles } from '@/server/instructor';
import { formatDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

const SEVERITY_VARIANT = { info: 'neutral', minor: 'info', major: 'warning', critical: 'danger' } as const;

export default async function InstructorVehicles({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  const t = await getTranslations('instructorPortal');
  const tt = await getTranslations('transmission');
  const [vehicles, reports] = await Promise.all([instructorVehicles(user.instructorId!), instructorReports(user.id)]);
  return (
    <div className="grid gap-6">
      <h1 className="text-xl font-semibold">{t('vehicles.title')}</h1>
      {vehicles.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <li key={v.id} className="rounded-lg border border-border bg-background p-4">
              <p className="text-xs text-muted-foreground">{v.code}</p>
              <p className="font-semibold">
                {v.name} {v.year ?? ''}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {tt(v.transmission)}
                {v.plate ? ` · ${v.plate}` : ''} · {v.mileage_km.toLocaleString(locale)} km
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {v.is_primary && <Badge variant="brand">{t('vehicles.primary')}</Badge>}
                {!v.is_bookable || !v.is_active ? <Badge variant="warning">{t('vehicles.unavailable')}</Badge> : null}
                {v.open_reports > 0 && <Badge variant="warning">{t('vehicles.openReports', { count: v.open_reports })}</Badge>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t('issue.noVehicles')}</p>
      )}
      <Panel title={t('issue.title')}>
        <IssueReportForm vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.code} · ${v.name}` }))} />
      </Panel>
      <Panel title={t('issue.history')}>
        {reports.length ? (
          <ul className="divide-y divide-border text-sm">
            {reports.map((r) => (
              <li key={r.id} className="grid gap-1 py-2">
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variant={SEVERITY_VARIANT[r.severity as keyof typeof SEVERITY_VARIANT] ?? 'neutral'}>{t(`issue.severities.${r.severity}` as never)}</Badge>
                  <span className="font-medium">{r.vehicle}</span>
                  <span className="text-muted-foreground">· {formatDate(r.created_at, locale)} · {t(`issue.statuses.${r.status}` as never)}</span>
                </span>
                <span>{r.description}</span>
                {r.resolution_note && <span className="text-muted-foreground">{r.resolution_note}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('issue.none')}</p>
        )}
      </Panel>
    </div>
  );
}
