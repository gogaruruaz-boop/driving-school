import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { LogOut, UserRound, ExternalLink } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Logo } from '@/components/site/logo';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { AdminMobileNav, AdminSidebar } from '@/components/admin/admin-nav';
import { Button } from '@/components/ui/button';
import { requirePagePermission } from '@/server/auth/guards';
import { getSettings } from '@/server/settings';
import { logoutAction } from '@/app/[locale]/(auth)/actions';
import { ADMIN_ENTRY_PERMISSIONS, ADMIN_NAV } from '@/lib/admin-nav';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, ADMIN_ENTRY_PERMISSIONS, `/${locale}/admin`);
  const [settings, messages] = await Promise.all([getSettings(), getMessages()]);
  const t = await getTranslations('admin');
  const groups = ADMIN_NAV.map((g) => ({ ...g, items: g.items.filter((i) => user.permissions.has(i.perm)) })).filter((g) => g.items.length);
  const name = t18n(settings.brand.name, locale);
  return (
    <NextIntlClientProvider messages={pick(messages, ['admin', 'common', 'errors', 'validation', 'status', 'transmission', 'booking', 'manage', 'availability', 'nav'])}>
      <div className="min-h-dvh bg-surface/50 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-border bg-background px-3 py-5 lg:flex">
          <div className="px-3">
            <Logo name={name} logoUrl={settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null} />
          </div>
          <AdminSidebar groups={groups} />
          <div className="mt-auto grid gap-1 border-t border-border px-1 pt-4 text-sm">
            <Link href="/" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-surface hover:text-foreground">
              <ExternalLink className="size-4" /> {t('viewSite')}
            </Link>
          </div>
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/90 px-4 backdrop-blur sm:px-6">
            <div className="lg:hidden">
              <Logo name={name} logoUrl={null} />
            </div>
            <p className="hidden text-sm text-muted-foreground lg:block">
              {user.fullName || user.email} · {t(`roles.${user.role}`)}
            </p>
            <div className="flex items-center gap-2">
              <LanguageSwitcher className="hidden sm:inline-flex" />
              <Button asChild variant="ghost" size="icon-sm" aria-label={t('profile')}>
                <Link href="/admin/profile">
                  <UserRound />
                </Link>
              </Button>
              <form action={logoutAction}>
                <Button variant="ghost" size="icon-sm" aria-label={t('signOut')}>
                  <LogOut />
                </Button>
              </form>
            </div>
          </header>
          <main id="main" className="px-4 pt-6 pb-28 sm:px-6 lg:pb-10">
            {settings.site.demoMode && (
              <p className="mb-5 rounded-md border border-warning/25 bg-warning-soft px-3 py-2 text-[13px] text-warning">
                {t('demoNotice')}{' '}
                <Link href="/admin/settings" className="underline">
                  {t('demoNoticeLink')}
                </Link>
              </p>
            )}
            {children}
          </main>
        </div>
        <AdminMobileNav groups={groups} />
      </div>
    </NextIntlClientProvider>
  );
}
