import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Logo } from './logo';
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
  ];
  const legal = [
    ['/terms', nav('terms')],
    ['/privacy', nav('privacy')],
    ['/cancellation-policy', nav('cancellation')],
    ['/admin', t('staff')],
  ];
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="container-page py-10 sm:py-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between md:gap-12">
          <div className="grid max-w-sm gap-3">
            <Logo name={name} logoUrl={logoUrl} />
            <p className="text-sm leading-relaxed text-muted-foreground">{t('tagline')}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {settings.contact.phone && (
                <a href={`tel:${settings.contact.phone.replace(/\s/g, '')}`} className="py-1 hover:underline">
                  {formatPhone(settings.contact.phone)}
                </a>
              )}
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="py-1 hover:underline">
                  {t('whatsapp')}
                </a>
              )}
              {settings.social.instagram && (
                <a href={settings.social.instagram} target="_blank" rel="noopener noreferrer" className="py-1 hover:underline">
                  {t('instagram')}
                </a>
              )}
            </div>
          </div>
          <nav aria-label={t('navigation')} className="md:max-w-sm">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="inline-block py-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mt-8 flex flex-col gap-4 border-t border-border pt-5 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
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
