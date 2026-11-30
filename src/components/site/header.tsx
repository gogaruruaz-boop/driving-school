import { getTranslations } from 'next-intl/server';
import { UserRound } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from './language-switcher';
import { MobileMenu } from './mobile-menu';
import { Logo } from './logo';
import type { Locale } from '@/lib/locales';

export const NAV = [
  { href: '/vehicles', key: 'vehicles' },
  { href: '/stage-1', key: 'stage1' },
  { href: '/stage-2', key: 'stage2' },
  { href: '/mock-exam', key: 'mockExam' },
  { href: '/pricing', key: 'pricing' },
] as const;

const MORE = [
  { href: '/instructors', key: 'instructors' },
  { href: '/contacts', key: 'contacts' },
] as const;

export async function SiteHeader({ locale, brandName, logoUrl, accountHref }: { locale: Locale; brandName: string; logoUrl: string | null; accountHref: string | null }) {
  const t = await getTranslations({ locale, namespace: 'nav' });
  const tc = await getTranslations({ locale, namespace: 'common' });
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md supports-[backdrop-filter]:bg-background/75">
      <div className="container-page flex h-[var(--header-height)] items-center gap-4 xl:gap-6">
        <Logo name={brandName} logoUrl={logoUrl} />
        <nav aria-label={t('main')} className="hidden flex-1 items-center justify-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-md px-2.5 py-2 text-[14px] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground xl:px-3">
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex" aria-label={accountHref ? tc('myAccount') : tc('signIn')}>
            <Link href={accountHref ?? '/login'}>
              <UserRound />
              <span className="hidden 2xl:inline">{accountHref ? tc('myAccount') : tc('signIn')}</span>
            </Link>
          </Button>
          <Button asChild variant="brand" size="sm" className="h-9 px-4 whitespace-nowrap">
            <Link href="/booking">
              <span className="sm:hidden">{tc('book')}</span>
              <span className="hidden sm:inline">{tc('bookLesson')}</span>
            </Link>
          </Button>
          <MobileMenu
            items={[...NAV, ...MORE].map((n) => ({ href: n.href, label: t(n.key) }))}
            extra={[
              { href: '/packages', label: t('packages') },
              { href: '/faq', label: t('faq') },
              { href: '/about', label: t('about') },
              { href: '/manage', label: t('manageBooking') },
            ]}
            account={{ href: accountHref ?? '/login', label: accountHref ? tc('myAccount') : tc('signIn') }}
            labels={{ menu: tc('menu'), close: tc('close'), language: tc('language') }}
          />
        </div>
      </div>
    </header>
  );
}
