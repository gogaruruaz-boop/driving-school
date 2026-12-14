'use server';

import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { runAction } from '@/server/actions';
import { requirePermission } from '@/server/auth/guards';
import { audit } from '@/server/audit';
import { sql } from '@/server/db';
import { DomainError } from '@/server/errors';
import { authProvider, getCurrentUser, markMfaVerified } from '@/server/auth/session';
import { isStrongPassword } from '@/server/auth/password';
import { decrypt, encrypt } from '@/server/auth/crypto';
import { generateTotpSecret, totpUri, verifyTotp } from '@/server/auth/totp';
import { getSettingsUncached } from '@/server/settings';
import { STAFF_ROLES, type RoleKey } from '@/lib/permissions';

const staffRole = z.enum(STAFF_ROLES as [RoleKey, ...RoleKey[]]);

export async function createStaffUserAction(raw: { email: string; fullName: string; role: string; password: string }) {
  return runAction(async () => {
    const actor = await requirePermission('users.manage');
    const d = z.object({ email: z.email(), fullName: z.string().trim().min(2).max(120), role: staffRole, password: z.string() }).parse(raw);
    if (d.role === 'owner' && actor.role !== 'owner') throw new DomainError('forbidden');
    if (!isStrongPassword(d.password)) throw new DomainError('weak_password');
    const email = d.email.toLowerCase();
    if ((await sql`select 1 from profiles where email = ${email}`).length) throw new DomainError('email_taken');
    const id = await authProvider().adminCreateUser(email, d.password, crypto.randomUUID());
    await sql`
      insert into profiles (id, email, full_name, role_key) values (${id}, ${email}, ${d.fullName}, ${d.role})
      on conflict (id) do update set full_name = excluded.full_name, role_key = excluded.role_key
    `;
    await audit(actor, 'user.create', 'profile', id, { after: { email, role: d.role } });
    revalidatePath('/[locale]/admin/users', 'page');
    return { id };
  });
}

export async function updateUserAction(profileId: string, raw: { role?: string; active?: boolean; password?: string }) {
  return runAction(async () => {
    const actor = await requirePermission('users.manage');
    const id = z.uuid().parse(profileId);
    const target = (await sql<{ role_key: string }[]>`select role_key from profiles where id = ${id}`)[0];
    if (!target) throw new DomainError('not_found');
    if ((target.role_key === 'owner' || raw.role === 'owner') && actor.role !== 'owner') throw new DomainError('forbidden');
    if (id === actor.id && (raw.role || raw.active === false)) throw new DomainError('forbidden');
    if (raw.role) await sql`update profiles set role_key = ${z.enum(['owner', 'admin', 'receptionist', 'instructor', 'accountant', 'student']).parse(raw.role)} where id = ${id}`;
    if (raw.active !== undefined) {
      await sql`update profiles set is_active = ${raw.active} where id = ${id}`;
      if (!raw.active) await sql`delete from sessions where profile_id = ${id}`;
    }
    if (raw.password) {
      if (!isStrongPassword(raw.password)) throw new DomainError('weak_password');
      await authProvider().setPassword(id, raw.password);
    }
    await audit(actor, 'user.update', 'profile', id, { after: { role: raw.role, active: raw.active, passwordReset: !!raw.password } });
    revalidatePath('/[locale]/admin/users', 'page');
    return {};
  });
}

async function me() {
  const user = await getCurrentUser();
  if (!user || !user.mfaVerified) throw new DomainError('unauthenticated');
  return user;
}

export async function changePasswordAction(current: string, next: string) {
  return runAction(async () => {
    const user = await me();
    if (!isStrongPassword(next)) throw new DomainError('weak_password');
    const check = await authProvider().signIn(user.email ?? '', current, {});
    if (!check.ok) throw new DomainError('invalid_credentials');
    await authProvider().setPassword(user.id, next);
    await audit(user, 'profile.password', 'profile', user.id);
    return {};
  });
}

export async function mfaStartAction() {
  return runAction(async () => {
    const user = await me();
    const secret = generateTotpSecret();
    await sql`update profiles set mfa_secret_enc = ${encrypt(secret)} where id = ${user.id} and not mfa_enabled`;
    const settings = await getSettingsUncached();
    const uri = totpUri(secret, user.email ?? user.id, settings.brand.name.en || 'Driving School');
    return { secret, qr: await QRCode.toString(uri, { type: 'svg', margin: 1 }) };
  });
}

export async function mfaEnableAction(code: string) {
  return runAction(async () => {
    const user = await me();
    const rows = await sql<{ mfa_secret_enc: string | null }[]>`select mfa_secret_enc from profiles where id = ${user.id}`;
    const secret = rows[0]?.mfa_secret_enc ? decrypt(rows[0].mfa_secret_enc) : null;
    if (!secret || !verifyTotp(secret, code)) throw new DomainError('invalid_code');
    await sql`update profiles set mfa_enabled = true where id = ${user.id}`;
    await markMfaVerified(user.id);
    await audit(user, 'profile.mfa.enable', 'profile', user.id);
    return {};
  });
}

export async function mfaDisableAction(code: string) {
  return runAction(async () => {
    const user = await me();
    const rows = await sql<{ mfa_secret_enc: string | null }[]>`select mfa_secret_enc from profiles where id = ${user.id}`;
    const secret = rows[0]?.mfa_secret_enc ? decrypt(rows[0].mfa_secret_enc) : null;
    if (!secret || !verifyTotp(secret, code)) throw new DomainError('invalid_code');
    await sql`update profiles set mfa_enabled = false, mfa_secret_enc = null where id = ${user.id}`;
    await audit(user, 'profile.mfa.disable', 'profile', user.id);
    return {};
  });
}

export async function updateMyProfileAction(raw: { fullName: string; locale: string }) {
  return runAction(async () => {
    const user = await me();
    const d = z.object({ fullName: z.string().trim().min(2).max(120), locale: z.enum(['ka', 'en', 'ru']) }).parse(raw);
    await sql`update profiles set full_name = ${d.fullName}, locale = ${d.locale} where id = ${user.id}`;
    return {};
  });
}
