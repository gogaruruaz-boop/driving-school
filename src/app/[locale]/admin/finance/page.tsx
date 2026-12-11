import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Panel, StatCard } from '@/components/admin/ui';
import { RangeFilter } from '@/components/admin/range-filter';
import { MonthlyBarsChart } from '@/components/admin/charts';
import { BarList } from '@/components/admin/bar-list';
import { CompensationControls, CompensationRowActions } from '@/components/admin/finance-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { costPerLesson, dashboardKpis, expenseBreakdown, monthlyRevenue, presetRange, revenueBy, unallocatedRevenue, vehicleProfitability } from '@/server/reports';
import { sql } from '@/server/db';
import { formatMoney } from '@/lib/money';
import { formatDate, formatMonth, toLocalDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function FinancePage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'finance.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.financePage');
  const tt = await getTranslations('transmission');
  const range = presetRange(sp.range ?? 'month', { from: sp.from, to: sp.to });
  const [k, byService, byVehicle, byInstructor, byTransmission, unallocated, expenses, profit, cpl, monthly, outstanding, compensation] = await Promise.all([
    dashboardKpis(range),
    revenueBy(range, 'service'),
    revenueBy(range, 'vehicle'),
    revenueBy(range, 'instructor'),
    revenueBy(range, 'transmission'),
    unallocatedRevenue(range),
    expenseBreakdown(range),
    vehicleProfitability(range),
    costPerLesson(range),
    monthlyRevenue(12),
    sql<{ id: string; reference: string; starts_at: Date; student: string | null; due: number }[]>`
      select b.id, b.reference, b.starts_at, s.full_name as student, (b.total_tetri - b.paid_tetri) as due
      from bookings b left join students s on s.id = b.student_id
      where b.status in ('completed', 'no_show', 'in_progress') and b.payment_status in ('unpaid', 'partially_paid') and b.total_tetri > b.paid_tetri
      order by b.starts_at desc limit 50
    `,
    sql<{ id: string; name: I18nText; period_start: string; period_end: string; lessons_count: number; minutes_total: number; amount_tetri: number; status: string }[]>`
      select c.id, i.display_name as name, c.period_start, c.period_end, c.lessons_count, c.minutes_total, c.amount_tetri, c.status
      from instructor_compensation c join instructors i on i.id = c.instructor_id order by c.period_start desc, i.sort_order limit 60
    `,
  ]);
  const money = (v: number) => formatMoney(v, locale, { compact: true });
  const exportQs = new URLSearchParams({ range: range.preset, from: range.from, to: range.to }).toString();
  const today = toLocalDate(Date.now());
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('disclaimer')}
        actions={
          user.permissions.has('reports.export') && (
            <>
              <Button asChild size="sm" variant="outline">
                <a href={`/api/admin/export/finance?${exportQs}`}>
                  <Download />
                  {t('exportReport')}
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href="/api/admin/export/payments">
                  <Download />
                  {t('exportPayments')}
                </a>
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href="/api/admin/export/expenses">
                  <Download />
                  {t('exportExpenses')}
                </a>
              </Button>
            </>
          )
        }
      />
      <div className="mb-6">
        <RangeFilter preset={range.preset} from={range.from} to={range.to} />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t('confirmedRevenue')} value={money(k.revenue.range.net)} hint={t('grossRefunds', { gross: money(k.revenue.range.gross), refunds: money(k.revenue.range.refunded) })} tone="success" />
        <StatCard label={t('expenses')} value={money(k.expenses)} />
        <StatCard label={t('profitEstimate')} value={money(k.profitEstimate)} hint={t('profitHint')} tone={k.profitEstimate < 0 ? 'danger' : 'default'} />
        <StatCard label={t('costPerLesson')} value={cpl.perLesson !== null ? money(cpl.perLesson) : '—'} hint={t('lessonsCompleted', { count: cpl.lessons })} />
        <StatCard label={t('outstanding')} value={money(k.outstanding.amount)} hint={t('outstandingCount', { count: k.outstanding.count })} tone={k.outstanding.amount ? 'warning' : 'default'} />
        <StatCard label={t('packagesGifts')} value={money((unallocated.package ?? 0) + (unallocated.gift_certificate ?? 0))} hint={t('packagesGiftsHint')} />
      </div>
      <Panel title={t('monthlyTitle')} className="mb-6">
        <MonthlyBarsChart data={monthly.map((m) => ({ label: formatMonth(`${m.month}-01`, locale), revenue: m.revenue, expenses: m.expenses }))} labels={{ empty: t('noData'), revenue: t('revenue'), expenses: t('expenses'), title: t('monthlyTitle') }} />
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground">{t('showTable')}</summary>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1">{t('month')}</th>
                <th className="py-1 text-right">{t('revenue')}</th>
                <th className="py-1 text-right">{t('expenses')}</th>
                <th className="py-1 text-right">{t('profitEstimate')}</th>
              </tr>
            </thead>
            <tbody>
              {monthly.map((m) => (
                <tr key={m.month} className="border-t border-border">
                  <td className="py-1 capitalize">{formatMonth(`${m.month}-01`, locale)}</td>
                  <td className="py-1 text-right tabular">{money(m.revenue)}</td>
                  <td className="py-1 text-right tabular">{money(m.expenses)}</td>
                  <td className="py-1 text-right tabular">{money(m.revenue - m.expenses)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Panel>
      <div className="mb-6 grid gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <Panel title={t('byLessonType')}>
          <BarList rows={byService.map((r) => ({ label: t18n(r.label as I18nText, locale), value: r.amount }))} format={money} empty={t('noData')} />
        </Panel>
        <Panel title={t('byTransmission')}>
          <BarList rows={byTransmission.map((r) => ({ label: tt(r.key as 'manual'), value: r.amount }))} format={money} empty={t('noData')} />
        </Panel>
        <Panel title={t('byVehicle')}>
          <BarList rows={byVehicle.map((r) => ({ label: String(r.label), value: r.amount }))} format={money} empty={t('noData')} />
        </Panel>
        <Panel title={t('byInstructor')}>
          <BarList rows={byInstructor.map((r) => ({ label: t18n(r.label as I18nText, locale), value: r.amount }))} format={money} empty={t('noData')} />
        </Panel>
      </div>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title={t('expenseBreakdown')}>
          <BarList rows={expenses.map((e) => ({ label: t18n(e.name, locale), value: e.amount }))} format={money} empty={t('noData')} />
        </Panel>
        <Panel title={t('vehicleProfitability')} bodyClassName="p-0">
          <TableWrap className="rounded-none border-0">
            <Table>
              <thead>
                <tr>
                  <Th>{t('vehicle')}</Th>
                  <Th className="text-right">{t('lessons')}</Th>
                  <Th className="text-right">{t('revenue')}</Th>
                  <Th className="text-right">{t('expenses')}</Th>
                  <Th className="text-right">{t('result')}</Th>
                </tr>
              </thead>
              <tbody>
                {profit.map((p) => (
                  <Tr key={p.id}>
                    <Td>{p.label}</Td>
                    <Td className="text-right tabular">{p.lessons}</Td>
                    <Td className="text-right tabular">{money(p.revenue)}</Td>
                    <Td className="text-right tabular">{money(p.expenses)}</Td>
                    <Td className={`text-right tabular ${p.revenue - p.expenses < 0 ? 'text-danger' : ''}`}>{money(p.revenue - p.expenses)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={t('outstandingTitle')} bodyClassName="p-0">
          {outstanding.length ? (
            <ul className="divide-y divide-border text-sm">
              {outstanding.map((o) => (
                <li key={o.id} className="flex justify-between gap-3 px-4 py-2.5">
                  <a href={`/${locale}/admin/bookings/${o.id}`} className="hover:underline">
                    <span className="font-mono text-xs">{o.reference}</span> · {formatDate(o.starts_at, locale, 'short')} · {o.student ?? '—'}
                  </a>
                  <span className="tabular text-warning">{money(o.due)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">{t('noOutstanding')}</p>
          )}
        </Panel>
        <Panel title={t('compensationTitle')} actions={user.permissions.has('finance.manage') ? <CompensationControls defaultFrom={`${today.slice(0, 7)}-01`} defaultTo={today} /> : undefined} bodyClassName="p-0">
          {compensation.length ? (
            <ul className="divide-y divide-border text-sm">
              {compensation.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                  <span>
                    {t18n(c.name, locale)} · {formatDate(c.period_start, locale, 'short')}–{formatDate(c.period_end, locale, 'short')}
                    <span className="block text-xs text-muted-foreground">
                      {t('compLine', { lessons: c.lessons_count, hours: Math.round(c.minutes_total / 6) / 10 })} · {t(`compStatus.${c.status}`)}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="tabular">{money(c.amount_tetri)}</span>
                    {user.permissions.has('finance.manage') && <CompensationRowActions id={c.id} status={c.status} />}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">{t('noCompensation')}</p>
          )}
        </Panel>
      </div>
    </>
  );
}
