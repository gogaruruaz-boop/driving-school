'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { env } from '@/server/env';
import { CONTENT_KEYS, PREVIEW_COOKIE } from '@/server/content';

const text = z.object({ ka: z.string().max(20000), en: z.string().max(20000), ru: z.string().max(20000) });

export async function saveContentDraftAction(key: string, value: z.infer<typeof text>) {
  return runAction(async () => {
    const user = await requirePermission('content.manage');
    const k = z.enum(CONTENT_KEYS).parse(key);
    await sql`
      insert into content_entries (key, value, draft_value, updated_by) values (${k}, ${sql.json({ ka: '', en: '', ru: '' })}, ${sql.json(text.parse(value))}, ${user.id})
      on conflict (key) do update set draft_value = excluded.draft_value, updated_by = excluded.updated_by, updated_at = now()
    `;
    await audit(user, 'content.draft', 'content_entry', k);
    return {};
  });
}

export async function publishContentAction(key: string) {
  return runAction(async () => {
    const user = await requirePermission('content.manage');
    const k = z.enum(CONTENT_KEYS).parse(key);
    await sql`update content_entries set value = coalesce(draft_value, value), draft_value = null, published_at = now(), published_by = ${user.id} where key = ${k}`;
    await audit(user, 'content.publish', 'content_entry', k);
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

export async function saveLegalDraftAction(key: string, body: z.infer<typeof text>) {
  return runAction(async () => {
    const user = await requirePermission('content.manage');
    const k = z.enum(['terms', 'privacy', 'cancellation']).parse(key);
    await sql`update legal_documents set draft_body = ${sql.json(text.parse(body))}, updated_by = ${user.id}, updated_at = now() where key = ${k}`;
    await audit(user, 'legal.draft', 'legal_document', k);
    return {};
  });
}

export async function publishLegalAction(key: string) {
  return runAction(async () => {
    const user = await requirePermission('content.manage');
    const k = z.enum(['terms', 'privacy', 'cancellation']).parse(key);
    await sql`
      update legal_documents set body = coalesce(draft_body, body), draft_body = null, version = version + 1, is_template = false, published_at = now(), updated_by = ${user.id}, updated_at = now()
      where key = ${k} and draft_body is not null
    `;
    await audit(user, 'legal.publish', 'legal_document', k);
    revalidatePath('/[locale]', 'layout');
    return {};
  });
}

export async function setPreviewAction(on: boolean) {
  return runAction(async () => {
    await requirePermission('content.manage');
    const store = await cookies();
    if (on) store.set(PREVIEW_COOKIE, '1', { httpOnly: true, sameSite: 'lax', secure: env.isProd, path: '/', maxAge: 3600 });
    else store.delete(PREVIEW_COOKIE);
    return {};
  });
}
