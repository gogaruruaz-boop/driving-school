import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Logo } from './logo';
import { t18n } from '@/lib/i18n-text';
import { formatPhone } from '@/lib/phone';
import { whatsappLink } from '@/lib/contact-links';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';

export async function SiteFooter({ locale, settings, logoUrl }: { locale: Locale; settings: BusinessSettings; logoUrl: string | null }) {
  const t = await getTranslations({ locale, namespace: 'footer' });
  const nav = await getTranslations({ locale, namespace: 'nav' });
  const name = t18n(settings.brand.name, locale);
  const year = new Date().getFullYear();
  const social = Object.entries(settings.social).filter(([, url]) => url);
  const cols = [
    { title: t('services'), links: [['/stage-1', nav('stage1')], ['/stage-2', nav('stage2')], ['/packages', nav('packages')], ['/pricing', nav('pricing')]] },
    { title: t('school'), links: [['/vehicles', nav('vehicles')], ['/about', nav('about')], ['/faq', nav('faq')], ['/contacts', nav('contacts')]] },
    { title: t('booking'), links: [['/booking', nav('booking')], ['/manage', nav('manageBooking')], ['/account', nav('account')]] },
    { title: t('legal'), links: [['/terms', nav('terms')], ['/privacy', nav('privacy')], ['/cancellation-policy', nav('cancellation')]] },
  ];
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="container-page grid gap-12 py-14 lg:grid-cols-[1.3fr_3fr]">
        <div className="grid content-start gap-4">
          <Logo name={name} logoUrl={logoUrl} />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{t('tagline')}</p>
          <div className="grid gap-1 text-sm">
            {settings.contact.phone && (
              <a href={`tel:${settings.contact.phone.replace(/\s/g, '')}`} className="w-fit hover:underline">
                {formatPhone(settings.contact.phone)}
              </a>
            )}
            {settings.contact.whatsapp && (
              <a href={whatsappLink(settings.contact.whatsapp, '') ?? '#'} target="_blank" rel="noopener noreferrer" className="w-fit hover:underline">
                WhatsApp
              </a>
            )}
            {settings.contact.email && (
              <a href={`mailto:${settings.contact.email}`} className="w-fit hover:underline">
                {settings.contact.email}
              </a>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 min-[360px]:grid-cols-2 sm:grid-cols-4">
          {cols.map((c) => (
            <div key={c.title} className="min-w-0">
              <p className="mb-3 text-sm font-medium">{c.title}</p>
              <ul className="grid gap-2">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="text-sm [overflow-wrap:anywhere] text-muted-foreground transition-colors hover:text-foreground">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.company.legalName || name}. {t('rights')}
          </p>
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-4">
              {social.map(([k, url]) => (
                <li key={k}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="capitalize hover:text-foreground">
                    {k}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
