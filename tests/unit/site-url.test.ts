import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSiteUrl } from '@/lib/site-url';
import { parseSettings } from '@/lib/settings-schema';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/lib/locales';

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(async () => (key: string) => key) }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_HTTP_ERROR_FALLBACK;404'); } }));

beforeEach(() => {
  for (const key of ['NEXT_PUBLIC_SITE_URL', 'RENDER_EXTERNAL_URL', 'VERCEL_ENV', 'VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_BRANCH_URL', 'VERCEL_URL']) {
    vi.stubEnv(key, undefined);
  }
});

afterEach(() => vi.unstubAllEnvs());

describe('public site URL', () => {
  it('rejects an unknown root segment as not found before reading translations', async () => {
    const { pageMetadata } = await import('@/lib/seo');
    vi.mocked(getTranslations).mockClear();
    await expect(pageMetadata('ads.txt' as Locale, '', 'home')).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    expect(getTranslations).not.toHaveBeenCalled();
  });
  it('keeps localhost for local development without a configured host', () => {
    expect(getSiteUrl()).toBe('http://localhost:3000');
  });

  it('prefers the configured domain over hosting defaults and removes its trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://school.example/');
    vi.stubEnv('RENDER_EXTERNAL_URL', 'https://school.onrender.com');
    vi.stubEnv('VERCEL_URL', 'school-deployment.vercel.app');
    expect(getSiteUrl()).toBe('https://school.example');
  });

  it('preserves the Render public URL fallback', () => {
    vi.stubEnv('RENDER_EXTERNAL_URL', 'https://school.onrender.com/');
    expect(getSiteUrl()).toBe('https://school.onrender.com');
  });

  it('uses a stable branch URL for Vercel previews', () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'school.vercel.app');
    vi.stubEnv('VERCEL_BRANCH_URL', 'school-git-preview.vercel.app');
    vi.stubEnv('VERCEL_URL', 'school-deployment.vercel.app');
    expect(getSiteUrl()).toBe('https://school-git-preview.vercel.app');
  });

  it('falls back to the deployment URL when the Vercel production domain is unavailable', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL_URL', 'school-deployment.vercel.app');
    expect(getSiteUrl()).toBe('https://school-deployment.vercel.app');
  });

  it('keeps canonical, Open Graph, JSON-LD and robots on the production domain without a manual site URL', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'school.vercel.app');
    vi.stubEnv('VERCEL_URL', 'school-deployment.vercel.app');
    const [{ pageMetadata }, { localBusinessJsonLd, webSiteJsonLd }, { default: robots }] = await Promise.all([
      import('@/lib/seo'),
      import('@/components/site/json-ld'),
      import('@/app/robots'),
    ]);

    const metadata = await pageMetadata('ka', '/contacts', 'contacts', {}, { title: 'Contacts', description: 'Contact details' });
    expect(metadata.alternates).toMatchObject({
      canonical: 'https://school.vercel.app/ka/contacts',
      languages: { 'x-default': 'https://school.vercel.app/ka/contacts' },
    });
    expect(metadata.openGraph).toMatchObject({ url: 'https://school.vercel.app/ka/contacts' });
    expect(localBusinessJsonLd(parseSettings(null), 'ka', []).url).toBe('https://school.vercel.app/ka');
    // A site's identity is at the domain root, independent of its localized homepage path.
    expect(webSiteJsonLd(parseSettings(null), 'ka')).toMatchObject({
      '@id': 'https://school.vercel.app/#website', url: 'https://school.vercel.app/',
      publisher: { '@id': 'https://school.vercel.app/#business' },
    });
    expect(robots()).toMatchObject({ host: 'https://school.vercel.app', sitemap: 'https://school.vercel.app/sitemap.xml' });
  });
});
