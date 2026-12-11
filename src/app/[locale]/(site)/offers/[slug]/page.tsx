import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Markdown } from '@/components/site/markdown';
import { Section } from '@/components/site/section';
import { sql } from '@/server/db';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { formatDate } from '@/lib/time';
import { formatMoney } from '@/lib/money';
import { env } from '@/server/env';
import { siteLocales, type Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

interface Campaign {
  id: string;
  slug: string;
  name: I18nText;
  headline: I18nText;
  body: I18nText;
  hero_media_id: string | null;
  utm_campaign: string | null;
  starts_at: Date | null;
  ends_at: Date | null;
  live: boolean;
}

async function load(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null;
  const rows = await sql<Campaign[]>`
    select id, slug, name, headline, body, hero_media_id, utm_campaign, starts_at, ends_at,
      (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) as live
    from campaigns where slug = ${slug} and is_active
  `;
  return rows[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = await load(slug);
  if (!c) return { robots: { index: false } };
  const title = t18n(c.headline, locale) || t18n(c.name, locale);
  return {
    title,
    alternates: { canonical: `${env.siteUrl}/${locale}/offers/${slug}`, languages: Object.fromEntries(siteLocales.map((l) => [l, `${env.siteUrl}/${l}/offers/${slug}`])) },
    openGraph: { title, images: c.hero_media_id ? [`${env.siteUrl}/api/media/${c.hero_media_id}`] : undefined },
  };
}

export default async function CampaignPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const c = await load(slug);
  if (!c) notFound();
  const t = await getTranslations('offers');
  const codes = c.live
    ? await sql<{ code: string; discount_type: 'percent' | 'fixed'; discount_value: number; valid_until: Date | null; first_booking_only: boolean }[]>`
        select code, discount_type, discount_value, valid_until, first_booking_only from promo_codes
        where campaign_id = ${c.id} and is_active and (valid_from is null or valid_from <= now()) and (valid_until is null or valid_until > now())
          and (max_uses is null or uses_count < max_uses)
        order by created_at limit 3
      `
    : [];
  const utm = new URLSearchParams({ utm_source: 'campaign', utm_medium: 'landing', utm_campaign: c.utm_campaign || c.slug });
  const bookHref = `/booking?${codes[0] ? `promo=${encodeURIComponent(codes[0].code)}&` : ''}${utm.toString()}`;
  return (
    <>
      <div className="border-b border-border bg-surface">
        <div className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-medium text-brand">{t18n(c.name, locale)}</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t18n(c.headline, locale) || t18n(c.name, locale)}</h1>
            {c.ends_at && c.live && <p className="mt-3 text-sm text-muted-foreground">{t('validUntil', { date: formatDate(c.ends_at, locale, 'long') })}</p>}
            <div className="mt-6">
              {c.live ? (
                <Button asChild variant="brand" size="lg">
                  <Link href={bookHref}>{t('book')}</Link>
                </Button>
              ) : (
                <Alert variant="info">{t('ended')}</Alert>
              )}
            </div>
          </div>
          {c.hero_media_id && (
            <img src={`/api/media/${c.hero_media_id}`} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
          )}
        </div>
      </div>
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
          <Markdown text={t18n(c.body, locale)} className="max-w-prose" />
          {codes.length > 0 && (
            <aside className="h-fit rounded-lg border border-border p-5">
              <h2 className="font-semibold">{t('codesTitle')}</h2>
              <ul className="mt-3 grid gap-3">
                {codes.map((p) => (
                  <li key={p.code} className="text-sm">
                    <span className="font-mono text-base font-semibold">{p.code}</span>
                    <span className="block text-muted-foreground">
                      {p.discount_type === 'percent' ? t('percentOff', { value: p.discount_value }) : t('amountOff', { amount: formatMoney(p.discount_value, locale) })}
                      {p.first_booking_only ? ` · ${t('firstBooking')}` : ''}
                      {p.valid_until ? ` · ${t('until', { date: formatDate(p.valid_until, locale) })}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">{t('termsNote')}</p>
            </aside>
          )}
        </div>
      </Section>
    </>
  );
}
