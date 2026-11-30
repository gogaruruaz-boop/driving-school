import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader, Panel } from '@/components/admin/ui';
import { BrandImageUpload, SettingsForm } from '@/components/admin/settings-form';
import { requirePagePermission } from '@/server/auth/guards';
import { getSettingsUncached } from '@/server/settings';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'settings.manage');
  const t = await getTranslations('admin.settingsPage');
  const settings = await getSettingsUncached();
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="mb-6 grid gap-6 md:grid-cols-2">
        <Panel title={t('logo')}>
          <BrandImageUpload kind="logo" url={settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null} />
        </Panel>
        <Panel title={t('hero')}>
          <BrandImageUpload kind="hero" url={settings.brand.heroMediaId ? `/api/media/${settings.brand.heroMediaId}` : null} />
          <p className="mt-2 text-xs text-muted-foreground">{t('heroHint')}</p>
        </Panel>
      </div>
      <SettingsForm initial={settings} />
    </>
  );
}
