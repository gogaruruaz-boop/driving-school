import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Logo } from './logo';
import { PotiLighthouse } from './poti-lighthouse';
import { t18n } from '@/lib/i18n-text';
import { formatPhone } from '@/lib/phone';
import { whatsappLink } from '@/lib/contact-links';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';

export async function SiteFooter({ locale, settings, logoUrl }: { locale: Locale; settings: BusinessSettings; logoUrl: string | null }) {
  const [t, nav] = await Promise.all([
    getTranslations({ locale, namespace: 'footer' }),
    getTranslations({ locale, namespace: 'nav' }),
  ]);
  const name = t18n(settings.brand.name, locale);
  const year = new Date().getFullYear();
  const whatsapp = settings.contact.whatsapp ? whatsappLink(settings.contact.whatsapp, '') : null;
  const links = [
    ['/#lessons', nav('lessons')],
    ['/pricing', nav('pricing')],
    ['/vehicles', nav('vehicles')],
    ['/contacts', nav('contacts')],
    ['/faq', nav('faq')],
    ['/poti-routes', nav('routes')],
    ['/about', nav('about')],
  ];
  const legal = [
    ['/terms', nav('terms')],
    ['/privacy', nav('privacy')],
    ['/cancellation-policy', nav('cancellation')],
    ['/admin', t('staff')],
  ];
  return (
    <footer className="site-footer border-t border-border bg-background">
      <div className="container-page py-7 sm:py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-10">
          <div className="footer-brand grid max-w-sm gap-1">
            <PotiLighthouse />
            <Logo name={name} logoUrl={logoUrl} publicBrand brandLockup="full" className="site-wordmark" />
            <p className="text-sm text-muted-foreground">{t('searchLine')}</p>
            <div className="flex flex-wrap gap-x-4 text-sm">
              {settings.contact.phone && (
                <a href={`tel:${settings.contact.phone.replace(/\s/g, '')}`} className="inline-flex min-h-11 items-center hover:underline">
                  {formatPhone(settings.contact.phone)}
                </a>
              )}
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:underline">
                  {t('whatsapp')}
                </a>
              )}
              {settings.social.instagram && (
                <a href={settings.social.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center hover:underline">
                  {t('instagram')}
                </a>
              )}
            </div>
          </div>
          <nav aria-label={t('navigation')} className="md:max-w-sm">
            <ul className="flex flex-wrap gap-x-5">
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
          <p>© {year} {settings.company.legalName || name}. {t('rights')}</p>
          <nav aria-label={t('legal')}>
            <ul className="flex flex-wrap gap-x-4 gap-y-2">
              {legal.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-1 [overflow-wrap:anywhere] hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
