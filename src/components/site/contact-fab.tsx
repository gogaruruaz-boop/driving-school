import { getTranslations } from 'next-intl/server';
import { whatsappLink } from '@/lib/contact-links';
import type { Locale } from '@/lib/locales';
import type { BusinessSettings } from '@/lib/settings-schema';
import { WhatsAppIcon } from './brand-icons';

/** One WhatsApp shortcut; the contact-fab class keeps it above any mobile sticky booking bar. */
export async function ContactFab({ locale, settings }: { locale: Locale; settings: BusinessSettings }) {
  const t = await getTranslations({ locale, namespace: 'contactFab' });
  const wa = settings.contact.whatsapp ? whatsappLink(settings.contact.whatsapp, t('message')) : null;
  if (!wa) return null;
  const base =
    'grid size-12 place-items-center sm:size-13 rounded-full text-white shadow-lg ring-1 ring-black/5 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none motion-reduce:hover:scale-100';
  return (
    <nav aria-label={t('label')} className="contact-fab fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 print:hidden">
      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={t('whatsapp')} title={t('whatsapp')} className={`${base} bg-whatsapp hover:bg-whatsapp-hover`}>
        <WhatsAppIcon className="size-7" />
      </a>
    </nav>
  );
}
