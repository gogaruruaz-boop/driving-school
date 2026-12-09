import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { MobileMenu } from './mobile-menu';
import { Logo } from './logo';
import type { Locale } from '@/lib/locales';

export const NAV = [
  { href: '/#lessons', key: 'lessons' },
  { href: '/pricing', key: 'pricing' },
  { href: '/vehicles', key: 'vehicles' },
  { href: '/contacts', key: 'contacts' },
] as const;

export async function SiteHeader({ locale, brandName, logoUrl }: { locale: Locale; brandName: string; logoUrl: string | null }) {
  const [t, tc] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-[var(--header-height)] items-center gap-2 sm:gap-4 xl:gap-6">
        <div className="min-w-0 flex-1 lg:flex-none">
          <Logo name={brandName} logoUrl={logoUrl} className="max-w-full [&>span:first-child]:shrink-0 [&>span:last-child]:truncate [&>span:last-child]:text-[13px] sm:[&>span:last-child]:text-[15px]" />
        </div>
        <nav aria-label={t('main')} className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-md px-2.5 py-2 text-[14px] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground xl:px-3">
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Button asChild variant="brand" size="sm" className="h-11 px-3 text-[13px] whitespace-nowrap sm:px-4 sm:text-sm">
            <Link href="/#choose">{t('enroll')}</Link>
          </Button>
          <MobileMenu
            items={NAV.map((n) => ({ href: n.href, label: t(n.key) }))}
            labels={{ menu: tc('menu'), close: tc('close') }}
          />
        </div>
      </div>
    </header>
  );
}
