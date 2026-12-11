import type { MetadataRoute } from 'next';
import { getSettings } from '@/server/settings';
import { t18n } from '@/lib/i18n-text';

export const dynamic = 'force-dynamic';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = 'Driving School';
  try {
    name = t18n((await getSettings()).brand.name, 'ka') || name;
  } catch {
    // Database unavailable: fall back to the generic name.
  }
  return {
    name,
    short_name: name.length > 14 ? name.slice(0, 14) : name,
    start_url: '/ka',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#2355d8',
    lang: 'ka',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Book a lesson', url: '/ka/booking' },
      { name: 'My lessons', url: '/ka/account/lessons' },
    ],
  };
}
