import 'server-only';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { sql } from './db';
import { env } from './env';
import { DomainError } from './errors';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Validates, normalizes and stores an uploaded image. Images are decoded and re-encoded with sharp
 * (rejects non-images regardless of the declared type, strips EXIF/GPS metadata, caps dimensions).
 */
export async function storeImage(file: File, uploadedBy: string, opts: { maxWidth?: number } = {}): Promise<{ id: string; url: string }> {
  if (!(file instanceof File) || file.size === 0) throw new DomainError('validation');
  if (file.size > MAX_BYTES || !ALLOWED.has(file.type)) throw new DomainError('invalid_file');
  const input = Buffer.from(await file.arrayBuffer());
  let output: { data: Buffer; info: { size: number; width: number; height: number } };
  try {
    output = await sharp(input, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: opts.maxWidth ?? 2400, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new DomainError('invalid_file');
  }
  const id = crypto.randomUUID();
  if (env.storageProvider === 'supabase') {
    if (!env.supabaseUrl || !env.supabaseServiceRoleKey) throw new DomainError('unavailable');
    const client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, { auth: { persistSession: false } });
    const path = `uploads/${id}.webp`;
    const { error } = await client.storage.from(env.storageBucket).upload(path, output.data, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
    if (error) throw new DomainError('unavailable');
    const url = client.storage.from(env.storageBucket).getPublicUrl(path).data.publicUrl;
    await sql`
      insert into media_files (id, storage, path, url, mime_type, size_bytes, width, height, uploaded_by)
      values (${id}, 'supabase', ${path}, ${url}, 'image/webp', ${output.info.size}, ${output.info.width}, ${output.info.height}, ${uploadedBy})
    `;
    return { id, url };
  }
  await sql`
    insert into media_files (id, storage, mime_type, size_bytes, width, height, data, uploaded_by)
    values (${id}, 'database', 'image/webp', ${output.info.size}, ${output.info.width}, ${output.info.height}, ${output.data}, ${uploadedBy})
  `;
  return { id, url: `/api/media/${id}` };
}

export async function deleteMedia(id: string) {
  const rows = await sql<{ storage: string; path: string | null }[]>`delete from media_files where id = ${id} returning storage, path`;
  if (rows[0]?.storage === 'supabase' && rows[0].path && env.supabaseServiceRoleKey) {
    const client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, { auth: { persistSession: false } });
    await client.storage.from(env.storageBucket).remove([rows[0].path]).catch(() => {});
  }
}
