import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Alert } from '@/components/ui/alert';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Pagination, filterField } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { requirePagePermission } from '@/server/auth/guards';
import { env } from '@/server/env';
import { isBogConfigured, isTbcConfigured } from '@/server/payments/providers';
import { sql } from '@/server/db';
import { formatMoney } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
const PAGE = 40;

export default async function PaymentsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'payments.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.paymentsPage');
  const tc = await getTranslations('common');
  const page = Math.max(1, Number(sp.page) || 1);
  const where = sql`true
    ${sp.status ? sql`and p.status = ${sp.status}` : sql``}
    ${sp.method ? sql`and p.method = ${sp.method}` : sql``}
    ${sp.purpose ? sql`and p.purpose = ${sp.purpose}` : sql``}
    ${sp.q ? sql`and (p.reference ilike ${'%' + sp.q + '%'} or s.full_name ilike ${'%' + sp.q + '%'})` : sql``}`;
  const [rows, total] = await Promise.all([
    sql<{ id: string; reference: string; created_at: Date; paid_at: Date | null; purpose: string; method: string; provider: string; status: string; amount_tetri: number; refunded_tetri: number; is_test: boolean; student: string | null; booking_id: string | null }[]>`
      select p.id, p.reference, p.created_at, p.paid_at, p.purpose, p.method, p.provider, p.status, p.amount_tetri, p.refunded_tetri, p.is_test, s.full_name as student, p.booking_id
      from payments p left join students s on s.id = p.student_id where ${where} order by p.created_at desc limit ${PAGE} offset ${(page - 1) * PAGE}
    `,
    sql<{ n: number }[]>`select count(*)::int as n from payments p left join students s on s.id = p.student_id where ${where}`,
  ]);
  const providers = [
    { key: 'bog', name: 'Bank of Georgia', configured: isBogConfigured() },
    { key: 'tbc', name: 'TBC Bank', configured: isTbcConfigured() },
  ];
  return (
    <>
      <PageHeader title={t('title')} description={t('count', { count: total[0].n })} />
      <Alert variant={env.paymentsMode === 'live' ? 'info' : 'warning'} className="mb-6" title={env.paymentsMode === 'live' ? t('liveMode') : t('testMode')}>
        {providers.map((p) => `${p.name}: ${p.configured ? t('configured') : t('notConfigured')}`).join(' · ')}
      </Alert>
      <form method="get" className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder={t('search')} className={`${filterField} w-56`} aria-label={t('search')} />
        <select name="status" defaultValue={sp.status ?? ''} className={filterField} aria-label={tc('status')}>
          <option value="">{tc('all')}</option>
          {['pending', 'succeeded', 'failed', 'cancelled', 'expired'].map((s) => (
            <option key={s} value={s}>
              {t(`statuses.${s}`)}
            </option>
          ))}
        </select>
        <select name="method" defaultValue={sp.method ?? ''} className={filterField} aria-label={t('method')}>
          <option value="">{t('allMethods')}</option>
          {['cash', 'card_on_site', 'bank_transfer', 'online'].map((m) => (
            <option key={m} value={m}>
              {t(`methods.${m}`)}
            </option>
          ))}
        </select>
        <select name="purpose" defaultValue={sp.purpose ?? ''} className={filterField} aria-label={t('purpose')}>
          <option value="">{t('allPurposes')}</option>
          {['booking', 'deposit', 'package', 'gift_certificate'].map((m) => (
            <option key={m} value={m}>
              {t(`purposes.${m}`)}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" type="submit">
          {tc('filter')}
        </Button>
      </form>
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>{t('reference')}</Th>
                <Th>{t('date')}</Th>
                <Th>{t('customer')}</Th>
                <Th>{t('purpose')}</Th>
                <Th>{t('method')}</Th>
                <Th>{tc('status')}</Th>
                <Th className="text-right">{t('amount')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    {p.booking_id ? (
                      <a href={`/${locale}/admin/bookings/${p.booking_id}`} className="font-mono text-[13px] hover:underline">
                        {p.reference}
                      </a>
                    ) : (
                      <span className="font-mono text-[13px]">{p.reference}</span>
                    )}
                    {p.is_test && (
                      <Badge variant="warning" className="ml-2">
                        TEST
                      </Badge>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">{formatDateTime(p.paid_at ?? p.created_at, locale)}</Td>
                  <Td>{p.student ?? '—'}</Td>
                  <Td>{t(`purposes.${p.purpose}`)}</Td>
                  <Td>
                    {t(`methods.${p.method}`)} <span className="text-xs text-muted-foreground">· {p.provider}</span>
                  </Td>
                  <Td>
                    <Badge variant={p.status === 'succeeded' ? 'success' : p.status === 'pending' ? 'warning' : 'outline'}>{t(`statuses.${p.status}`)}</Badge>
                  </Td>
                  <Td className="text-right tabular">
                    {formatMoney(p.amount_tetri, locale)}
                    {p.refunded_tetri > 0 && <span className="block text-xs text-danger">−{formatMoney(p.refunded_tetri, locale)}</span>}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={t('empty')} />
      )}
      <Pagination page={page} pageSize={PAGE} total={total[0].n} baseQuery={{ q: sp.q, status: sp.status, method: sp.method, purpose: sp.purpose }} labels={{ prev: tc('previous'), next: tc('next'), summary: t('pageSummary', { page, pages: Math.max(1, Math.ceil(total[0].n / PAGE)) }) }} />
    </>
  );
}
