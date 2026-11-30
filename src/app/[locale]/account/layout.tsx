import { redirect } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { LogOut } from 'lucide-react';
import { Logo } from '@/components/site/logo';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { PortalNav } from '@/components/portal/portal-ui';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { requireUser } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { sql } from '@/server/db';
import { logoutAction } from '@/app/[locale]/(auth)/actions';
import { accountHrefFor } from '@/lib/site';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';

export const metadata = { robots: { index: false, follow: false } };

export default async function AccountLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await requireUser(locale, `/${locale}/account`);
  if (!user.permissions.has('student.portal')) redirect(`/${locale}${accountHrefFor(user.role)}`);
  if (!user.studentId) {
    // Account without a student record yet (e.g. registered with a phone already on file): create a fresh record lazily.
    const { findOrCreateStudent } = await import('@/server/students');
    const phoneTaken = user.phone ? await sql`select 1 from students where phone = ${user.phone} and anonymized_at is null` : [];
    if (user.phone && !phoneTaken.length) await findOrCreateStudent(sql, { fullName: user.fullName || user.email || 'Student', phone: user.phone, email: user.email, locale, profileId: user.id, source: 'register' });
  }
  const [settings, messages] = await Promise.all([getSettings(), getMessages()]);
  const t = await getTranslations('account');
  return (
    <NextIntlClientProvider messages={{ ...pick(messages, ['account', 'common', 'errors', 'validation', 'status', 'transmission', 'booking', 'manage', 'reviews', 'gift']), admin: { profilePage: (messages.admin as Record<string, unknown> | undefined)?.profilePage } }}>
      <div className="min-h-dvh bg-surface/40">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
          <div className="container-page flex h-14 max-w-5xl items-center justify-between gap-3">
            <Logo name={t18n(settings.brand.name, locale)} logoUrl={settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null} />
            <div className="flex items-center gap-2">
              <LanguageSwitcher className="hidden sm:inline-flex" />
              <Button asChild size="sm" variant="brand">
                <Link href="/booking">{t('book')}</Link>
              </Button>
              <form action={logoutAction}>
                <Button size="icon-sm" variant="ghost" aria-label={t('signOut')}>
                  <LogOut />
                </Button>
              </form>
            </div>
          </div>
        </header>
        <div className="container-page max-w-5xl pt-4">
          <PortalNav />
        </div>
        <main id="main" className="container-page max-w-5xl pt-6 pb-28 md:pb-12">
          {user.studentId ? children : <p className="rounded-lg border border-border bg-background p-6 text-sm text-muted-foreground">{t('noStudentRecord')}</p>}
        </main>
      </div>
    </NextIntlClientProvider>
  );
}
