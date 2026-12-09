import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { MobileMenu } from './mobile-menu';
import { Logo } from './logo';
import type { Locale } from '@/lib/locales';

export const NAV = [
  { href: '/#lessons', key: 'lessons' },
  { href: '/pricing', key: 'pricing' },
  { href: '/vehicles', key: 'vehicles' },
  { href: '/contacts', key: 'contacts' },
] as const;

export async function SiteHeader({ locale, brandName, logoUrl, menuClassName }: { locale: Locale; brandName: string; logoUrl: string | null; menuClassName?: string }) {
  const [t, tc] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  return (
    <header className="site-header sticky top-0 z-40 border-b border-border bg-background">
      <div className="site-header-inner container-page flex h-[var(--header-height)] items-center gap-2 sm:gap-4 xl:gap-6">
        <div className="min-w-0 flex-1 lg:flex-none">
          <Logo name={brandName} logoUrl={logoUrl} showMark={false} className="site-wordmark max-w-full [&>span:last-child]:truncate [&>span:last-child]:text-[15px] [&>span:last-child]:font-medium [&>span:last-child]:tracking-[-0.015em] sm:[&>span:last-child]:text-base" />
        </div>
        <nav aria-label={t('main')} className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center px-2.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground xl:px-3">
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link href="/#choose" className="site-header-cta inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm font-medium whitespace-nowrap text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground">
            {t('enroll')}
          </Link>
          <MobileMenu
            className={menuClassName}
            items={NAV.map((n) => ({ href: n.href, label: t(n.key) }))}
            labels={{ menu: tc('menu'), close: tc('close') }}
          />
        </div>
      </div>
    </header>
  );
}
