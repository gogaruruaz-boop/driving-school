import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getSiteUrl } from '@/lib/site-url';
import type { Locale } from '@/lib/locales';
import { JsonLd } from './json-ld';

/** The schema describes the same two-level trail visible on the page. */
export async function Breadcrumbs({ locale, path, title }: { locale: Locale; path: string; title: string }) {
  const t = await getTranslations({ locale, namespace: 'breadcrumbs' });
  return (
    <div className="container-page py-4">
      <nav aria-label={t('label')}>
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <li><Link href="/" className="inline-flex min-h-8 items-center underline underline-offset-4">{t('home')}</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="min-w-0 [overflow-wrap:anywhere]">{title}</li>
        </ol>
      </nav>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('home'), item: `${getSiteUrl()}/${locale}` },
          { '@type': 'ListItem', position: 2, name: title, item: `${getSiteUrl()}/${locale}${path}` },
        ],
      }} />
    </div>
  );
}
