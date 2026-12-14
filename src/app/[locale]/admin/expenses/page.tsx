import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function ExpensesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'finance.view');
  const t = await getTranslations('admin.expensesPage');
  const canEdit = user.permissions.has('finance.manage');
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-6">
        <ResourceSection resource="expenses" locale={locale} canEdit={canEdit} />
        <ResourceSection resource="expense_categories" locale={locale} canEdit={canEdit} />
      </div>
    </>
  );
}
