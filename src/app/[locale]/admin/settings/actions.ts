'use server';

import { revalidatePath } from 'next/cache';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { storeImage } from '@/server/media';
import { DomainError } from '@/server/errors';
import { getSettingsUncached } from '@/server/settings';
import { settingsSchema } from '@/lib/settings-schema';

export async function saveSettingsAction(data: unknown) {
  return runAction(async () => {
    const user = await requirePermission('settings.manage');
    const before = await getSettingsUncached();
    const parsed = settingsSchema.parse(data);
    // The owner's Telegram chat is managed only by the connect flow on the notifications page.
    parsed.notifications.adminTelegramChatId = before.notifications.adminTelegramChatId;
    parsed.notifications.adminTelegramLocale = before.notifications.adminTelegramLocale;
    await sql`
      insert into business_settings (id, data, updated_by) values (1, ${sql.json(parsed as never)}, ${user.id})
      on conflict (id) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()
    `;
    await audit(user, 'settings.update', 'business_settings', '1', { before, after: parsed });
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

export async function uploadBrandImageAction(kind: 'logo' | 'hero', form: FormData) {
  return runAction(async () => {
    const user = await requirePermission('settings.manage');
    const file = form.get('file');
    if (!(file instanceof File)) throw new DomainError('validation');
    const media = await storeImage(file, user.id, { maxWidth: kind === 'logo' ? 600 : 2400 });
    const settings = await getSettingsUncached();
    const next = { ...settings, brand: { ...settings.brand, [kind === 'logo' ? 'logoMediaId' : 'heroMediaId']: media.id } };
    await sql`update business_settings set data = ${sql.json(next as never)}, updated_by = ${user.id}, updated_at = now() where id = 1`;
    await audit(user, `settings.${kind}`, 'business_settings', '1');
    revalidatePath('/[locale]', 'layout');
    return { id: media.id };
  });
}

export async function clearBrandImageAction(kind: 'logo' | 'hero') {
  return runAction(async () => {
    const user = await requirePermission('settings.manage');
    const settings = await getSettingsUncached();
    const next = { ...settings, brand: { ...settings.brand, [kind === 'logo' ? 'logoMediaId' : 'heroMediaId']: null } };
    await sql`update business_settings set data = ${sql.json(next as never)} where id = 1`;
    await audit(user, `settings.${kind}.clear`, 'business_settings', '1');
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}
