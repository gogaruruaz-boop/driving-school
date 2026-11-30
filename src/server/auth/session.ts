import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { sql } from '../db';
import { env } from '../env';
import { sign, unsign } from './crypto';
import { localAuth } from './local';
import { supabaseAuth } from './supabase';
import type { AuthProvider } from './provider';
import type { Permission, RoleKey } from '@/lib/permissions';
import type { Locale } from '@/lib/locales';

export const MFA_COOKIE = 'ds_mfa';
const MFA_TTL_MS = 12 * 3_600_000;

export function authProvider(): AuthProvider {
  return env.authProvider === 'supabase' ? supabaseAuth : localAuth;
}

export interface CurrentUser {
  id: string;
  role: RoleKey;
  email: string | null;
  fullName: string;
  phone: string | null;
  locale: Locale;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  permissions: Set<Permission>;
  studentId: string | null;
  instructorId: string | null;
  isStaff: boolean;
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  let userId: string | null = null;
  try {
    userId = await authProvider().getUserId();
  } catch {
    return null;
  }
  if (!userId) return null;
  const rows = await sql<
    {
      id: string;
      role_key: RoleKey;
      email: string | null;
      full_name: string;
      phone: string | null;
      locale: Locale;
      mfa_enabled: boolean;
      is_staff: boolean;
      student_id: string | null;
      instructor_id: string | null;
      permissions: Permission[];
    }[]
  >`
    select p.id, p.role_key, p.email, p.full_name, p.phone, p.locale, p.mfa_enabled, r.is_staff,
      (select s.id from students s where s.profile_id = p.id and s.anonymized_at is null) as student_id,
      (select i.id from instructors i where i.profile_id = p.id and i.is_active) as instructor_id,
      array(select rp.permission_key from role_permissions rp where rp.role_key = p.role_key) as permissions
    from profiles p join roles r on r.key = p.role_key
    where p.id = ${userId} and p.is_active
  `;
  const row = rows[0];
  if (!row) return null;
  const mfaVerified = !row.mfa_enabled || (await isMfaCookieValid(row.id));
  return {
    id: row.id,
    role: row.role_key,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    locale: row.locale,
    mfaEnabled: row.mfa_enabled,
    mfaVerified,
    permissions: new Set(row.permissions),
    studentId: row.student_id,
    instructorId: row.instructor_id,
    isStaff: row.is_staff,
  };
});

async function isMfaCookieValid(userId: string): Promise<boolean> {
  const store = await cookies();
  const payload = unsign(store.get(MFA_COOKIE)?.value, 'mfa');
  if (!payload) return false;
  const [uid, exp] = payload.split(':');
  return uid === userId && Number(exp) > Date.now();
}

export async function markMfaVerified(userId: string) {
  const store = await cookies();
  const exp = Date.now() + MFA_TTL_MS;
  store.set(MFA_COOKIE, sign(`${userId}:${exp}`, 'mfa'), {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    expires: new Date(exp),
  });
}

export async function clearMfaCookie() {
  const store = await cookies();
  store.delete(MFA_COOKIE);
}

export async function requestMeta(): Promise<{ ip?: string; userAgent?: string }> {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || undefined;
  return { ip, userAgent: h.get('user-agent') ?? undefined };
}
