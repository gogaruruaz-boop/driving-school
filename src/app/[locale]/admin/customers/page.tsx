import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Download } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Pagination, filterField } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import { listCustomers } from '@/server/crm';
import { sql } from '@/server/db';
import { formatDate } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
const PAGE = 30;

export default async function CustomersPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'customers.view');
  const sp = await searchParams;
  const t = await getTranslations('admin.customers');
  const tc = await getTranslations('common');
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ rows, total }, tags] = await Promise.all([listCustomers(sp.q, sp.tag, PAGE, (page - 1) * PAGE), sql<{ id: string; name: string }[]>`select id, name from customer_tags order by name`]);
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('count', { count: total })}
        actions={
          user.permissions.has('customers.export') && (
            <Button asChild size="sm" variant="outline">
              <a href="/api/admin/export/customers">
                <Download />
                {tc('export')}
              </a>
            </Button>
          )
        }
      />
      <form method="get" className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder={t('search')} className={`${filterField} w-64`} aria-label={t('search')} />
        <select name="tag" defaultValue={sp.tag ?? ''} className={filterField} aria-label={t('tag')}>
          <option value="">{t('allTags')}</option>
          {tags.map((tg) => (
            <option key={tg.id} value={tg.id}>
              {tg.name}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" type="submit">
          {tc('search')}
        </Button>
      </form>
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>{t('name')}</Th>
                <Th>{t('phone')}</Th>
                <Th>{t('completed')}</Th>
                <Th>{t('upcoming')}</Th>
                <Th>{t('noShows')}</Th>
                <Th>{t('lastLesson')}</Th>
                <Th>{t('tags')}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <Tr key={c.id}>
                  <Td>
                    <Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">
                      {c.full_name}
                    </Link>
                    {c.has_account && <span className="ml-2 text-xs text-muted-foreground">{t('account')}</span>}
                  </Td>
                  <Td className="tabular">{formatPhone(c.phone)}</Td>
                  <Td className="tabular">{c.completed}</Td>
                  <Td className="tabular">{c.upcoming}</Td>
                  <Td className="tabular">{c.no_shows || '—'}</Td>
                  <Td>{c.last_lesson ? formatDate(c.last_lesson, locale, 'short') : '—'}</Td>
                  <Td>
                    <span className="flex flex-wrap gap-1">
                      {c.tags.map((tg) => (
                        <Badge key={tg.name} variant="outline">
                          <span className="size-1.5 rounded-full" style={{ background: tg.color }} />
                          {tg.name}
                        </Badge>
                      ))}
                    </span>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={t('empty')} />
      )}
      <Pagination page={page} pageSize={PAGE} total={total} baseQuery={{ q: sp.q, tag: sp.tag }} labels={{ prev: tc('previous'), next: tc('next'), summary: t('pageSummary', { page, pages: Math.max(1, Math.ceil(total / PAGE)) }) }} />
      {user.permissions.has('customers.manage') && (
        <div className="mt-8">
          <ResourceSection resource="customer_tags" locale={locale} canEdit />
        </div>
      )}
    </>
  );
}
