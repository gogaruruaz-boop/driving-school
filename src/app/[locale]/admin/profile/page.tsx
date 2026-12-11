import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/admin/ui';
import { ProfileForms } from '@/components/admin/users-ui';
import { requireUser } from '@/server/auth/guards';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('admin.profilePage');
  return (
    <>
      <PageHeader title={t('title')} description={user.email ?? ''} />
      <ProfileForms fullName={user.fullName} locale={user.locale} mfaEnabled={user.mfaEnabled} />
    </>
  );
}
