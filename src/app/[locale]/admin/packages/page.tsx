import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PageHeader, Panel } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { SellPackage } from '@/components/admin/sell-package';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatMoney } from '@/lib/money';
import { formatDate } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function PackagesAdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, ['services.manage', 'payments.record']);
  const t = await getTranslations('admin.packagesPage');
  const [packages, purchases] = await Promise.all([
    sql<{ id: string; name: I18nText; price_tetri: number }[]>`select id, name, price_tetri from lesson_packages where is_active order by sort_order`,
    sql<{ id: string; student_id: string; student: string; name: I18nText; lessons_total: number; lessons_used: number; status: string; expires_at: Date | null; price_tetri: number }[]>`
      select pp.id, pp.student_id, s.full_name as student, lp.name, pp.lessons_total, pp.lessons_used, pp.status, pp.expires_at, pp.price_tetri
      from package_purchases pp join students s on s.id = pp.student_id join lesson_packages lp on lp.id = pp.package_id
      order by pp.created_at desc limit 50
    `,
  ]);
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-6">
        {user.permissions.has('services.manage') && <ResourceSection resource="packages" locale={locale} canEdit />}
        {user.permissions.has('payments.record') && (
          <Panel title={t('sellTitle')}>
            <SellPackage packages={packages.map((p) => ({ id: p.id, label: `${t18n(p.name, locale)} · ${formatMoney(p.price_tetri, locale)}` }))} />
          </Panel>
        )}
        <Panel title={t('purchasesTitle')} bodyClassName="p-0">
          <TableWrap className="rounded-none border-0">
            <Table>
              <thead>
                <tr>
                  <Th>{t('customer')}</Th>
                  <Th>{t('package')}</Th>
                  <Th>{t('balance')}</Th>
                  <Th>{t('status')}</Th>
                  <Th>{t('expires')}</Th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <Tr key={p.id}>
                    <Td>
                      <Link href={`/admin/customers/${p.student_id}`} className="hover:underline">
                        {p.student}
                      </Link>
                    </Td>
                    <Td>{t18n(p.name, locale)}</Td>
                    <Td className="tabular">
                      {p.lessons_total - p.lessons_used} / {p.lessons_total}
                    </Td>
                    <Td>{t(`statuses.${p.status}`)}</Td>
                    <Td>{p.expires_at ? formatDate(p.expires_at, locale) : '—'}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>
    </>
  );
}
