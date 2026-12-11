import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { sql } from '@/server/db';
import type { Locale } from '@/lib/locales';
import { getEnquiryReport } from '@/server/marketing-report';

export const dynamic = 'force-dynamic';

export default async function MarketingPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'marketing.manage');
  const t = await getTranslations('admin.marketingPage');
  const settings = await getSettings();
  const enquiries = await getEnquiryReport();
  const [referrals, attribution] = await Promise.all([
    sql<{ status: string; count: number }[]>`select status, count(*)::int as count from referrals group by status`,
    sql<{ source: string; campaign: string | null; count: number }[]>`
      select coalesce(utm->>'utm_source', source) as source, utm->>'utm_campaign' as campaign, count(*)::int as count
      from bookings where status in ('confirmed', 'in_progress', 'completed', 'no_show') and created_at > now() - interval '90 days'
      group by 1, 2 order by 3 desc limit 12
    `,
  ]);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-6">
        <Panel title={t('enquiries.title')}>
          {!settings.analytics.firstParty && <p className="mb-4 text-sm text-muted-foreground">{t('enquiries.disabled')}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(['whatsapp', 'phone', 'lessons', 'students'] as const).map((key) => <StatCard key={key} label={t(`enquiries.${key}`)} value={enquiries[key]} />)}
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t('enquiries.note')}</p>
          {enquiries.pages.length ? <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border"><th scope="col" className="p-2">{t('enquiries.page')}</th><th scope="col" className="p-2">{t('enquiries.whatsapp')}</th><th scope="col" className="p-2">{t('enquiries.phone')}</th></tr></thead><tbody>{enquiries.pages.map((p) => <tr key={p.path} className="border-b border-border"><th scope="row" className="p-2 font-normal [overflow-wrap:anywhere]">{p.path}</th><td className="p-2 tabular">{p.whatsapp}</td><td className="p-2 tabular">{p.phone}</td></tr>)}</tbody></table></div> : <p className="mt-4 text-sm text-muted-foreground">{t('enquiries.empty')}</p>}
        </Panel>
        <ResourceSection resource="promo_codes" locale={locale} canEdit />
        <ResourceSection resource="promotions" locale={locale} canEdit />
        <ResourceSection resource="gift_certificates" locale={locale} canEdit />
        <ResourceSection resource="campaigns" locale={locale} canEdit />
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title={t('programsTitle')}>
            <ul className="grid gap-2 text-sm">
              <li>
                {t('loyalty')}: <strong>{settings.loyalty.enabled ? t('on') : t('off')}</strong> · {t('pointsPerLesson', { points: settings.loyalty.pointsPerLesson })}
              </li>
              <li>
                {t('referral')}: <strong>{settings.referral.enabled ? t('on') : t('off')}</strong> · {t('referrerPoints', { points: settings.referral.referrerPoints })}
              </li>
              <li className="text-muted-foreground">
                {t('referralStats')}: {referrals.map((r) => `${r.status} ${r.count}`).join(' · ') || '—'}
              </li>
            </ul>
            <Link href="/admin/settings#loyalty" className="mt-3 inline-block text-sm underline">
              {t('configure')}
            </Link>
          </Panel>
          <Panel title={t('attributionTitle')}>
            {attribution.length ? (
              <ul className="grid gap-1.5 text-sm">
                {attribution.map((a, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>
                      {a.source}
                      {a.campaign ? <span className="text-muted-foreground"> · {a.campaign}</span> : null}
                    </span>
                    <span className="tabular">{a.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noAttribution')}</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
