import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { Logo } from '@/components/site/logo';
import { LanguageSwitcher } from '@/components/site/language-switcher';
import { getSettings } from '@/server/settings';
import { t18n } from '@/lib/i18n-text';
import { pick } from '@/lib/pick';
import type { Locale } from '@/lib/locales';

export default async function AuthLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const [settings, messages] = await Promise.all([getSettings(), getMessages()]);
  return (
    <NextIntlClientProvider messages={pick(messages, ['auth', 'errors', 'validation', 'common'])}>
      <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
        <div className="flex flex-col px-5 py-6 sm:px-10">
          <div className="flex items-center justify-between">
            <Logo name={t18n(settings.brand.name, locale)} logoUrl={settings.brand.logoMediaId ? `/api/media/${settings.brand.logoMediaId}` : null} />
            <LanguageSwitcher />
          </div>
          <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">{children}</main>
        </div>
        <div aria-hidden className="relative hidden overflow-hidden bg-graphite lg:block">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,rgb(255_255_255/0.08),transparent_60%)]" />
          <div className="absolute right-12 bottom-12 left-12">
            <p className="text-sm text-white/50">{t18n(settings.brand.name, locale)}</p>
            <p className="mt-2 max-w-md text-2xl leading-snug font-semibold text-white">{(messages.auth as Record<string, string>).sideTitle}</p>
          </div>
        </div>
      </div>
    </NextIntlClientProvider>
  );
}
