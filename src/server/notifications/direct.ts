import 'server-only';
import { sql } from '../db';
import { getSettingsUncached } from '../settings';
import { enqueue, scheduleDispatch } from './service';
import { DEFAULT_TEMPLATES, renderTemplate } from './templates';
import { t18n } from '@/lib/i18n-text';
import { isLocale } from '@/lib/locales';

export async function sendPasswordResetEmail(profileId: string, resetUrl: string, localeRaw: string) {
  const locale = isLocale(localeRaw) ? localeRaw : 'ka';
  const rows = await sql<{ email: string | null }[]>`select email from profiles where id = ${profileId}`;
  if (!rows[0]?.email) return;
  const settings = await getSettingsUncached();
  const tplRows = await sql<{ subject: string | null; body: string }[]>`
    select subject, body from notification_templates where key = 'password_reset' and channel = 'email' and locale = ${locale} and is_active
  `;
  const tpl = tplRows[0] ?? DEFAULT_TEMPLATES.password_reset[locale];
  const vars = { business: t18n(settings.brand.name, locale), reset_url: resetUrl };
  await enqueue(sql, [
    {
      recipientKind: 'staff',
      profileId,
      channel: 'email',
      templateKey: 'password_reset',
      locale,
      to: rows[0].email,
      subject: renderTemplate(tpl.subject ?? '', vars),
      body: renderTemplate(tpl.body, vars),
      payload: {},
      dedupeKey: null,
    },
  ]);
  scheduleDispatch();
}
