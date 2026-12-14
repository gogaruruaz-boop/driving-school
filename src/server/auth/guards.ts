import 'server-only';
import { redirect } from 'next/navigation';
import { getCurrentUser, type CurrentUser } from './session';
import type { Permission } from '@/lib/permissions';
import type { Locale } from '@/lib/locales';

export class AuthError extends Error {
  constructor(public readonly code: 'unauthenticated' | 'forbidden' | 'mfa_required') {
    super(code);
  }
}

/** For pages/layouts: redirects to login when there is no session or MFA is pending. */
export async function requireUser(locale: Locale, next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  if (!user.mfaVerified) redirect(`/${locale}/login/mfa${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  return user;
}

/** For pages/layouts: requires any of the given permissions; otherwise shows the forbidden page. */
export async function requirePagePermission(locale: Locale, perms: Permission | Permission[], next?: string): Promise<CurrentUser> {
  const user = await requireUser(locale, next);
  const list = Array.isArray(perms) ? perms : [perms];
  if (!list.some((p) => user.permissions.has(p))) redirect(`/${locale}/forbidden`);
  return user;
}

/** For server actions and route handlers: throws AuthError instead of redirecting. */
export async function requirePermission(perms: Permission | Permission[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError('unauthenticated');
  if (!user.mfaVerified) throw new AuthError('mfa_required');
  const list = Array.isArray(perms) ? perms : [perms];
  if (!list.some((p) => user.permissions.has(p))) throw new AuthError('forbidden');
  return user;
}

export async function optionalUser(): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  return user && user.mfaVerified ? user : null;
}

export function can(user: CurrentUser | null, perm: Permission): boolean {
  return !!user && user.mfaVerified && user.permissions.has(perm);
}
