import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/ui';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function ServicesAdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'services.manage');
  const t = await getTranslations('admin.servicesPage');
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid gap-6">
        <ResourceSection resource="services" locale={locale} canEdit />
        <ResourceSection resource="durations" locale={locale} canEdit />
        <ResourceSection resource="locations" locale={locale} canEdit />
        <ResourceSection resource="skills" locale={locale} canEdit />
        <ResourceSection resource="mock_criteria" locale={locale} canEdit />
      </div>
    </>
  );
}
