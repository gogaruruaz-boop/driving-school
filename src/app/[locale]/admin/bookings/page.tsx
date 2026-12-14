import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Download, Plus, TriangleAlert } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Pagination, filterField } from '@/components/admin/ui';
import { StatusBadge } from '@/components/booking/status-badge';
import { requirePagePermission } from '@/server/auth/guards';
import { listBookings } from '@/server/admin/bookings';
import { adminOptions } from '@/server/admin/options';
import { formatMoney } from '@/lib/money';
import { formatDate, formatTime, isValidLocalDate, localToUtc, addDays } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import { t18n } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
const PAGE = 30;

export default async function BookingsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'bookings.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.bookings');
  const ts = await getTranslations('status');
  const tc = await getTranslations('common');
  const opts = await adminOptions();
  const page = Math.max(1, Number(sp.page) || 1);
  const from = sp.from && isValidLocalDate(sp.from) ? new Date(localToUtc(sp.from, '00:00')) : undefined;
  const to = sp.to && isValidLocalDate(sp.to) ? new Date(localToUtc(addDays(sp.to, 1), '00:00')) : undefined;
  const { rows, total } = await listBookings({
    q: sp.q,
    status: sp.status,
    from,
    to,
    vehicleId: sp.vehicle || undefined,
    instructorId: sp.instructor || undefined,
    attention: sp.attention === '1',
    limit: PAGE,
    offset: (page - 1) * PAGE,
    order: sp.order === 'asc' ? 'asc' : 'desc',
  });
  const query = { q: sp.q, status: sp.status, from: sp.from, to: sp.to, vehicle: sp.vehicle, instructor: sp.instructor, attention: sp.attention, order: sp.order };
  const exportQs = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('count', { count: total })}
        actions={
          <>
            {user.permissions.has('reports.export') && (
              <Button asChild variant="outline" size="sm">
                <a href={`/api/admin/export/bookings?${exportQs}`}>
                  <Download />
                  {tc('export')}
                </a>
              </Button>
            )}
            {user.permissions.has('bookings.manage') && (
              <Button asChild variant="brand" size="sm">
                <Link href="/admin/bookings/new">
                  <Plus />
                  {t('new')}
                </Link>
              </Button>
            )}
          </>
        }
      />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-2">
        <input name="q" defaultValue={sp.q} placeholder={t('search')} className={`${filterField} w-56`} aria-label={t('search')} />
        <select name="status" defaultValue={sp.status ?? ''} className={filterField} aria-label={tc('status')}>
          <option value="">{tc('all')}</option>
          <option value="active">{t('activeOnly')}</option>
          {['pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show', 'hold'].map((s) => (
            <option key={s} value={s}>
              {ts(s)}
            </option>
          ))}
        </select>
        <select name="vehicle" defaultValue={sp.vehicle ?? ''} className={filterField} aria-label={t('vehicle')}>
          <option value="">{t('allVehicles')}</option>
          {opts.vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <select name="instructor" defaultValue={sp.instructor ?? ''} className={filterField} aria-label={t('instructor')}>
          <option value="">{t('allInstructors')}</option>
          {opts.instructors.map((i) => (
            <option key={i.id} value={i.id}>
              {t18n(i.name, locale)}
            </option>
          ))}
        </select>
        <input type="date" name="from" defaultValue={sp.from} className={filterField} aria-label={t('from')} />
        <input type="date" name="to" defaultValue={sp.to} className={filterField} aria-label={t('to')} />
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" name="attention" value="1" defaultChecked={sp.attention === '1'} className="size-4 accent-[var(--brand)]" />
          {t('needsAttention')}
        </label>
        <Button type="submit" size="sm" variant="outline">
          {tc('filter')}
        </Button>
      </form>
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>{t('reference')}</Th>
                <Th>{t('when')}</Th>
                <Th>{t('student')}</Th>
                <Th>{t('lesson')}</Th>
                <Th>{t('vehicle')}</Th>
                <Th>{t('instructor')}</Th>
                <Th>{tc('status')}</Th>
                <Th className="text-right">{t('amount')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <Tr key={b.id}>
                  <Td>
                    <Link href={`/admin/bookings/${b.id}`} className="font-mono text-[13px] font-medium hover:underline">
                      {b.reference}
                    </Link>
                    {b.needs_attention && <TriangleAlert className="ml-1.5 inline size-3.5 text-warning" aria-label={t('needsAttention')} />}
                  </Td>
                  <Td className="whitespace-nowrap tabular">
                    {formatDate(b.starts_at, locale, 'short')} · {formatTime(b.starts_at, locale)}
                  </Td>
                  <Td>
                    <span className="block">{b.student_name ?? '—'}</span>
                    <span className="text-xs text-muted-foreground tabular">{formatPhone(b.student_phone)}</span>
                  </Td>
                  <Td className="text-muted-foreground">
                    {t18n(b.service_name, locale)} · {b.duration_minutes}′
                  </Td>
                  <Td className="whitespace-nowrap">{b.vehicle_label}</Td>
                  <Td className="whitespace-nowrap">{t18n(b.instructor_name, locale)}</Td>
                  <Td>
                    <StatusBadge status={b.status} paymentStatus={b.payment_status} />
                  </Td>
                  <Td className="text-right tabular">
                    {formatMoney(b.total_tetri, locale)}
                    {b.paid_tetri > 0 && b.paid_tetri < b.total_tetri && <span className="block text-xs text-muted-foreground">{formatMoney(b.paid_tetri, locale)}</span>}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={t('empty')} />
      )}
      <Pagination page={page} pageSize={PAGE} total={total} baseQuery={query} labels={{ prev: tc('previous'), next: tc('next'), summary: t('pageSummary', { page, pages: Math.max(1, Math.ceil(total / PAGE)) }) }} />
    </>
  );
}
