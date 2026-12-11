import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader, Panel } from '@/components/admin/ui';
import { DraftEditor, ExitPreview } from '@/components/admin/content-editor';
import { ResourceSection } from '@/components/admin/resource-section';
import { requirePagePermission } from '@/server/auth/guards';
import { isPreviewMode } from '@/server/content';
import { sql } from '@/server/db';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

type T3 = { ka: string; en: string; ru: string };

export default async function ContentPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePagePermission(locale, 'content.manage');
  const t = await getTranslations('admin.contentPage');
  const [entries, legal, preview] = await Promise.all([
    sql<{ key: string; value: T3; draft_value: T3 | null }[]>`select key, value, draft_value from content_entries`,
    sql<{ key: string; title: T3; body: T3; draft_body: T3 | null; version: number; is_template: boolean }[]>`select key, title, body, draft_body, version, is_template from legal_documents order by key`,
    isPreviewMode(),
  ]);
  const entry = (k: string) => entries.find((e) => e.key === k) ?? { key: k, value: { ka: '', en: '', ru: '' }, draft_value: null };
  const legalPath: Record<string, string> = { terms: 'terms', privacy: 'privacy', cancellation: 'cancellation-policy' };
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} actions={preview ? <ExitPreview /> : undefined} />
      <div className="grid gap-6">
        <Panel title={t('homepage')}>
          <div className="grid gap-8">
            <DraftEditor kind="content" docKey="home.hero.title" label={t('heroTitle')} published={entry('home.hero.title').value} draft={entry('home.hero.title').draft_value} previewPath={`/${locale}`} />
            <DraftEditor kind="content" docKey="home.hero.subtitle" label={t('heroSubtitle')} published={entry('home.hero.subtitle').value} draft={entry('home.hero.subtitle').draft_value} multiline previewPath={`/${locale}`} />
          </div>
        </Panel>
        <Panel title={t('about')}>
          <DraftEditor kind="content" docKey="about.body" label={t('aboutBody')} published={entry('about.body').value} draft={entry('about.body').draft_value} multiline previewPath={`/${locale}/about`} />
        </Panel>
        <ResourceSection resource="faqs" locale={locale} canEdit />
        {legal.map((d) => (
          <Panel key={d.key} title={`${d.title[locale] || d.title.ka} · v${d.version}${d.is_template ? ` · ${t('template')}` : ''}`}>
            <p className="mb-3 text-xs text-muted-foreground">{t('markdownHint')}</p>
            <DraftEditor kind="legal" docKey={d.key} label={t('documentBody')} published={d.body} draft={d.draft_body} multiline previewPath={`/${locale}/${legalPath[d.key]}`} />
          </Panel>
        ))}
        <Panel title={t('brandingTitle')}>
          <p className="text-sm text-muted-foreground">{t('brandingText')}</p>
        </Panel>
      </div>
    </>
  );
}
