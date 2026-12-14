import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { getSiteUrl } from './src/lib/site-url';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

// Once the site has its own domain, the *.vercel.app addresses serve duplicate copies: keep them out of search results.
const siteHost = new URL(getSiteUrl()).hostname;
const duplicateHostHeaders = siteHost.endsWith('.vercel.app')
  ? []
  : [{ source: '/:path*', has: [{ type: 'host' as const, value: '.*\\.vercel\\.app' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['postgres', 'web-push'],
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [70, 75, 85],
    localPatterns: [
      { pathname: '/api/media/**' },
      { pathname: '/images/**' },
      { pathname: '/cars/**' },
      { pathname: '/icons/**' },
    ],
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [{ protocol: 'https', hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, pathname: '/storage/v1/object/public/**' }]
      : [],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      ...duplicateHostHeaders,
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: '6mb' },
  },
};

export default withNextIntl(nextConfig);
