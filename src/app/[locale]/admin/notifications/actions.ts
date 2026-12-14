'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { getSettingsUncached } from '@/server/settings';
import { dispatchDue } from '@/server/notifications/service';
import { TEMPLATE_KEYS } from '@/server/notifications/templates';
import { findLinkedChat, sendTelegramText, telegramConfigured, telegramLinkCode } from '@/server/notifications/telegram-link';
import { getTranslations } from 'next-intl/server';
import { isLocale } from '@/lib/locales';

export async function saveTemplateAction(raw: { key: string; channel: string; locale: string; subject: string; body: string; isActive: boolean }) {
  return runAction(async () => {
    const user = await requirePermission('notifications.manage');
    const d = z
      .object({ key: z.enum(TEMPLATE_KEYS), channel: z.enum(['sms', 'email', 'in_app', 'whatsapp', 'telegram', 'push']), locale: z.enum(['ka', 'en', 'ru']), subject: z.string().max(200), body: z.string().trim().min(1).max(2000), isActive: z.boolean() })
      .parse(raw);
    await sql`
      insert into notification_templates (key, channel, locale, subject, body, is_active, updated_by)
      values (${d.key}, ${d.channel}, ${d.locale}, ${d.subject || null}, ${d.body}, ${d.isActive}, ${user.id})
      on conflict (key, channel, locale) do update set subject = excluded.subject, body = excluded.body, is_active = excluded.is_active, updated_by = excluded.updated_by, updated_at = now()
    `;
    await audit(user, 'template.save', 'notification_template', `${d.key}:${d.channel}:${d.locale}`);
    revalidatePath('/[locale]/admin/notifications', 'page');
    return {};
  });
}

export async function retryFailedAction() {
  return runAction(async () => {
    const user = await requirePermission('notifications.manage');
    const r = await sql`update notifications set status = 'queued', attempts = 0, scheduled_for = now() where status = 'failed' and created_at > now() - interval '7 days' returning id`;
    await dispatchDue(100);
    await audit(user, 'notifications.retry', 'notification', null, { after: { count: r.length } });
    revalidatePath('/[locale]/admin/notifications', 'page');
    return { count: r.length };
  });
}

async function setOwnerTelegram(chatId: string, locale: 'ka' | 'en' | 'ru', userId: string) {
  const settings = await getSettingsUncached();
  const next = { ...settings, notifications: { ...settings.notifications, adminTelegramChatId: chatId, adminTelegramLocale: locale } };
  await sql`update business_settings set data = ${sql.json(next as never)}, updated_by = ${userId}, updated_at = now() where id = 1`;
}

/** Saves the chat that pressed Start with this staff member's code; staff alerts then go there. */
export async function connectTelegramAction(raw: { locale: string }) {
  return runAction(async () => {
    const user = await requirePermission('notifications.manage');
    const locale = isLocale(raw.locale) ? raw.locale : 'ka';
    if (!telegramConfigured()) return { connected: false };
    const chat = await findLinkedChat(telegramLinkCode(user.id));
    if (!chat) return { connected: false };
    await setOwnerTelegram(chat.chatId, locale, user.id);
    const t = await getTranslations({ locale, namespace: 'admin.notificationsPage.telegram' });
    await sendTelegramText(chat.chatId, t('connectedMessage'));
    await audit(user, 'telegram.connect', 'business_settings', '1');
    revalidatePath('/[locale]/admin/notifications', 'page');
    return { connected: true };
  });
}

export async function disconnectTelegramAction() {
  return runAction(async () => {
    const user = await requirePermission('notifications.manage');
    await setOwnerTelegram('', 'ka', user.id);
    await audit(user, 'telegram.disconnect', 'business_settings', '1');
    revalidatePath('/[locale]/admin/notifications', 'page');
    return {};
  });
}

export async function testTelegramAction() {
  return runAction(async () => {
    await requirePermission('notifications.manage');
    const settings = await getSettingsUncached();
    const chat = settings.notifications.adminTelegramChatId;
    if (!chat) return { sent: false };
    const t = await getTranslations({ locale: settings.notifications.adminTelegramLocale, namespace: 'admin.notificationsPage.telegram' });
    return { sent: await sendTelegramText(chat, t('testMessage')) };
  });
}
