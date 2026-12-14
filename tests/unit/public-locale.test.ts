import { expect, it, vi } from 'vitest';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@/lib/locales';

vi.mock('next-intl/server', () => ({ getTranslations: vi.fn(), setRequestLocale: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_HTTP_ERROR_FALLBACK;404'); } }));
vi.mock('@/i18n/navigation', () => ({ Link: () => null }));

it('rejects a missing root file before the home renderer reads translations or formats catalogue prices', async () => {
  const { default: HomePage } = await import('@/app/[locale]/(site)/page');
  await expect(HomePage({ params: Promise.resolve({ locale: 'ads.txt' as Locale }) })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  expect(setRequestLocale).not.toHaveBeenCalled();
  expect(getTranslations).not.toHaveBeenCalled();
});
