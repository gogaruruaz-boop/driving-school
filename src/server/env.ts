import 'server-only';
import crypto from 'node:crypto';
import { resolveDatabaseUrl } from '@/lib/database-url';

function bool(v: string | undefined, def = false) {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

/** Public URL of a Vercel deployment when NEXT_PUBLIC_SITE_URL is not set (stable per branch for previews). */
function vercelUrl(): string {
  const host = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return host ? `https://${host}` : '';
}

/**
 * Without SESSION_SECRET, a signing key is derived from another server-only secret that hosting integrations provide
 * (the Supabase JWT secret, or the database connection string with its password), so test deployments work without
 * manual secrets. Anyone holding those could change the database directly anyway, so no privilege is gained.
 * Set SESSION_SECRET explicitly for production.
 */
function derivedSecret(): string {
  const base = process.env.SUPABASE_JWT_SECRET || resolveDatabaseUrl();
  return base ? crypto.createHmac('sha256', base).update('driving-school:session-secret:v1').digest('base64') : '';
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  databaseUrl: resolveDatabaseUrl(),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || vercelUrl() || 'http://localhost:3000').replace(/\/$/, ''),
  authProvider: (process.env.AUTH_PROVIDER === 'supabase' ? 'supabase' : 'local') as 'supabase' | 'local',
  sessionSecret: process.env.SESSION_SECRET || derivedSecret(),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  storageProvider: (process.env.STORAGE_PROVIDER === 'supabase' ? 'supabase' : 'database') as 'supabase' | 'database',
  storageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? 'media',
  cronSecret: process.env.CRON_SECRET ?? '',
  paymentsMode: (process.env.PAYMENTS_MODE === 'live' ? 'live' : 'test') as 'live' | 'test',
  testPaymentProviderEnabled: bool(process.env.TEST_PAYMENT_PROVIDER_ENABLED, process.env.NODE_ENV !== 'production'),
  bog: {
    clientId: process.env.BOG_CLIENT_ID ?? '',
    clientSecret: process.env.BOG_CLIENT_SECRET ?? '',
    publicKey: process.env.BOG_CALLBACK_PUBLIC_KEY ?? '',
    apiBase: process.env.BOG_API_BASE ?? 'https://api.bog.ge',
    authUrl: process.env.BOG_AUTH_URL ?? 'https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token',
  },
  tbc: {
    apiKey: process.env.TBC_API_KEY ?? '',
    clientId: process.env.TBC_CLIENT_ID ?? '',
    clientSecret: process.env.TBC_CLIENT_SECRET ?? '',
    apiBase: process.env.TBC_API_BASE ?? 'https://api.tbcbank.ge',
  },
  notifications: {
    smsProvider: process.env.SMS_PROVIDER ?? 'mock',
    smsApiKey: process.env.SMS_API_KEY ?? '',
    smsSender: process.env.SMS_SENDER ?? '',
    smsApiUrl: process.env.SMS_API_URL ?? '',
    emailProvider: process.env.EMAIL_PROVIDER ?? 'mock',
    resendApiKey: process.env.RESEND_API_KEY ?? '',
    emailFrom: process.env.EMAIL_FROM ?? '',
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? '',
    whatsappToken: process.env.WHATSAPP_ACCESS_TOKEN ?? '',
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '',
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? '',
    vapidSubject: process.env.VAPID_SUBJECT ?? '',
  },
};

export function getSessionSecret(): string {
  if (env.sessionSecret.length >= 32) return env.sessionSecret;
  if (env.isProd) throw new Error('SESSION_SECRET must be set (at least 32 characters) in production.');
  return 'development-only-session-secret-change-me-0123456789';
}
