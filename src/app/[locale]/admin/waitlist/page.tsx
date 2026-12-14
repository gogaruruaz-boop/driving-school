import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader } from '@/components/admin/ui';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatDate, formatDateTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function WaitlistAdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'waitlist.manage');
  const t = await getTranslations('admin.waitlistPage');
  const tt = await getTranslations('transmission');
  const rows = await sql<{ id: string; status: string; preferred_date: string; time_from: string; time_to: string; transmission: string; duration_minutes: number; created_at: Date; offer_expires_at: Date | null; student: string; phone: string; service: I18nText }[]>`
    select w.id, w.status, w.preferred_date, w.time_from::text, w.time_to::text, w.transmission, w.duration_minutes, w.created_at, w.offer_expires_at,
      s.full_name as student, s.phone, sv.name as service
    from waiting_list_entries w join students s on s.id = w.student_id join services sv on sv.id = w.service_id
    where w.preferred_date >= (now() at time zone 'Asia/Tbilisi')::date - 7
    order by w.preferred_date, w.created_at limit 200
  `;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>{t('date')}</Th>
                <Th>{t('window')}</Th>
                <Th>{t('student')}</Th>
                <Th>{t('lesson')}</Th>
                <Th>{t('status')}</Th>
                <Th>{t('joined')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((w) => (
                <Tr key={w.id}>
                  <Td>{formatDate(w.preferred_date, locale)}</Td>
                  <Td className="tabular">
                    {w.time_from.slice(0, 5)}–{w.time_to.slice(0, 5)}
                  </Td>
                  <Td>
                    {w.student} <span className="block text-xs text-muted-foreground tabular">{formatPhone(w.phone)}</span>
                  </Td>
                  <Td>
                    {t18n(w.service, locale)} · {tt(w.transmission as 'manual')} · {w.duration_minutes}′
                  </Td>
                  <Td>
                    <Badge variant={w.status === 'offered' ? 'warning' : w.status === 'booked' ? 'success' : 'outline'}>{t(`statuses.${w.status}`)}</Badge>
                    {w.status === 'offered' && w.offer_expires_at && <span className="block text-xs text-muted-foreground">{t('until', { time: formatDateTime(w.offer_expires_at, locale) })}</span>}
                  </Td>
                  <Td className="whitespace-nowrap">{formatDateTime(w.created_at, locale)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={t('empty')} />
      )}
    </>
  );
}
