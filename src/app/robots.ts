import type { MetadataRoute } from 'next';
import { env } from '@/server/env';

export default function robots(): MetadataRoute.Robots {
  const privatePaths = ['account', 'admin', 'instructor', 'manage', 'checkin', 'payments', 'review', 'waitlist', 'booking/confirmation', 'booking/payment-return', 'login', 'register', 'forgot-password', 'reset-password', 'forbidden'];
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', ...['ka', 'en', 'ru'].flatMap((l) => privatePaths.map((p) => `/${l}/${p}`))] }],
    sitemap: `${env.siteUrl}/sitemap.xml`,
    host: env.siteUrl,
  };
}
