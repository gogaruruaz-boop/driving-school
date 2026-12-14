import 'server-only';
import { cookies } from 'next/headers';
import { optionalUser } from './auth/guards';

export const PREVIEW_COOKIE = 'ds_preview';

/** Draft content is shown only to signed-in staff with content.manage who enabled preview. */
export async function isPreviewMode(): Promise<boolean> {
  const store = await cookies();
  if (store.get(PREVIEW_COOKIE)?.value !== '1') return false;
  const user = await optionalUser();
  return !!user?.permissions.has('content.manage');
}

export const CONTENT_KEYS = ['home.hero.title', 'home.hero.subtitle', 'about.body'] as const;
