import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { LogOut, ScanLine } from 'lucide-react';
import { Logo } from '@/components/site/logo';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { InstructorNav } from '@/components/instructor/instructor-ui';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { requirePagePermission } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { logoutAction } from '@/app/[locale]/(auth)/actions';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';

export const metadata = { robots: { index: false, follow: false } };

export default async function InstructorLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal', `/${locale}/instructor`);
  const [settings, messages] = await Promise.all([getSettings(), getMessages()]);
  const t = await getTranslations('instructorPortal');
  return (
    <NextIntlClientProvider messages={{ ...pick(messages, ['instructorPortal', 'common', 'errors', 'validation', 'status', 'transmission']), admin: { schedulesPage: (messages.admin as Record<string, unknown> | undefined)?.schedulesPage } }}>
      <div className="min-h-dvh bg-surface/40">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
          <div className="container-page flex h-14 max-w-5xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Logo name={t18n(settings.brand.name, locale)} logoUrl={settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null} />
              <span className="hidden truncate text-sm text-muted-foreground sm:inline">{t('title')}</span>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher className="hidden sm:inline-flex" />
              <Button asChild size="sm" variant="outline">
                <Link href="/instructor/scan">
                  <ScanLine />
                  {t('scanButton')}
                </Link>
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
          <InstructorNav />
        </div>
        <main id="main" className="container-page max-w-5xl pt-6 pb-28 md:pb-12">
          {user.instructorId ? children : <p className="rounded-lg border border-border bg-background p-6 text-sm text-muted-foreground">{t('noInstructorRecord')}</p>}
        </main>
      </div>
    </NextIntlClientProvider>
  );
}
