import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, filterField } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function AuditPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'audit.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.auditPage');
  const rows = await sql<{ id: number; created_at: Date; actor: string | null; actor_role: string | null; action: string; entity_type: string; entity_id: string | null; ip: string | null }[]>`
    select a.id, a.created_at, p.full_name as actor, a.actor_role, a.action, a.entity_type, a.entity_id, a.ip
    from audit_logs a left join profiles p on p.id = a.actor_id
    where true ${sp.q ? sql`and (a.action ilike ${'%' + sp.q + '%'} or a.entity_type ilike ${'%' + sp.q + '%'} or a.entity_id ilike ${'%' + sp.q + '%'})` : sql``}
    order by a.created_at desc limit 200
  `;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <form method="get" className="mb-4 flex gap-2">
        <input name="q" defaultValue={sp.q} placeholder={t('search')} className={`${filterField} w-64`} aria-label={t('search')} />
        <Button size="sm" variant="outline" type="submit">
          {t('filter')}
        </Button>
      </form>
      <TableWrap>
        <Table>
          <thead>
            <tr>
              <Th>{t('time')}</Th>
              <Th>{t('actor')}</Th>
              <Th>{t('action')}</Th>
              <Th>{t('entity')}</Th>
              <Th>IP</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.id}>
                <Td className="whitespace-nowrap tabular">{formatDateTime(r.created_at, locale)}</Td>
                <Td>
                  {r.actor ?? '—'} <span className="text-xs text-muted-foreground">{r.actor_role}</span>
                </Td>
                <Td className="font-mono text-xs">{r.action}</Td>
                <Td className="font-mono text-xs">
                  {r.entity_type} {r.entity_id ? `· ${r.entity_id.slice(0, 36)}` : ''}
                </Td>
                <Td className="font-mono text-xs">{r.ip ?? '—'}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </>
  );
}
