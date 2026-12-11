import type { MetadataRoute } from 'next';
import { env } from '@/server/env';

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['account', 'admin', 'instructor', 'manage', 'checkin', 'payments', 'review', 'waitlist', 'booking/confirmation', 'booking/payment-return', 'login', 'register', 'forgot-password', 'reset-password', 'forbidden'];
  return {
    // Let Google read noindex on the public forms; token-bearing descendants remain blocked.
    rules: [{ userAgent: '*', allow: ['/', ...['ka', 'en', 'ru'].flatMap((l) => ['manage', 'login', 'register', 'forgot-password', 'reset-password'].map((p) => `/${l}/${p}$`))], disallow: ['/api/', ...['ka', 'en', 'ru'].flatMap((l) => privatePaths.map((p) => `/${l}/${p}`))] }],
    sitemap: `${env.siteUrl}/sitemap.xml`,
    host: env.siteUrl,
  };
}
